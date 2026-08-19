import { lydToMillis } from "./posRules";

export function assertCashPaymentShift(input: { cashAmountLyd: string; shift?: { status: "open" | "closed"; treasuryId: string | null } | null }): void {
  const cashAmount = lydToMillis(input.cashAmountLyd);
  if (cashAmount === 0) return;
  if (!input.shift || input.shift.status !== "open" || !input.shift.treasuryId) throw new Error("يتطلب الدفع النقدي وردية مفتوحة وخزينة كاشير معينة.");
}
