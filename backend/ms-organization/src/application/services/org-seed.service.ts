import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UnitType } from 'lib/shared';

import { OrgUnitORM } from '../../infrastructure/dbal/entities';

/**
 * Siembra solo la raíz institucional (MSP y Planta Central). El catálogo oficial de Direcciones,
 * Oficinas Técnicas y establecimientos no fue aportado: no se inventan nombres ni unicódigos (PDF §01).
 * Con SEED_DEMO_DATA=true se crea una jerarquía marcada como DEMO para pruebas.
 */
@Injectable()
export class OrgSeedService implements OnApplicationBootstrap {
    private readonly logger = new Logger(OrgSeedService.name);

    constructor(
        @InjectRepository(OrgUnitORM) private readonly units: Repository<OrgUnitORM>,
        private readonly config: ConfigService,
    ) {}

    async onApplicationBootstrap() {
        const msp = await this.ensure(UnitType.MSP, 'MSP', 'Ministerio de Salud Pública', null);
        await this.ensure(UnitType.PLANTA_CENTRAL, 'PC', 'Planta Central', msp);

        if (this.config.get('SEED_DEMO_DATA') === 'true') {
            const dp = await this.ensure(UnitType.DIRECCION_PROVINCIAL, 'DEMO-DP', '[DEMO] Dirección Provincial de demostración', msp, true);
            const ot = await this.ensure(UnitType.OFICINA_TECNICA, 'DEMO-OT', '[DEMO] Oficina Técnica de demostración', dp, true);
            await this.ensure(UnitType.ESTABLECIMIENTO_SALUD, 'DEMO-001', '[DEMO] Establecimiento de demostración', ot, true);
        }
    }

    private async ensure(type: UnitType, officialCode: string, name: string, parent: OrgUnitORM | null, isDemo = false) {
        let unit = await this.units.findOneBy({ type, officialCode });
        if (unit) return unit;
        unit = await this.units.save(this.units.create({ type, officialCode, name, parentId: parent?.id ?? null, isDemo }));
        unit.path = `${parent?.path ?? '/'}${unit.id}/`;
        await this.units.save(unit);
        this.logger.log(`Unidad ${type} "${name}" creada`);
        return unit;
    }
}
