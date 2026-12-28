import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UnitType } from '../../domain/constants/unit-types';
import type { OrgUnit } from '../../domain/interfaces/org-unit.interface';
import { ORG_UNIT_REPOSITORY } from '../../domain/interfaces/org-unit.repository.interface';
import type { OrgUnitRepository } from '../../domain/interfaces/org-unit.repository.interface';

/**
 * Siembra al arrancar solo la raíz institucional (MSP y Planta Central). El catálogo oficial de Direcciones, Oficinas
 * Técnicas y establecimientos no fue aportado: no se inventan nombres ni unicódigos (PDF §01). Con SEED_DEMO_DATA=true
 * crea además una jerarquía marcada como DEMO para pruebas. Idempotente.
 */
@Injectable()
export class OrgSeedService implements OnApplicationBootstrap {
    readonly #logger = new Logger(OrgSeedService.name);

    constructor(
        @Inject(ORG_UNIT_REPOSITORY) private readonly unitRepository: OrgUnitRepository,
        private readonly config: ConfigService,
    ) {}

    async onApplicationBootstrap(): Promise<void> {
        const msp = await this.ensure(UnitType.MSP, 'MSP', 'Ministerio de Salud Pública', null);
        await this.ensure(UnitType.PLANTA_CENTRAL, 'PC', 'Planta Central', msp);
        if (this.config.get<string>('SEED_DEMO_DATA') !== 'true') return;
        const dp = await this.ensure(UnitType.DIRECCION_PROVINCIAL, 'DEMO-DP', '[DEMO] Dirección Provincial de demostración', msp, true);
        const ot = await this.ensure(UnitType.OFICINA_TECNICA, 'DEMO-OT', '[DEMO] Oficina Técnica de demostración', dp, true);
        await this.ensure(UnitType.ESTABLECIMIENTO_SALUD, 'DEMO-001', '[DEMO] Establecimiento de demostración', ot, true);
    }

    private async ensure(type: UnitType, officialCode: string, name: string, parent: OrgUnit | null, isDemo = false): Promise<OrgUnit> {
        const existing = await this.unitRepository.findByTypeAndCode(type, officialCode);
        if (existing) return existing;
        const unit = await this.unitRepository.create(
            { type, officialCode, name, typologyId: null, parentId: parent?.id ?? null, active: true, isDemo },
            parent?.path ?? null,
        );
        this.#logger.log(`Unidad ${type} "${name}" creada`);
        return unit;
    }
}
