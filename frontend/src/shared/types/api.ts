/** Respuesta paginada estándar del api-gateway. */
export interface Paginated<T> {
  items: T[];
  page: number;
  size: number;
  totalCount: number;
  totalPages: number;
}

/** Archivo generado por el backend (plantillas, reportes). */
export interface Base64File {
  fileName: string;
  contentBase64: string;
}

export type Query = Record<string, string | number | boolean | string[] | undefined | null>;
