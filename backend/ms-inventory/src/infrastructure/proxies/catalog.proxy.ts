import { Injectable } from '@nestjs/common';
import { firstValueFrom, timeout } from 'rxjs';

import { CatalogPattern, ClientProxyService } from 'lib/modules/proxy';

export interface CatalogItemRef {
    id: string;
    catalogCode: string;
    name: string;
    parentItemId: string | null;
    active: boolean;
}

/** Adaptador hacia ms-catalog. */
@Injectable()
export class CatalogProxy {
    constructor(private readonly clientProxy: ClientProxyService) {}

    async itemsByIds(ids: string[]): Promise<Record<string, CatalogItemRef>> {
        const unique = [...new Set(ids.filter((x) => typeof x === 'string' && x))];
        if (!unique.length) return {};
        const items: CatalogItemRef[] = await firstValueFrom(
            this.clientProxy
                .clientProxyCatalog()
                .send(CatalogPattern.CAT_ITEMS_VALIDATE, { data: { ids: unique } })
                .pipe(timeout(10000)),
        );
        return Object.fromEntries(items.map((i) => [i.id, i]));
    }

    items(catalogCode: string): Promise<CatalogItemRef[]> {
        return firstValueFrom(
            this.clientProxy.clientProxyCatalog().send(CatalogPattern.CAT_ITEMS_LIST, { data: { catalogCode } }).pipe(timeout(10000)),
        );
    }
}
