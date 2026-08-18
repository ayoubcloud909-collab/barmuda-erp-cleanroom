import { describe, expect, it } from "vitest";
import { calculateCreditDueDate, formatInvoiceNumber } from "./invoiceNumbering";

describe("invoice numbering and credit terms", () => {
  it("formats yearly sequence values without changing the future branch-ready schema", () => {
    expect(formatInvoiceNumber(2026, 1)).toBe("INV-2026-00001");
    expect(formatInvoiceNumber(2027, 1)).toBe("INV-2027-00001");
  });
  it("calculates the default 30-day credit due date in UTC", () => {
    expect(calculateCreditDueDate(new Date("2026-08-18T00:00:00.000Z")).toISOString()).toBe("2026-09-17T00:00:00.000Z");
  });
});
