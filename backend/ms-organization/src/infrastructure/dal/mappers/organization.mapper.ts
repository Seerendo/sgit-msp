import type { ContextConfig } from '../../../domain/interfaces/context-config.interface';
import type { OrgUnit } from '../../../domain/interfaces/org-unit.interface';
import type { ORMContextConfig } from '../entities/context-config.entity';
import type { ORMOrgUnit } from '../entities/org-unit.entity';

export function toOrgUnit(entity: ORMOrgUnit): OrgUnit {
    const unit: OrgUnit = {
        id: entity.id,
        type: entity.type,
        officialCode: entity.officialCode,
        name: entity.name,
        typologyId: entity.typologyId,
        parentId: entity.parentId,
        path: entity.path,
        active: entity.active,
        isDemo: entity.isDemo,
    };
    // El nombre del padre solo viaja cuando la consulta cargó la relación
    if (entity.parent !== undefined) unit.parentName = entity.parent?.name;
    return unit;
}

export function toContextConfig(entity: ORMContextConfig): ContextConfig {
    return { unitType: entity.unitType, context: entity.context, enabled: entity.enabled };
}
