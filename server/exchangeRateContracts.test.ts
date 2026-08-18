import { describe, expect, it } from "vitest";
import { exchangeRateCreateSchema } from "./exchangeRateContracts";

describe("exchange rate contracts", () => {
  it("accepts a positive manual USD-to-LYD rate with a timestamp", () => {
    expect(exchangeRateCreateSchema.parse({ buyRateLyd: "7.250000", sellRateLyd: "7.350000", effectiveAt: "2026-08-18T00:00:00.000Z" }).sellRateLyd).toBe("7.350000");
  });
  it("rejects zero or negative rate values", () => {
    expect(exchangeRateCreateSchema.safeParse({ buyRateLyd: "0", sellRateLyd: "7.35", effectiveAt: new Date() }).success).toBe(false);
  });
});
