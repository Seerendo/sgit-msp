export interface Catalog {
  id: string;
  code: string;
  name: string;
  /** INSTITUCIONAL: solo administración. TECNOLOGICO: ampliable con control de duplicados. */
  kind: 'INSTITUCIONAL' | 'TECNOLOGICO';
  parentCatalogCode: string | null;
}

export interface CatalogItem {
  id: string;
  catalogCode: string;
  name: string;
  parentItemId: string | null;
  active: boolean;
}

export interface CatalogRequest {
  id: string;
  catalogCode: string;
  proposedValue: string;
  parentItemId: string | null;
  reason: string | null;
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  requestedByUsername?: string;
  resolution?: string | null;
  createdAt: string;
}
