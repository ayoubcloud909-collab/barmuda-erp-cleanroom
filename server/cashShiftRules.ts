import { lydToMillis } from "./posRules";

export function assertCashPaymentShift(input: { cashAmountLyd: string; shift?: { status: "open" | "closed"; treasuryId: string | null } | null }): void {
  const cashAmount = lydToMillis(input.cashAmountLyd);
  if (cashAmount === 0) return;
  if (!input.shift || input.shift.status !== "open" || !input.shift.treasuryId) throw new Error("يتطلب الدفع النقدي وردية مفتوحة وخزينة كاشير معينة.");
}

export function assertHistoricalCashModification(input: { originalCashAmountLyd: string; nextCashAmountLyd: string; originalShiftStatus?: "open" | "closed" | null; viaApprovedSettlement: boolean }): void {
  const cashChanged = lydToMillis(input.originalCashAmountLyd) !== lydToMillis(input.nextCashAmountLyd);
  if (cashChanged && input.originalShiftStatus === "closed" && !input.viaApprovedSettlement) throw new Error("لا يمكن تعديل دفع نقدي لفاتورة ورديتها الأصلية مغلقة خارج تسوية معتمدة.");
}
