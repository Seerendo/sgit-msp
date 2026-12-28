import { Inject, Injectable } from '@nestjs/common';
import { getContextDefinition, hasEquipmentCode, InventoryContext } from '../../domain/constants/inventory-contexts';
import type { ContextDefinition } from '../../domain/constants/inventory-contexts';
import { ImportBatchStatus } from '../../domain/constants/inventory-status';
import { MAX_IMPORT_ROWS } from '../../domain/constants/limits';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { CatalogItemRef } from '../../domain/interfaces/catalog-item.interface';
import { IMPORT_BATCH_REPOSITORY } from '../../domain/interfaces/import-batch.interface';
import type { ImportBatch, ImportBatchRepository, ImportRowError } from '../../domain/interfaces/import-batch.interface';
import type { Attributes } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { SPREADSHEET } from '../../domain/interfaces/spreadsheet.interface';
import type { SheetRow, Spreadsheet } from '../../domain/interfaces/spreadsheet.interface';
import { linkRefsOf, requiredStatus, sanitizeAttributes, validateCatalogRefs } from '../../domain/services/attributes';
import { asText, normalizeText } from '../../domain/services/text';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateImportDto, VerifyImportDto } from '../dtos/operations.dto';
import type { RequestContext } from '../interfaces/request-context.interface';
import { assertUnitAccess } from './access';
import { CatalogLookupService } from './catalog-lookup.service';
import { DraftService } from './draft.service';
import { InventoryService } from './inventory.service';

const LOCATION = 'ImportService';
const DATA_SHEET = 'Datos';
const CODE_LABEL = 'Código de inventario';

export type ImportBatchSummary = Omit<ImportBatch, 'rows'>;

interface ParsedRow {
    rowNumber: number;
    values: Record<string, unknown>;
}

