import { lydToMillis, millisToLyd } from "./posRules";

export function assertCanOpenShift(hasOpenShift: boolean, openingCashLyd: string): void {
  if (hasOpenShift) throw new Error("لا يمكن فتح وردية جديدة قبل إقفال الوردية المفتوحة الحالية.");
  if (lydToMillis(openingCashLyd) < 0) throw new Error("الرصيد الافتتاحي لا يمكن أن يكون سالبا.");
}

export function reconcileShiftCash(input: { openingCashLyd: string; cashSalesLyd: string; cashRefundsLyd: string; cashInLyd?: string; cashOutLyd?: string; countedCashLyd: string }) {
  const expected = lydToMillis(input.openingCashLyd) + lydToMillis(input.cashSalesLyd) + lydToMillis(input.cashInLyd ?? "0.000") - lydToMillis(input.cashRefundsLyd) - lydToMillis(input.cashOutLyd ?? "0.000");
  const counted = lydToMillis(input.countedCashLyd);
  return { expectedCashLyd: millisToLyd(expected), countedCashLyd: millisToLyd(counted), varianceLyd: millisToLyd(counted - expected) };
}
