import { lydToMillis, millisToLyd } from "./posRules";

export function buildInvoiceCostSnapshot(input: { costCurrency: "USD" | "LYD"; costPrice: string; exchangeRateLyd: string }) {
  const rateParts = input.exchangeRateLyd.split(".");
  if (!/^\d+(\.\d{1,6})?$/.test(input.exchangeRateLyd) || Number(input.exchangeRateLyd) <= 0) throw new Error("سعر صرف الاعتماد غير صالح.");
  const rateMicros = Number(rateParts[0]) * 1_000_000 + Number((rateParts[1] ?? "").padEnd(6, "0"));
  const sourceMillis = lydToMillis(input.costPrice);
  const unitCostLydMillis = input.costCurrency === "LYD" ? sourceMillis : Math.round(sourceMillis * rateMicros / 1_000_000);
  return Object.freeze({
    exchangeRateLyd: input.exchangeRateLyd,
    unitCostUsd: input.costCurrency === "USD" ? input.costPrice : null,
    unitCostLyd: millisToLyd(unitCostLydMillis),
  });
}
