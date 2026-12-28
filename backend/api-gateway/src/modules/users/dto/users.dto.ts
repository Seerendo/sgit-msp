import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

import { PaginationDto } from 'lib/shared/dtos/pagination.dto';

export class UserQueryDto extends PaginationDto {}

export class CreateUserDto {
    @ApiProperty()
    @IsString()
    @Matches(/^[a-zA-Z0-9._-]{3,60}$/, { message: 'Usuario: 3-60 caracteres alfanuméricos, punto, guion o guion bajo' })
    username: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    fullName: string;

    @ApiProperty()
    @IsEmail()
    @MaxLength(150)
    email: string;

    @ApiProperty()
    @IsUUID()
    profileId: string;

    @ApiPropertyOptional({ default: true })
    @IsOptional()
    @IsBoolean()
    active?: boolean;

    @ApiProperty({ description: 'Contraseña temporal; se exigirá cambio en el primer ingreso' })
    @IsString()
    @IsNotEmpty()
    password: string;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {}

export class SetUserUnitsDto {
    @ApiProperty({ type: [String] })
    @IsArray()
    @ArrayUnique()
    @IsUUID('all', { each: true })
    unitIds: string[];
}

export class SetProfilePermissionsDto {
    @ApiProperty({ type: [String], example: ['INVENTORY:view', 'INVENTORY:edit'] })
    @IsArray()
    @ArrayUnique()
    @IsString({ each: true })
    permissions: string[];
}
