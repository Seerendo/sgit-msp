import { Injectable } from '@nestjs/common';
import { firstValueFrom, timeout } from 'rxjs';

import { ClientProxyService, OrganizationPattern } from 'lib/modules/proxy';
import { InventoryContext } from 'lib/shared/constants';

export interface UnitRef {
    id: string;
    type: string;
    officialCode: string;
    name: string;
}

/** Adaptador hacia ms-organization. */
@Injectable()
export class OrganizationProxy {
    constructor(private readonly clientProxy: ClientProxyService) {}

    enabledContexts(unitId: string): Promise<InventoryContext[]> {
        return firstValueFrom(
            this.clientProxy.clientProxyOrganization().send(OrganizationPattern.ORG_CONTEXTS_FOR_UNIT, { data: { unitId } }).pipe(timeout(10000)),
        );
    }

    unitsByIds(ids: string[]): Promise<UnitRef[]> {
        if (!ids.length) return Promise.resolve([]);
        return firstValueFrom(
            this.clientProxy.clientProxyOrganization().send(OrganizationPattern.ORG_UNITS_BY_IDS, { data: { ids } }).pipe(timeout(10000)),
        );
    }

    /** Unidad territorial y todas sus descendientes. */
    descendantIds(unitId: string): Promise<string[]> {
        return firstValueFrom(
            this.clientProxy.clientProxyOrganization().send(OrganizationPattern.ORG_UNIT_DESCENDANT_IDS, { data: { unitId } }).pipe(timeout(10000)),
        );
    }

    async unitMap(ids: string[]): Promise<Record<string, UnitRef>> {
        const units = await this.unitsByIds([...new Set(ids.filter(Boolean))]);
        return Object.fromEntries(units.map((u) => [u.id, u]));
    }
}
