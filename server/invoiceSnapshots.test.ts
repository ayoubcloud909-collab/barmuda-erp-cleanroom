import { describe, expect, it } from "vitest";
import { buildInvoiceCostSnapshot } from "./invoiceSnapshots";

describe("invoice cost snapshots", () => {
  it("stores the USD cost and the LYD cost at the approved historical rate", () => {
    expect(buildInvoiceCostSnapshot({ costCurrency: "USD", costPrice: "5.000", exchangeRateLyd: "7.250000" })).toEqual({ exchangeRateLyd: "7.250000", unitCostUsd: "5.000", unitCostLyd: "36.250" });
  });
  it("keeps an already created snapshot independent from a later general-rate value", () => {
    const postedSnapshot = buildInvoiceCostSnapshot({ costCurrency: "USD", costPrice: "5.000", exchangeRateLyd: "7.250000" });
    const laterSnapshot = buildInvoiceCostSnapshot({ costCurrency: "USD", costPrice: "5.000", exchangeRateLyd: "8.000000" });
    expect(postedSnapshot.unitCostLyd).toBe("36.250");
    expect(laterSnapshot.unitCostLyd).toBe("40.000");
  });
});
