import { lydToMillis, millisToLyd } from "./posRules";

export type SweepPolicy = "all" | "keep_float" | "custom";

function signedLydToMillis(value: string): number {
  const negative = value.startsWith("-");
  const absolute = negative ? value.slice(1) : value;
  return (negative ? -1 : 1) * lydToMillis(absolute);
}

export function calculateCashSweep(input: { countedCashLyd: string; policy: SweepPolicy; retainedFloatLyd?: string; customSweepLyd?: string; varianceLyd: string; varianceReason?: string; varianceNotes?: string }) {
  const counted = lydToMillis(input.countedCashLyd);
  const variance = signedLydToMillis(input.varianceLyd);
  if (variance !== 0 && (!input.varianceReason?.trim() || !input.varianceNotes?.trim())) throw new Error("الفارق النقدي يتطلب تصنيفا وملاحظة توضيحية.");
  let sweep = counted;
  if (input.policy === "keep_float") sweep = counted - lydToMillis(input.retainedFloatLyd ?? "0.000");
  if (input.policy === "custom") sweep = lydToMillis(input.customSweepLyd ?? "0.000");
  if (sweep < 0 || sweep > counted) throw new Error("مبلغ الترحيل يجب أن يكون بين صفر والنقد المعدود.");
  return { sweepAmountLyd: millisToLyd(sweep), retainedFloatLyd: millisToLyd(counted - sweep) };
}