/** IMP-01/IMP-02: plantilla por contexto; solo equipos nuevos; un lote con errores no se importa (RN-11). */
@Injectable()
export class ImportService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(IMPORT_BATCH_REPOSITORY) private readonly importBatchRepository: ImportBatchRepository,
        @Inject(SPREADSHEET) private readonly spreadsheet: Spreadsheet,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
        private readonly inventoryService: InventoryService,
        private readonly draftService: DraftService,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    // Plantilla .xlsx: hoja de datos y hoja con los valores válidos de cada lista
    async template(context: InventoryContext, requestContext: RequestContext): Promise<{ fileName: string; contentBase64: string }> {
        try {
            const definition = importable(context);
            const lists: { label: string; values: string[] }[] = [];
            for (const field of definition.fields) {
                if (field.type === 'answer') lists.push({ label: field.label, values: ['SI', 'NO', 'NA'] });
                else if (field.catalog)
                    lists.push({
                        label: field.label,
                        values: (await this.catalogLookup.items(field.catalog, requestContext.requestId)).map((item) => item.name),
                    });
            }
            const height = Math.max(0, ...lists.map((list) => list.values.length));
            const contentBase64 = await this.spreadsheet.write([
                {
                    name: DATA_SHEET,
                    columns: definition.fields.map((field) => ({
                        header: `${field.label}${field.required === 'yes' ? ' *' : ''}`,
                        key: field.key,
                        width: Math.max(18, field.label.length + 4),
                    })),
                    rows: [],
                    freezeHeader: true,
                },
                {
                    name: 'Valores',
                    columns: lists.map((list, index) => ({ header: list.label, key: `c${index}` })),
                    rows: Array.from({ length: height }, (_, row) => Object.fromEntries(lists.map((list, index) => [`c${index}`, list.values[row]]))),
                },
            ]);
            return { fileName: `plantilla_${context.toLowerCase()}.xlsx`, contentBase64 };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'template');
        }
    }

    // Valida estructura, tipos, catálogos, obligatorios y duplicados (en el lote y en la unidad)
    async validate(data: VerifyImportDto, context: RequestContext): Promise<ImportBatchSummary> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'validate');
            const definition = importable(data.context);
            await this.inventoryService.enabledDefinition(data.unitId, data.context, context.requestId);
            const rows = await this.readRows(definition, data.contentBase64);

            const catalogs: Record<string, CatalogItemRef[]> = {};
            for (const field of definition.fields)
                if (field.catalog) catalogs[field.key] = await this.catalogLookup.items(field.catalog, context.requestId);
            const items = Object.fromEntries(
                Object.values(catalogs)
                    .flat()
                    .map((item) => [item.id, item]),
            );
            // INV-06 AW: enlaces de Servicios de Internet del borrador, sobre el que se importa
            const draft = await this.draftService.resolve(data.unitId, 'draft');
            const knownLinks = new Set(draft ? (await this.inventoryRepository.findInternetLinks(draft.id)).map((link) => link.linkIdentifier) : []);

            const errors: ImportRowError[] = [];
            const valid: Attributes[] = [];
            const codes = new Map<string, number>();
            let duplicates = 0;
            for (const { rowNumber, values } of rows) {
                const rowErrors: ImportRowError[] = [];
                const attributes = toAttributes(definition, values, catalogs, (field, cause) => rowErrors.push({ row: rowNumber, field, cause }));
                const { clean, errors: typeErrors } = sanitizeAttributes(definition, attributes);
                for (const item of typeErrors) rowErrors.push({ row: rowNumber, field: item.label, cause: item.cause });
                for (const item of validateCatalogRefs(definition, clean, items))
                    rowErrors.push({ row: rowNumber, field: item.label, cause: item.cause });
                for (const item of requiredStatus(definition, clean, items).missing)
                    rowErrors.push({ row: rowNumber, field: item.label, cause: 'Obligatorio' });
                for (const reference of linkRefsOf(definition, clean)) {
                    if (!knownLinks.has(reference.value))
                        rowErrors.push({
                            row: rowNumber,
                            field: reference.field.label,
                            cause: `"${reference.value}" no es un enlace registrado en Servicios de Internet`,
                        });
                }
                const code = typeof clean.code === 'string' ? clean.code : '';
                if (code) {
                    const first = codes.get(code);
                    if (first !== undefined) {
                        duplicates++;
                        rowErrors.push({ row: rowNumber, field: CODE_LABEL, cause: `Duplicado con la fila ${first}` });
                    } else codes.set(code, rowNumber);
                }
                if (rowErrors.length) errors.push(...rowErrors);
                else valid.push(clean);
            }

            // RN-11: solo equipos nuevos; un código existente en la unidad es un error (no se actualiza)
            for (const equipment of await this.inventoryRepository.findEquipmentByCodes(data.unitId, [...codes.keys()])) {
                duplicates++;
                errors.push({
                    row: codes.get(equipment.code) ?? 0,
                    field: CODE_LABEL,
                    cause: 'Ya existe en la unidad; la importación no actualiza registros',
                });
            }
            const errorRows = new Set(errors.map((item) => item.row)).size;
            const batch = await this.importBatchRepository.create({
                unitId: data.unitId,
                context: data.context,
                fileName: data.fileName,
                status: errors.length ? ImportBatchStatus.CON_ERRORES : ImportBatchStatus.VALIDADO,
                totalRows: rows.length,
                validRows: rows.length - errorRows,
                errorRows,
                duplicates,
                errors,
                rows: errors.length ? [] : valid,
                createdBy: actor.sub,
            });
            void this.auditLog.record(context.requestId, {
                action: 'IMPORT_VALIDATED',
                entity: 'import_batch',
                entityId: batch.id,
                unitId: data.unitId,
                actorId: actor.sub,
                actorUsername: actor.username,
                after: { status: batch.status, totalRows: batch.totalRows, errorRows },
            });
            const { rows: _rows, ...summary } = batch;
            return summary;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'validate');
        }
    }

    // Importa un lote sin errores de forma atómica sobre el borrador
    async confirm(data: CreateImportDto, context: RequestContext): Promise<{ batchId: string; imported: number; rowVersion: number }> {
        try {
            const batch = await this.importBatchRepository.findById(data.batchId);
            if (!batch) throw rpcError(ErrorMessage.IMPORT_BATCH_NOT_FOUND, LOCATION, 'confirm');
            assertUnitAccess(context, batch.unitId, LOCATION, 'confirm');
            if (batch.status === ImportBatchStatus.IMPORTADO) throw rpcError(ErrorMessage.IMPORT_DONE, LOCATION, 'confirm');
            if (batch.status !== ImportBatchStatus.VALIDADO) throw rpcError(ErrorMessage.IMPORT_HAS_ERRORS, LOCATION, 'confirm');
            const definition = importable(batch.context);
            return await this.inventoryRepository.transaction(async (transaction) => {
                const result = await this.inventoryService.persistEquipment(
                    transaction,
                    { unitId: batch.unitId, definition, rows: batch.rows, rowVersion: data.rowVersion, origin: 'IMPORTACION' },
                    context,
                );
                await transaction.markBatchImported(batch.id);
                return { batchId: batch.id, imported: result.quantity, rowVersion: result.rowVersion };
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'confirm');
        }
    }

    // Filas no vacías de la hoja de datos, con el valor de cada campo según su encabezado
    private async readRows(definition: ContextDefinition, contentBase64: string): Promise<ParsedRow[]> {
        const sheet = await this.spreadsheet.read(contentBase64, DATA_SHEET);
        if (!sheet) throw rpcError(ErrorMessage.IMPORT_FILE, LOCATION, 'readRows');
        const headers = sheet.headers.map((header) => normalizeText(String(header ?? '').replace('*', '')));
        const columns: Record<string, number> = {};
        for (const field of definition.fields) {
            const index = headers.indexOf(normalizeText(field.label));
            if (index > 0) columns[field.key] = index;
        }
        const missing = definition.fields.filter((field) => field.required === 'yes' && !columns[field.key]);
        if (missing.length) throw rpcError(ErrorMessage.IMPORT_FILE, LOCATION, 'readRows', { missingColumns: missing.map((field) => field.label) });

        const rows = sheet.rows
            .map((row: SheetRow) => ({
                rowNumber: row.rowNumber,
                values: Object.fromEntries(Object.entries(columns).map(([key, column]) => [key, row.cells[column]])),
            }))
            .filter((row) => Object.values(row.values).some((value) => asText(value).trim() !== ''));
        if (rows.length > MAX_IMPORT_ROWS) throw rpcError(ErrorMessage.IMPORT_TOO_MANY_ROWS, LOCATION, 'readRows', { maxRows: MAX_IMPORT_ROWS });
        return rows;
    }
}

