// Token de inyección: las interfaces no existen en tiempo de ejecución
export const SPREADSHEET = Symbol('SPREADSHEET');

interface SheetColumn {
    header: string;
    key: string;
    width?: number;
}

export interface SheetSpec {
    name: string;
    columns: SheetColumn[];
    rows: Record<string, unknown>[];
    // Inmoviliza la fila de encabezados
    freezeHeader?: boolean;
}

export interface SheetRow {
    rowNumber: number;
    // Valor de cada celda por número de columna (desde 1): texto, número, fecha o booleano
    cells: unknown[];
}

export interface SheetContent {
    // Encabezado de cada columna por número de columna (desde 1)
    headers: string[];
    rows: SheetRow[];
}

/** Puerto de libros .xlsx: los archivos viajan en base64. */
export interface Spreadsheet {
    write(sheets: SheetSpec[]): Promise<string>;
    // Lee la hoja con ese nombre o, sin ella, la primera. null si el archivo no es un .xlsx legible
    read(contentBase64: string, sheetName: string): Promise<SheetContent | null>;
}
