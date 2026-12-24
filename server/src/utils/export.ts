import ExcelJS from 'exceljs';

export interface SheetSpec {
  name: string;
  rows: Array<Record<string, unknown>>;
  columns?: string[];
}

function normalizeValue(value: unknown): ExcelJS.CellValue {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value;
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') return value;
  return String(value);
}

export function buildWorkbook(sheets: SheetSpec[]): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'LifeOS';
  workbook.created = new Date();

  for (const spec of sheets) {
    const sheet = workbook.addWorksheet(spec.name.slice(0, 31));
    const columns = spec.columns ?? Array.from(
      new Set(spec.rows.flatMap((row) => Object.keys(row))),
    );
    if (columns.length === 0) columns.push('Empty');

    sheet.columns = columns.map((key) => ({ header: key, key, width: Math.max(14, key.length + 4) }));
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF075B43' },
    };
    sheet.getRow(1).alignment = { vertical: 'middle' };

    for (const row of spec.rows) {
      const values: Record<string, ExcelJS.CellValue> = {};
      for (const key of columns) {
        values[key] = normalizeValue(row[key]);
      }
      sheet.addRow(values);
    }
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }

  return workbook;
}

export async function workbookToBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}

export function serializeJsonExport(payload: unknown): string {
  return JSON.stringify(
    {
      app: 'LifeOS',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: payload,
    },
    null,
    2,
  );
}
