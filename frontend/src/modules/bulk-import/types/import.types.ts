export interface ImportRowError {
  row: number;
  field?: string;
  cause: string;
}

export interface ImportBatch {
  id: string;
  unitId: string;
  context: string;
  fileName: string;
  status: 'VALIDADO' | 'CON_ERRORES' | 'IMPORTADO';
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicates: number;
  errors: ImportRowError[];
}
