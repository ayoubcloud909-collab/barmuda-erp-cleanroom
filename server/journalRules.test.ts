import { describe, expect, it } from "vitest";
import { reverseJournalLines, validateBalancedJournal } from "./journalRules";

const sale = [
  { accountCode: "1102", debitLyd: "100.000", creditLyd: "0.000" },
  { accountCode: "4001", debitLyd: "0.000", creditLyd: "100.000" },
  { accountCode: "5001", debitLyd: "70.000", creditLyd: "0.000" },
  { accountCode: "1103", debitLyd: "0.000", creditLyd: "70.000" },
];

describe("journal rules", () => {
  it("accepts a balanced sale and generates its full reversal", () => {
    expect(() => validateBalancedJournal(sale)).not.toThrow();
    expect(reverseJournalLines(sale)[0]).toEqual({ accountCode: "1102", debitLyd: "0.000", creditLyd: "100.000" });
  });
  it("rejects unbalanced or two-sided journal lines", () => {
    expect(() => validateBalancedJournal([{ accountCode: "1102", debitLyd: "100.000", creditLyd: "0.000" }, { accountCode: "4001", debitLyd: "0.000", creditLyd: "90.000" }])).toThrow("غير متزن");
    expect(() => validateBalancedJournal([{ accountCode: "1102", debitLyd: "1.000", creditLyd: "1.000" }, { accountCode: "4001", debitLyd: "0.000", creditLyd: "0.000" }])).toThrow("طرفا واحدا");
  });
});
