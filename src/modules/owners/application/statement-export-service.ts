import ExcelJS from 'exceljs'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

export interface ExportStatementData {
  readonly statementNumber: string
  readonly ownerNameEn: string
  readonly ownerNameAr: string
  readonly ownerCode: string
  readonly propertyLabel: string | null
  readonly currencyCode: string
  readonly periodStart: string
  readonly periodEnd: string
  readonly status: string
  readonly openingBalance: string
  readonly accruedTotal: string
  readonly collectedTotal: string
  readonly feesTotal: string
  readonly expensesTotal: string
  readonly retentionsTotal: string
  readonly adjustmentsTotal: string
  readonly payoutsTotal: string
  readonly closingBalance: string
  readonly lines: readonly {
    readonly lineDate: string
    readonly category: string
    readonly basis: string
    readonly description: string
    readonly debitAmount: string
    readonly creditAmount: string
  }[]
}

/**
 * Sanitizes text for standard WinAnsi PDF fonts (Helvetica).
 * NOTE: Arabic contextual shaping requires a custom TTF font + shaper plug-in.
 * Bilingual UTF-8 text is preserved verbatim in Excel (.xlsx) exports.
 */
function pdfSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
}

export async function generateStatementPdfBase64(data: ExportStatementData): Promise<{
  base64: string
  fileName: string
  mimeType: string
}> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  let page = doc.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()
  let y = height - 48

  const ensureSpace = (needed: number) => {
    if (y - needed < 48) {
      page = doc.addPage([595.28, 841.89])
      y = height - 48
    }
  }

  // Header band
  page.drawRectangle({
    x: 36,
    y: y - 44,
    width: width - 72,
    height: 54,
    color: rgb(0.02, 0.36, 0.24),
  })
  page.drawText('OWNER FINANCIAL STATEMENT', {
    x: 50,
    y: y - 16,
    size: 16,
    font: bold,
    color: rgb(1, 1, 1),
  })
  page.drawText(pdfSafe(`${data.statementNumber}  |  Status: ${data.status}  |  Currency: ${data.currencyCode}`), {
    x: 50,
    y: y - 34,
    size: 9,
    font,
    color: rgb(0.85, 0.96, 0.9),
  })
  y -= 72

  // Owner & Period info
  page.drawText(pdfSafe(`Owner: ${data.ownerNameEn} (${data.ownerCode})`), { x: 40, y, size: 11, font: bold, color: rgb(0.08, 0.14, 0.12) })
  y -= 16
  if (data.propertyLabel) {
    page.drawText(pdfSafe(`Property / Unit: ${data.propertyLabel}`), { x: 40, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.28) })
    y -= 14
  }
  page.drawText(pdfSafe(`Statement Period: ${data.periodStart} to ${data.periodEnd}`), { x: 40, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.28) })
  y -= 24

  // Summary box
  const summaryRows: [string, string][] = [
    ['Opening Balance', `${data.openingBalance} ${data.currencyCode}`],
    ['Accrued Income (Pending)', `${data.accruedTotal} ${data.currencyCode}`],
    ['Collected Income (Cash)', `${data.collectedTotal} ${data.currencyCode}`],
    ['Management Fees', `-${data.feesTotal} ${data.currencyCode}`],
    ['Expenses (Maint/Util/Ins/Tax)', `-${data.expensesTotal} ${data.currencyCode}`],
    ['Retentions Held', `${data.retentionsTotal} ${data.currencyCode}`],
    ['Adjustments', `${data.adjustmentsTotal} ${data.currencyCode}`],
    ['Owner Payouts', `-${data.payoutsTotal} ${data.currencyCode}`],
    ['Closing Balance', `${data.closingBalance} ${data.currencyCode}`],
  ]

  page.drawRectangle({
    x: 36,
    y: y - summaryRows.length * 16 - 10,
    width: width - 72,
    height: summaryRows.length * 16 + 16,
    borderColor: rgb(0.8, 0.86, 0.82),
    borderWidth: 1,
    color: rgb(0.97, 0.99, 0.98),
  })
  summaryRows.forEach(([label, val], idx) => {
    const isLast = idx === summaryRows.length - 1
    page.drawText(pdfSafe(label), {
      x: 48,
      y: y - idx * 16 - 8,
      size: isLast ? 10 : 9,
      font: isLast ? bold : font,
      color: rgb(0.08, 0.14, 0.12),
    })
    page.drawText(pdfSafe(val), {
      x: width - 200,
      y: y - idx * 16 - 8,
      size: isLast ? 10 : 9,
      font: isLast ? bold : font,
      color: rgb(0.02, 0.36, 0.24),
    })
  })
  y -= summaryRows.length * 16 + 34

  // Ledger Lines table header
  page.drawText('STATEMENT LEDGER LINES', { x: 40, y, size: 10, font: bold, color: rgb(0.02, 0.36, 0.24) })
  y -= 16
  const cols = [40, 102, 200, 255, 440, 505]
  page.drawRectangle({ x: 36, y: y - 4, width: width - 72, height: 18, color: rgb(0.9, 0.95, 0.92) })
  const headers = ['Date', 'Category', 'Basis', 'Description', 'Debit', 'Credit']
  headers.forEach((h, i) => page.drawText(h, { x: cols[i], y: y + 1, size: 8, font: bold, color: rgb(0.08, 0.14, 0.12) }))
  y -= 18

  for (const line of data.lines) {
    ensureSpace(18)
    page.drawText(pdfSafe(line.lineDate), { x: cols[0], y, size: 7.5, font })
    page.drawText(pdfSafe(line.category.slice(0, 18)), { x: cols[1], y, size: 7.5, font })
    page.drawText(pdfSafe(line.basis), { x: cols[2], y, size: 7.5, font })
    page.drawText(pdfSafe(line.description.slice(0, 34)), { x: cols[3], y, size: 7.5, font })
    page.drawText(pdfSafe(line.debitAmount), { x: cols[4], y, size: 7.5, font })
    page.drawText(pdfSafe(line.creditAmount), { x: cols[5], y, size: 7.5, font })
    y -= 14
  }

  ensureSpace(28)
  y -= 12
  page.drawText('Generated from immutable Owner Financial Ledger. Statements do not independently alter balances.', {
    x: 40,
    y,
    size: 7.5,
    font,
    color: rgb(0.45, 0.5, 0.48),
  })

  const bytes = await doc.save()
  return {
    base64: Buffer.from(bytes).toString('base64'),
    fileName: `${data.statementNumber}.pdf`,
    mimeType: 'application/pdf',
  }
}

