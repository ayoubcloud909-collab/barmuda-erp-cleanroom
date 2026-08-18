export function formatInvoiceNumber(fiscalYear: number, sequence: number): string {
  if (!Number.isInteger(fiscalYear) || fiscalYear < 2000 || fiscalYear > 9999) throw new Error("السنة المالية غير صالحة.");
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 99999) throw new Error("تسلسل الفاتورة خارج النطاق المسموح.");
  return `INV-${fiscalYear}-${sequence.toString().padStart(5, "0")}`;
}

export function calculateCreditDueDate(invoiceDate: Date, creditTermsDays = 30): Date {
  if (!Number.isInteger(creditTermsDays) || creditTermsDays < 1 || creditTermsDays > 3650) throw new Error("مدة الأجل الائتماني غير صالحة.");
  const result = new Date(invoiceDate);
  result.setUTCDate(result.getUTCDate() + creditTermsDays);
  return result;
}
