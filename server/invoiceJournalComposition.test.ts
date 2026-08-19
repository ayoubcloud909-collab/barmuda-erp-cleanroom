import { describe, expect, it } from "vitest";
import { buildInvoiceJournalLines } from "./invoiceJournalComposition";

describe("invoice journal composition", () => {
  it("separates net revenue and tax payable while retaining balanced payment and COGS entries", () => {
    const entries = buildInvoiceJournalLines({ payments: [{ method: "cash", amountLyd: "94.500" }], totalBeforeTaxLyd: "90.000", taxAmountLyd: "4.500", totalCostLyd: "70.000" });
    expect(entries.revenue).toEqual([{ accountCode: "1102", debitLyd: "94.500", creditLyd: "0.000" }, { accountCode: "4001", debitLyd: "0.000", creditLyd: "90.000" }, { accountCode: "2301", debitLyd: "0.000", creditLyd: "4.500" }]);
    expect(entries.cogs).toEqual([{ accountCode: "5001", debitLyd: "70.000", creditLyd: "0.000" }, { accountCode: "1103", debitLyd: "0.000", creditLyd: "70.000" }]);
  });
  it("omits account 2301 when tax is closed", () => {
    const entries = buildInvoiceJournalLines({ payments: [{ method: "bank_transfer", amountLyd: "90.000" }], totalBeforeTaxLyd: "90.000", taxAmountLyd: "0.000", totalCostLyd: "70.000" });
    expect(entries.revenue.map(line => line.accountCode)).not.toContain("2301");
  });
});
