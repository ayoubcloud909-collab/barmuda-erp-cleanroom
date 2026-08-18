import { describe, expect, it } from "vitest";
import { erpModules, findErpModule } from "./erp-navigation";

describe("ERP navigation", () => {
  it("keeps the dashboard as the first route and makes all routes unique", () => {
    expect(erpModules[0]?.path).toBe("/");
    expect(new Set(erpModules.map(module => module.path)).size).toBe(erpModules.length);
  });

  it("returns the financial module metadata for a registered path", () => {
    expect(findErpModule("/finance")).toMatchObject({
      label: "العملات والمحاسبة",
      stage: "next",
    });
  });
});