// La carga masiva aplica solo a contextos de equipos con código de inventario
function importable(context: InventoryContext): ContextDefinition {
    const definition = getContextDefinition(context);
    if (!hasEquipmentCode(definition)) throw rpcError(ErrorMessage.IMPORT_NOT_SUPPORTED, LOCATION, 'importable');
    return definition;
}

// Celdas de una fila convertidas a atributos: los nombres de catálogo se resuelven a ids
function toAttributes(
    definition: ContextDefinition,
    values: Record<string, unknown>,
    catalogs: Record<string, CatalogItemRef[]>,
    onError: (field: string, cause: string) => void,
): Attributes {
    const attributes: Attributes = {};
    for (const field of definition.fields) {
        const raw = values[field.key];
        const text = asText(raw);
        if (!text.trim()) continue;
        if (field.catalog) {
            const names = field.type === 'catalog-multi' ? text.split(/[;,]/) : [text];
            const parent = field.filterBy ? attributes[field.filterBy] : null;
            const ids = names.map((name) => {
                const candidates = (catalogs[field.key] ?? []).filter((item) => normalizeText(item.name) === normalizeText(name));
                return (parent ? candidates.find((item) => item.parentItemId === parent) : candidates[0])?.id;
            });
            if (ids.some((id) => !id)) onError(field.label, `Valor "${text}" no existe en el catálogo`);
            else attributes[field.key] = field.type === 'catalog-multi' ? ids : ids[0];
        } else if (field.type === 'answer') attributes[field.key] = normalizeText(raw).toUpperCase();
        else if (field.type === 'date' && raw instanceof Date) attributes[field.key] = raw.toISOString().slice(0, 10);
        else attributes[field.key] = raw;
    }
    return attributes;
}
