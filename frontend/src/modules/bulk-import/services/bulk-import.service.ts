import { api } from '@/shared/lib/http';
import type { Base64File } from '@/shared/types/api';

import type { ImportBatch } from '../types/import.types';

export const bulkImportService = {
  template: (context: string) => api<Base64File>(`/bulk-import/templates/${context}`),
  validate: (body: { unitId: string; context: string; fileName: string; contentBase64: string }) => api<ImportBatch>('/bulk-import/validate', { method: 'POST', body }),
  confirm: (batchId: string, rowVersion: number) => api<{ batchId: string; imported: number; rowVersion: number }>(`/bulk-import/${batchId}/confirm`, { method: 'POST', body: { rowVersion } }),
};
