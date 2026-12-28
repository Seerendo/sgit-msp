import { IsBoolean, IsEnum } from 'class-validator';
import { InventoryContext } from '../../domain/constants/inventory-contexts';
import { UnitType } from '../../domain/constants/unit-types';

export class UpdateContextConfigDto {
    @IsEnum(UnitType)
    unitType: UnitType;

    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsBoolean()
    enabled: boolean;
}
