import { Inject, Injectable } from '@nestjs/common';
import { CatalogRequestStatus, MAX_LISTED_REQUESTS } from '../../domain/constants/catalog-kinds';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import { CATALOG_REPOSITORY } from '../../domain/interfaces/catalog.repository.interface';
import type { CatalogRepository } from '../../domain/interfaces/catalog.repository.interface';
import { CATALOG_REQUEST_REPOSITORY } from '../../domain/interfaces/catalog-request.repository.interface';
import type { CatalogRequestRepository } from '../../domain/interfaces/catalog-request.repository.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateCatalogRequestDto, ResolveCatalogRequestDto } from '../dtos/catalog-request.dto';
import type { CatalogRequestResolutionView, CatalogRequestView } from '../interfaces/catalog-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';
import { CatalogService } from './catalog.service';

const LOCATION = 'CatalogRequestService';

/** Solicitudes al administrador para cambiar catálogos institucionales (PDF §01, ADM-04). */
@Injectable()
export class CatalogRequestService {
    constructor(
        @Inject(CATALOG_REQUEST_REPOSITORY) private readonly requestRepository: CatalogRequestRepository,
        @Inject(CATALOG_REPOSITORY) private readonly catalogRepository: CatalogRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
        private readonly catalogService: CatalogService,
    ) {}

    async createRequest(data: CreateCatalogRequestDto, context: RequestContext): Promise<CatalogRequestView> {
        try {
            if (!(await this.catalogRepository.findCatalogByCode(data.catalogCode)))
                throw rpcError(ErrorMessage.CATALOG_NOT_FOUND, LOCATION, 'createRequest');
            const request = await this.requestRepository.save({
                catalogCode: data.catalogCode,
                proposedValue: data.proposedValue.trim(),
                parentItemId: data.parentItemId ?? null,
                reason: data.reason ?? null,
                requestedBy: context.user?.sub ?? '',
                requestedByUsername: context.user?.username ?? '',
            });
            void this.audit(context, 'CATALOG_REQUEST_CREATED', request.id, request);
            return request;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'createRequest');
        }
    }

    async listRequests(status: CatalogRequestStatus | undefined): Promise<CatalogRequestView[]> {
        try {
            return await this.requestRepository.findLatest(status, MAX_LISTED_REQUESTS);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'listRequests');
        }
    }

    async resolveRequest(data: ResolveCatalogRequestDto, context: RequestContext): Promise<CatalogRequestResolutionView> {
        try {
            const request = await this.requestRepository.findById(data.id);
            if (!request) throw rpcError(ErrorMessage.CATALOG_REQUEST_NOT_FOUND, LOCATION, 'resolveRequest');
            if (request.status !== CatalogRequestStatus.PENDIENTE)
                throw rpcError(ErrorMessage.CATALOG_REQUEST_ALREADY_RESOLVED, LOCATION, 'resolveRequest');
            // Aprobar crea el valor con las mismas reglas que una alta directa (duplicidad, padre, permiso)
            const item = data.approve
                ? await this.catalogService.createItem(
                      { catalogCode: request.catalogCode, name: request.proposedValue, parentItemId: request.parentItemId ?? undefined },
                      context,
                  )
                : null;
            const resolved = await this.requestRepository.resolve(request.id, {
                status: data.approve ? CatalogRequestStatus.APROBADA : CatalogRequestStatus.RECHAZADA,
                resolvedBy: context.user?.sub ?? null,
                resolution: data.resolution ?? null,
            });
            void this.audit(context, 'CATALOG_REQUEST_RESOLVED', request.id, { status: resolved.status });
            return { request: resolved, item };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'resolveRequest');
        }
    }

    private audit(context: RequestContext, action: string, entityId: string, after: unknown): Promise<void> {
        return this.auditLog.record(context.requestId, {
            action,
            entity: 'catalog_request',
            entityId,
            actorId: context.user?.sub,
            actorUsername: context.user?.username,
            after,
        });
    }
}