export async function generateStatementExcelBase64(data: ExportStatementData): Promise<{
  base64: string
  fileName: string
  mimeType: string
}> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Properties Management Platform'
  wb.created = new Date()

  const summary = wb.addWorksheet('Summary')
  summary.columns = [
    { header: 'Field', key: 'field', width: 32 },
    { header: 'Value', key: 'value', width: 42 },
  ]
  summary.getRow(1).font = { bold: true }
  summary.addRows([
    { field: 'Statement Number', value: data.statementNumber },
    { field: 'Owner (EN)', value: data.ownerNameEn },
    { field: 'Owner (AR)', value: data.ownerNameAr },
    { field: 'Owner Code', value: data.ownerCode },
    { field: 'Property / Unit', value: data.propertyLabel ?? 'All Properties' },
    { field: 'Period', value: `${data.periodStart} -> ${data.periodEnd}` },
    { field: 'Status', value: data.status },
    { field: 'Currency', value: data.currencyCode },
    { field: 'Opening Balance', value: Number(data.openingBalance) },
    { field: 'Accrued Income', value: Number(data.accruedTotal) },
    { field: 'Collected Income', value: Number(data.collectedTotal) },
    { field: 'Management Fees', value: Number(data.feesTotal) },
    { field: 'Expenses', value: Number(data.expensesTotal) },
    { field: 'Retentions', value: Number(data.retentionsTotal) },
    { field: 'Adjustments', value: Number(data.adjustmentsTotal) },
    { field: 'Owner Payouts', value: Number(data.payoutsTotal) },
    { field: 'Closing Balance', value: Number(data.closingBalance) },
  ])

  const linesSheet = wb.addWorksheet('Ledger Lines')
  linesSheet.columns = [
    { header: 'Date', key: 'lineDate', width: 14 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Basis', key: 'basis', width: 14 },
    { header: 'Description', key: 'description', width: 46 },
    { header: 'Debit', key: 'debitAmount', width: 16 },
    { header: 'Credit', key: 'creditAmount', width: 16 },
  ]
  linesSheet.getRow(1).font = { bold: true }
  for (const l of data.lines) {
    linesSheet.addRow({
      lineDate: l.lineDate,
      category: l.category,
      basis: l.basis,
      description: l.description,
      debitAmount: Number(l.debitAmount),
      creditAmount: Number(l.creditAmount),
    })
  }

  const buffer = await wb.xlsx.writeBuffer()
  return {
    base64: Buffer.from(buffer).toString('base64'),
    fileName: `${data.statementNumber}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }
}

export async function generateGenericTableExcelBase64(params: {
  sheetName: string
  fileName: string
  columns: readonly { header: string; key: string; width?: number }[]
  rows: readonly Record<string, string | number | null | undefined>[]
}): Promise<{ base64: string; fileName: string; mimeType: string }> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Properties Management Platform'
  const ws = wb.addWorksheet(params.sheetName.slice(0, 31))
  ws.columns = params.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 22 }))
  ws.getRow(1).font = { bold: true }
  for (const r of params.rows) ws.addRow(r)
  const buf = await wb.xlsx.writeBuffer()
  return {
    base64: Buffer.from(buf).toString('base64'),
    fileName: params.fileName.endsWith('.xlsx') ? params.fileName : `${params.fileName}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }
}
