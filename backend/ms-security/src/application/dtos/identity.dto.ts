import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Claims del token de Keycloak que envía el gateway. */
export class GetAuthUserDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    sub: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    username: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(150)
    email?: string;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    fullName?: string;
}
