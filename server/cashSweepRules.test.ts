import { describe, expect, it } from "vitest";
import { calculateCashSweep } from "./cashSweepRules";

describe("cash sweep rules", () => {
  it("supports full, retained-float, and custom cash transfers", () => {
    expect(calculateCashSweep({ countedCashLyd: "100.000", policy: "all", varianceLyd: "0.000" })).toEqual({ sweepAmountLyd: "100.000", retainedFloatLyd: "0.000" });
    expect(calculateCashSweep({ countedCashLyd: "100.000", policy: "keep_float", retainedFloatLyd: "20.000", varianceLyd: "0.000" })).toEqual({ sweepAmountLyd: "80.000", retainedFloatLyd: "20.000" });
    expect(calculateCashSweep({ countedCashLyd: "100.000", policy: "custom", customSweepLyd: "55.000", varianceLyd: "0.000" })).toEqual({ sweepAmountLyd: "55.000", retainedFloatLyd: "45.000" });
  });
  it("requires a classified explanation for any variance", () => {
    expect(() => calculateCashSweep({ countedCashLyd: "100.000", policy: "all", varianceLyd: "-1.000" })).toThrow("يتطلب تصنيفا");
  });
});
