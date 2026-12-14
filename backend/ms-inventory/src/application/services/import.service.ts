import ExcelJS from 'exceljs';

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { assertUnitAccess, AuthUser, ContextDefinition, getContextDefinition, ImportBatchStatus, InventoryContext } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcNotFoundException } from 'lib/shared/errors';

import { EquipmentORM, ImportBatchORM, ImportRowError, InternetLinkORM } from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';
import { CatalogItemRef, CatalogProxy } from '../../infrastructure/proxies/catalog.proxy';
import { linkRefsOf, requiredStatus, sanitizeAttributes, validateCatalogRefs } from '../helpers/attributes';
import { DraftService } from './draft.service';
import { InventoryService } from './inventory.service';

const MAX_ROWS = 2000;
const norm = (v: any) =>
    String(v ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();

/** IMP-01/IMP-02: plantilla por contexto; solo nuevos equipos; bloquear lote con errores; no sobrescribir (RN-11). */
@Injectable()
export class ImportService {
    constructor(
        private readonly dataSource: DataSource,
        private readonly inventoryService: InventoryService,
        private readonly catalog: CatalogProxy,
        private readonly audit: AuditEmitterService,
        private readonly drafts: DraftService,
        @InjectRepository(InternetLinkORM) private readonly links: Repository<InternetLinkORM>,
        @InjectRepository(ImportBatchORM) private readonly batches: Repository<ImportBatchORM>,
        @InjectRepository(EquipmentORM) private readonly equipment: Repository<EquipmentORM>,
    ) {}

    private importable(context: InventoryContext): ContextDefinition {
        const def = getContextDefinition(context);
        if (!def || !def.fields.some((f) => f.key === 'code')) throw new RpcBadRequestException('La carga masiva aplica solo a contextos de equipos');
        return def;
    }

    /** Genera la plantilla .xlsx (base64) con una hoja de datos y listas de valores válidos. */
    async template(context: InventoryContext) {
        const def = this.importable(context);
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Datos');
        ws.columns = def.fields.map((f) => ({
            header: `${f.label}${f.required === 'yes' ? ' *' : ''}`,
            key: f.key,
            width: Math.max(18, f.label.length + 4),
        }));
        ws.getRow(1).font = { bold: true };
        ws.views = [{ state: 'frozen', ySplit: 1 }];

        const lists = wb.addWorksheet('Valores');
        let col = 1;
        for (const f of def.fields.filter((x) => x.catalog || x.type === 'answer')) {
            const values = f.type === 'answer' ? ['SI', 'NO', 'NA'] : (await this.catalog.items(f.catalog)).map((i) => i.name);
            lists.getColumn(col).values = [f.label, ...values];
            lists.getCell(1, col).font = { bold: true };
            col++;
        }
        const buffer = await wb.xlsx.writeBuffer();
        return { fileName: `plantilla_${context.toLowerCase()}.xlsx`, contentBase64: Buffer.from(buffer as ArrayBuffer).toString('base64') };
    }

    /** Valida estructura, tipos, catálogos, obligatorios y duplicados (en lote y en la unidad). */
    async validate(data: { unitId: string; context: InventoryContext; fileName: string; contentBase64: string }, user: AuthUser) {
        assertUnitAccess(user, data.unitId);
        const def = this.importable(data.context);
        await this.inventoryService.enabledDefinition(data.unitId, data.context);
        const rows = await this.readRows(def, data.contentBase64);

        const catalogs: Record<string, CatalogItemRef[]> = {};
        for (const f of def.fields.filter((x) => x.catalog)) catalogs[f.key] = await this.catalog.items(f.catalog);
        // INV-06 AW: enlaces registrados en Servicios de Internet del borrador (se importa sobre el borrador)
        const draft = await this.drafts.resolveVersion(data.unitId, 'draft');
        const knownLinks = new Set(draft ? (await this.links.findBy({ versionId: draft.id })).map((l) => l.linkIdentifier) : []);

        const errors: ImportRowError[] = [];
        const valid: Record<string, any>[] = [];
        const codes = new Map<string, number>();
        let duplicates = 0;

        for (const { rowNumber, values } of rows) {
            const rowErrors: ImportRowError[] = [];
            const attrs: Record<string, any> = {};
            for (const f of def.fields) {
                const raw = values[f.key];
                if (raw === undefined || raw === null || String(raw).trim() === '') continue;
                if (f.catalog) {
                    const names = f.type === 'catalog-multi' ? String(raw).split(/[;,]/) : [String(raw)];
                    const ids = names.map((n) => {
                        const candidates = catalogs[f.key].filter((i) => norm(i.name) === norm(n));
                        const parent = f.filterBy ? attrs[f.filterBy] : null;
                        return (parent ? candidates.find((c) => c.parentItemId === parent) : candidates[0])?.id;
                    });
                    if (ids.some((x) => !x)) rowErrors.push({ row: rowNumber, field: f.label, cause: `Valor "${raw}" no existe en el catálogo` });
                    else attrs[f.key] = f.type === 'catalog-multi' ? ids : ids[0];
                } else if (f.type === 'answer') attrs[f.key] = norm(raw).toUpperCase().replace('SÍ', 'SI');
                else if (f.type === 'date' && raw instanceof Date) attrs[f.key] = raw.toISOString().slice(0, 10);
                else attrs[f.key] = typeof raw === 'object' && 'text' in raw ? raw.text : raw;
            }
            const { clean, errors: typeErrors } = sanitizeAttributes(def, attrs);
            typeErrors.forEach((e) => rowErrors.push({ row: rowNumber, field: e.label, cause: e.cause }));
            const items = Object.fromEntries(
                Object.values(catalogs)
                    .flat()
                    .map((i) => [i.id, i]),
            );
            validateCatalogRefs(def, clean, items).forEach((e) => rowErrors.push({ row: rowNumber, field: e.label, cause: e.cause }));
            requiredStatus(def, clean, items).missing.forEach((m) => rowErrors.push({ row: rowNumber, field: m.label, cause: 'Obligatorio' }));
            linkRefsOf(def, clean)
                .filter((r) => !knownLinks.has(r.value))
                .forEach((r) => rowErrors.push({ row: rowNumber, field: r.field.label, cause: `"${r.value}" no es un enlace registrado en Servicios de Internet` }));

            if (clean.code) {
                if (codes.has(clean.code)) {
                    duplicates++;
                    rowErrors.push({ row: rowNumber, field: 'Código de inventario', cause: `Duplicado con la fila ${codes.get(clean.code)}` });
                } else codes.set(clean.code, rowNumber);
            }
            if (rowErrors.length) errors.push(...rowErrors);
            else valid.push(clean);
        }

        // RN-11: solo nuevos equipos; un código existente en la unidad es un error (no se actualiza)
        if (codes.size) {
            const existing = await this.equipment.find({ where: { unitId: data.unitId, code: In([...codes.keys()]) } });
            for (const e of existing) {
                duplicates++;
                errors.push({
                    row: codes.get(e.code),
                    field: 'Código de inventario',
                    cause: 'Ya existe en la unidad; la importación no actualiza registros',
                });
            }
        }
        const errorRows = new Set(errors.map((e) => e.row)).size;
        const batch = await this.batches.save(
            this.batches.create({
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
                createdBy: user.sub,
            }),
        );
        this.audit.record({
            source: 'ms-inventory',
            action: 'IMPORT_VALIDATED',
            entity: 'import_batch',
            entityId: batch.id,
            unitId: data.unitId,
            actorId: user.sub,
            actorUsername: user.username,
            after: { status: batch.status, totalRows: batch.totalRows, errorRows },
        });
        const { rows: _rows, ...summary } = batch;
        return summary;
    }

    /** Confirma la importación de un lote sin errores (atómico, sobre el borrador). */
    async confirm(batchId: string, rowVersion: number, user: AuthUser) {
        const batch = await this.batches.findOneBy({ id: batchId });
        if (!batch) throw new RpcNotFoundException('Lote no encontrado');
        assertUnitAccess(user, batch.unitId);
        if (batch.status === ImportBatchStatus.IMPORTADO) throw new RpcConflictException(InventoryErrors.IMPORT_DONE);
        if (batch.status !== ImportBatchStatus.VALIDADO) throw new RpcConflictException(InventoryErrors.IMPORT_HAS_ERRORS);

        return this.dataSource.transaction(async (em) => {
            const def = this.importable(batch.context);
            const result = await this.inventoryService.persistEquipment(
                { unitId: batch.unitId, def, rows: batch.rows, rowVersion, origin: 'IMPORTACION' },
                user,
                em,
            );
            await em.update(ImportBatchORM, batch.id, { status: ImportBatchStatus.IMPORTADO, importedAt: new Date(), rows: [] });
            return { batchId: batch.id, imported: result.quantity, rowVersion: result.rowVersion };
        });
    }

    private async readRows(def: ContextDefinition, base64: string) {
        const wb = new ExcelJS.Workbook();
        try {
            await wb.xlsx.load(Buffer.from(base64 ?? '', 'base64') as any);
        } catch {
            throw new RpcBadRequestException(InventoryErrors.IMPORT_FILE);
        }
        const ws = wb.getWorksheet('Datos') ?? wb.worksheets[0];
        if (!ws) throw new RpcBadRequestException(InventoryErrors.IMPORT_FILE);
        const headers = (ws.getRow(1).values as any[]).map((h) => norm(String(h ?? '').replace('*', '')));
        const colOf: Record<string, number> = {};
        for (const f of def.fields) {
            const idx = headers.indexOf(norm(f.label));
            if (idx > 0) colOf[f.key] = idx;
        }
        const missing = def.fields.filter((f) => f.required === 'yes' && !colOf[f.key]);
        if (missing.length) throw new RpcBadRequestException(InventoryErrors.IMPORT_FILE, { missingColumns: missing.map((m) => m.label) });

        const rows: { rowNumber: number; values: Record<string, any> }[] = [];
        ws.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;
            const values: Record<string, any> = {};
            for (const [key, col] of Object.entries(colOf)) values[key] = row.getCell(col).value;
            if (Object.values(values).some((v) => v !== null && v !== undefined && String(v).trim() !== '')) rows.push({ rowNumber, values });
        });
        if (rows.length > MAX_ROWS) throw new RpcBadRequestException(`El archivo supera el máximo de ${MAX_ROWS} filas`);
        return rows;
    }
}
