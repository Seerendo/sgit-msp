import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { CellValue } from 'exceljs';
import type { SheetContent, SheetRow, SheetSpec, Spreadsheet } from '../../domain/interfaces/spreadsheet.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { toRpcException } from 'lib/errors/rpc-error.helper';

const LOCATION = 'ExcelSpreadsheet';
const CREATOR = 'SGIT-MSP';

// Valor simple de una celda: texto enriquecido, hipervínculos y fórmulas se reducen a su texto o resultado
export function cellValue(value: CellValue): unknown {
    if (value === null || value === undefined || value instanceof Date || typeof value !== 'object') return value ?? null;
    if ('richText' in value) return value.richText.map((part) => part.text).join('');
    if ('text' in value) return value.text;
    if ('result' in value) return value.result ?? null;
    return null;
}

/** Adaptador del puerto Spreadsheet sobre exceljs. */
@Injectable()
export class ExcelSpreadsheet implements Spreadsheet {
    async write(sheets: SheetSpec[]): Promise<string> {
        try {
            const workbook = new ExcelJS.Workbook();
            workbook.creator = CREATOR;
            for (const sheet of sheets) {
                const worksheet = workbook.addWorksheet(sheet.name);
                worksheet.columns = sheet.columns.map((column) => ({ header: column.header, key: column.key, width: column.width }));
                worksheet.getRow(1).font = { bold: true };
                if (sheet.freezeHeader) worksheet.views = [{ state: 'frozen', ySplit: 1 }];
                for (const row of sheet.rows) worksheet.addRow(row);
            }
            return Buffer.from(await workbook.xlsx.writeBuffer()).toString('base64');
        } catch (error) {
            throw toRpcException(error, LOCATION, 'write', ErrorMessage.SPREADSHEET_ERROR);
        }
    }

    async read(contentBase64: string, sheetName: string): Promise<SheetContent | null> {
        const workbook = new ExcelJS.Workbook();
        try {
            await workbook.xlsx.load(Buffer.from(contentBase64, 'base64') as unknown as ArrayBuffer);
        } catch {
            return null;
        }
        const worksheet = workbook.getWorksheet(sheetName) ?? workbook.worksheets[0];
        if (!worksheet) return null;
        const headers = (worksheet.getRow(1).values as CellValue[]).map((value) => {
            const header = cellValue(value);
            return typeof header === 'string' || typeof header === 'number' ? String(header) : '';
        });
        const rows: SheetRow[] = [];
        worksheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;
            const cells: unknown[] = [];
            row.eachCell({ includeEmpty: false }, (cell, column) => (cells[column] = cellValue(cell.value)));
            rows.push({ rowNumber, cells });
        });
        return { headers, rows };
    }
}
