import type { CatalogRequestStatus } from '../constants/catalog-kinds';
import type { CatalogRequest, CatalogRequestResolution, NewCatalogRequest } from './catalog.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const CATALOG_REQUEST_REPOSITORY = Symbol('CATALOG_REQUEST_REPOSITORY');

/** Puerto de las solicitudes de cambio a catálogos institucionales (ADM-04). */
export interface CatalogRequestRepository {
    findById(id: string): Promise<CatalogRequest | null>;
    findLatest(status: CatalogRequestStatus | undefined, limit: number): Promise<CatalogRequest[]>;
    save(request: NewCatalogRequest): Promise<CatalogRequest>;
    resolve(id: string, resolution: CatalogRequestResolution): Promise<CatalogRequest>;
}
