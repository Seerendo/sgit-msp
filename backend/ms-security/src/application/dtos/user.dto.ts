import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    IsArray,
    IsBoolean,
    IsEmail,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    Matches,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../domain/constants/pagination';

const USERNAME = /^[a-zA-Z0-9._-]{3,60}$/;
const USERNAME_MESSAGE = 'Usuario: 3-60 caracteres alfanuméricos, punto, guion o guion bajo';
// Tope de unidades asignadas a un usuario en una sola operación
const MAX_UNITS = 1000;

export class ListUsersDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(MAX_PAGE_SIZE)
    size: number = DEFAULT_PAGE_SIZE;
}

export class UserIdDto {
    @IsUUID()
    id: string;
}

export class CreateUserDto {
    @IsString()
    @Matches(USERNAME, { message: USERNAME_MESSAGE })
    username: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    fullName: string;

    @IsEmail()
    @MaxLength(150)
    email: string;

    @IsUUID()
    profileId: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;

    // Contraseña temporal: Keycloak exige cambiarla en el primer ingreso. Su ausencia se informa con un mensaje propio
    @IsOptional()
    @IsString()
    @MaxLength(128)
    password?: string;
}

export class UpdateUserDto {
    @IsUUID()
    id: string;

    @IsOptional()
    @IsString()
    @Matches(USERNAME, { message: USERNAME_MESSAGE })
    username?: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    fullName?: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(150)
    email?: string;

    @IsOptional()
    @IsUUID()
    profileId?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    password?: string;
}

export class UserUnitsDto {
    @IsUUID()
    userId: string;
}

export class UpdateUserUnitsDto {
    @IsUUID()
    userId: string;

    @IsArray()
    @ArrayMaxSize(MAX_UNITS)
    @IsUUID('all', { each: true })
    unitIds: string[];
}
