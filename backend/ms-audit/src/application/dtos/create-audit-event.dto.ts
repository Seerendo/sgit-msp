import { IsISO8601, IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Evento de auditoría emitido por los demás microservicios. */
export class CreateAuditEventDto {
    @IsOptional()
    @IsISO8601()
    occurredAt?: string;

    @IsOptional()
    @IsUUID()
    actorId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    actorUsername?: string;

    @IsString()
    @MaxLength(60)
    action: string;

    @IsString()
    @MaxLength(60)
    entity: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    entityId?: string;

    @IsOptional()
    @IsUUID()
    unitId?: string;

    @IsOptional()
    @IsObject()
    before?: Record<string, unknown>;

    @IsOptional()
    @IsObject()
    after?: Record<string, unknown>;

    @IsString()
    @MaxLength(40)
    source: string;
}
