import { ArrayMaxSize, IsArray, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateProfilePermissionsDto {
    @IsUUID()
    profileId: string;

    @IsArray()
    @ArrayMaxSize(200)
    @IsString({ each: true })
    @MaxLength(60, { each: true })
    permissions: string[];
}
