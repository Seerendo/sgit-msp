import { Injectable } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CatalogItemRef } from '../../domain/interfaces/catalog-item.interface';
import type { CatalogDirectory } from '../../domain/interfaces/directory.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { TcpClient } from './tcp-client';

/** Adaptador del puerto CatalogDirectory: cliente TCP de ms-catalog. */
@Injectable()
export class CatalogClient implements CatalogDirectory, OnApplicationShutdown {
    readonly #client: TcpClient;

    constructor(config: ConfigService) {
        this.#client = new TcpClient(config, 'MS_CATALOG', {
            location: 'CatalogClient',
            unavailable: ErrorMessage.CATALOG_SERVICE_UNAVAILABLE,
            failure: ErrorMessage.CATALOG_SERVICE_ERROR,
        });
    }

    async onApplicationShutdown(): Promise<void> {
        await this.#client.close();
    }

    async findItemsByIds(ids: string[], requestId: string): Promise<Record<string, CatalogItemRef>> {
        const unique = [...new Set(ids.filter((id) => typeof id === 'string' && id))];
        if (!unique.length) return {};
        const items = await this.#client.send<CatalogItemRef[]>('LIST_CATALOG_ITEMS_BY_IDS', requestId, { ids: unique }, 'findItemsByIds');
        return Object.fromEntries(items.map((item) => [item.id, item]));
    }

    async findItems(catalogCode: string, requestId: string): Promise<CatalogItemRef[]> {
        return this.#client.send<CatalogItemRef[]>('LIST_CATALOG_ITEMS', requestId, { catalogCode }, 'findItems');
    }
}
