import { describe, expect, it } from "vitest";
import { calculateInvoiceTax } from "./taxRules";

describe("optional tax rules", () => {
  it("keeps V1 tax fields at zero while the feature is disabled", () => {
    expect(calculateInvoiceTax({ taxableBaseLyd: "100.000", enabled: false, ratePercent: "15.00" })).toEqual({ taxEnabledSnapshot: false, taxRateSnapshot: "0.00", taxAmountLyd: "0.000", totalWithTaxLyd: "100.000" });
  });
  it("separates tax from the taxable base when the feature is enabled", () => {
    expect(calculateInvoiceTax({ taxableBaseLyd: "100.000", enabled: true, ratePercent: "5.00" })).toEqual({ taxEnabledSnapshot: true, taxRateSnapshot: "5.00", taxAmountLyd: "5.000", totalWithTaxLyd: "105.000" });
  });
});
