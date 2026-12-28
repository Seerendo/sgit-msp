import type { CatalogItem } from '../../domain/interfaces/catalog.interface';
import type { CatalogItemView } from '../interfaces/catalog-view.interface';

export function toCatalogItemView(item: CatalogItem): CatalogItemView {
    return { id: item.id, catalogCode: item.catalogCode, name: item.name, parentItemId: item.parentItemId, active: item.active };
}
