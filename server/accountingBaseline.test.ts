import { describe, expect, it } from "vitest";
import { SYSTEM_ACCOUNT_BASELINE, SYSTEM_ACCOUNT_CODES } from "./accountingBaseline";

describe("system accounting baseline", () => {
  it("contains the required baseline accounts for V1 posting and cash-settlement differences", () => {
    expect(SYSTEM_ACCOUNT_BASELINE).toHaveLength(12);
    expect(SYSTEM_ACCOUNT_CODES.size).toBe(12);
    expect(SYSTEM_ACCOUNT_CODES).toEqual(expect.objectContaining(new Set(["1102", "1103", "4001", "4002", "5001", "5002"])));
  });
});
