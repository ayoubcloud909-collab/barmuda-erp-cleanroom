import { lydToMillis, millisToLyd } from "./posRules";

export function calculateInvoiceTax(input: { taxableBaseLyd: string; enabled: boolean; ratePercent: string }) {
  if (!input.enabled) return { taxEnabledSnapshot: false, taxRateSnapshot: "0.00", taxAmountLyd: "0.000", totalWithTaxLyd: input.taxableBaseLyd };
  if (!/^\d+(\.\d{1,2})?$/.test(input.ratePercent) || Number(input.ratePercent) < 0 || Number(input.ratePercent) > 100) throw new Error("نسبة الضريبة غير صالحة.");
  const taxableBase = lydToMillis(input.taxableBaseLyd);
  const rateBasisPoints = Math.round(Number(input.ratePercent) * 100);
  const tax = Math.round(taxableBase * rateBasisPoints / 10_000);
  return { taxEnabledSnapshot: true, taxRateSnapshot: Number(input.ratePercent).toFixed(2), taxAmountLyd: millisToLyd(tax), totalWithTaxLyd: millisToLyd(taxableBase + tax) };
}
