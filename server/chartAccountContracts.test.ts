import { describe, expect, it } from "vitest";
import { chartAccountImportSchema } from "./chartAccountContracts";

describe("chart account import contract", () => {
  it("accepts structured CSV-equivalent account rows", () => {
    expect(chartAccountImportSchema.safeParse({ rows: [{ code: "6101", nameAr: "مصروف تشغيلي", category: "expense", normalBalance: "debit" }] }).success).toBe(true);
  });
  it("rejects incomplete account rows", () => {
    expect(chartAccountImportSchema.safeParse({ rows: [{ code: "6101", nameAr: "", category: "expense", normalBalance: "debit" }] }).success).toBe(false);
  });
});
