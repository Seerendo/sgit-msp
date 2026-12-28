import { ExcelSpreadsheet, cellValue } from './excel.spreadsheet';

describe('ExcelSpreadsheet', () => {
    const spreadsheet = new ExcelSpreadsheet();

    it('escribe y vuelve a leer una hoja por nombre', async () => {
        const content = await spreadsheet.write([
            { name: 'Otra', columns: [{ header: 'X', key: 'x' }], rows: [{ x: 1 }] },
            {
                name: 'Datos',
                columns: [
                    { header: 'Código *', key: 'code' },
                    { header: 'Cantidad', key: 'quantity' },
                ],
                rows: [{ code: '007', quantity: 3 }, {}, { code: 'B' }],
                freezeHeader: true,
            },
        ]);
        const sheet = await spreadsheet.read(content, 'Datos');
        expect(sheet?.headers.slice(1)).toEqual(['Código *', 'Cantidad']);
        expect(sheet?.rows.map((row) => [row.rowNumber, row.cells[1], row.cells[2]])).toEqual([
            [2, '007', 3],
            [4, 'B', undefined],
        ]);
    });

    it('devuelve null si el contenido no es un .xlsx', async () => {
        expect(await spreadsheet.read(Buffer.from('no es excel').toString('base64'), 'Datos')).toBeNull();
    });

    it('cellValue reduce texto enriquecido, hipervínculos y fórmulas', () => {
        expect(cellValue({ richText: [{ text: 'a' }, { text: 'b' }] })).toBe('ab');
        expect(cellValue({ text: 'sitio', hyperlink: 'https://x' })).toBe('sitio');
        expect(cellValue({ formula: '1+1', result: 2 })).toBe(2);
        expect(cellValue(null)).toBeNull();
    });
});
