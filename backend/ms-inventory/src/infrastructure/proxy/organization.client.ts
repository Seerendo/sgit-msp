import { Injectable } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { InventoryContext } from '../../domain/constants/inventory-contexts';
import type { UnitRef } from '../../domain/interfaces/catalog-item.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { TcpClient } from './tcp-client';

/** Adaptador del puerto OrganizationDirectory: cliente TCP de ms-organization. */
@Injectable()
export class OrganizationClient implements OrganizationDirectory, OnApplicationShutdown {
    readonly #client: TcpClient;

    constructor(config: ConfigService) {
        this.#client = new TcpClient(config, 'MS_ORGANIZATION', {
            location: 'OrganizationClient',
            unavailable: ErrorMessage.ORGANIZATION_SERVICE_UNAVAILABLE,
            failure: ErrorMessage.ORGANIZATION_SERVICE_ERROR,
        });
    }

    async onApplicationShutdown(): Promise<void> {
        await this.#client.close();
    }

    async findEnabledContexts(unitId: string, requestId: string): Promise<InventoryContext[]> {
        return this.#client.send<InventoryContext[]>('LIST_UNIT_CONTEXTS', requestId, { unitId }, 'findEnabledContexts');
    }

    async findUnitsByIds(ids: string[], requestId: string): Promise<Record<string, UnitRef>> {
        const unique = [...new Set(ids.filter(Boolean))];
        if (!unique.length) return {};
        const units = await this.#client.send<UnitRef[]>('LIST_UNITS_BY_IDS', requestId, { ids: unique }, 'findUnitsByIds');
        return Object.fromEntries(units.map((unit) => [unit.id, unit]));
    }

    async findDescendantIds(unitId: string, requestId: string): Promise<string[]> {
        return this.#client.send<string[]>('LIST_UNIT_DESCENDANT_IDS', requestId, { unitId }, 'findDescendantIds');
    }
}
