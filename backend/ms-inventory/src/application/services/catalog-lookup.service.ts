import { Inject, Injectable } from '@nestjs/common';
import type { ContextDefinition } from '../../domain/constants/inventory-contexts';
import type { CatalogItemRef } from '../../domain/interfaces/catalog-item.interface';
import { CATALOG_DIRECTORY } from '../../domain/interfaces/directory.interface';
import type { CatalogDirectory } from '../../domain/interfaces/directory.interface';
import type { Attributes } from '../../domain/interfaces/inventory.interface';
import { catalogIdsOf, sanitizeAttributes, validateCatalogRefs } from '../../domain/services/attributes';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';

const LOCATION = 'CatalogLookupService';

/** Consultas a ms-catalog compartidas por los casos de uso: nombres para mostrar y validación de atributos. */
@Injectable()
export class CatalogLookupService {
    constructor(@Inject(CATALOG_DIRECTORY) private readonly catalogDirectory: CatalogDirectory) {}

    async itemsByIds(ids: string[], requestId: string): Promise<Record<string, CatalogItemRef>> {
        return this.catalogDirectory.findItemsByIds(ids, requestId);
    }

    async items(catalogCode: string, requestId: string): Promise<CatalogItemRef[]> {
        return this.catalogDirectory.findItems(catalogCode, requestId);
    }

    // Nombre de cada valor de catálogo referenciado por los atributos
    async labels(definition: ContextDefinition, attributes: Attributes[], requestId: string): Promise<Record<string, string>> {
        const items = await this.catalogDirectory.findItemsByIds(
            attributes.flatMap((item) => catalogIdsOf(definition, item)),
            requestId,
        );
        return Object.fromEntries(Object.values(items).map((item) => [item.id, item.name]));
    }

    // Tipos, formatos y referencias de catálogo; devuelve los atributos normalizados
    async validAttributes(definition: ContextDefinition, input: Attributes, requestId: string): Promise<Attributes> {
        const { clean, errors } = sanitizeAttributes(definition, input);
        const items = await this.catalogDirectory.findItemsByIds(catalogIdsOf(definition, clean), requestId);
        const all = [...errors, ...validateCatalogRefs(definition, clean, items)];
        if (all.length) throw rpcError(ErrorMessage.INVALID_ATTRIBUTES, LOCATION, 'validAttributes', all);
        return clean;
    }
}
