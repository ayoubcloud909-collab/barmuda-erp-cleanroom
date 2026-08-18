import { describe, expect, it } from "vitest";
import { SYSTEM_ACCOUNT_BASELINE, SYSTEM_ACCOUNT_CODES } from "./accountingBaseline";

describe("system accounting baseline", () => {
  it("contains exactly the required ten unique accounts for V1 posting", () => {
    expect(SYSTEM_ACCOUNT_BASELINE).toHaveLength(10);
    expect(SYSTEM_ACCOUNT_CODES.size).toBe(10);
    expect(SYSTEM_ACCOUNT_CODES).toEqual(expect.objectContaining(new Set(["1102", "1103", "4001", "5001"])));
  });
});
