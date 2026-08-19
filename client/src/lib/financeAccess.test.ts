import { describe, expect, it } from "vitest";
import { canRenderFinancialTool } from "./financeAccess";

describe("financial access rendering", () => {
  it("keeps a tool pending during access resolution instead of rendering a false denial", () => {
    expect(canRenderFinancialTool({ isLoading: true, permissions: undefined, permission: "fx.rates.override" })).toBe(true);
  });
  it("renders a tool only when the resolved permission set contains its required code", () => {
    expect(canRenderFinancialTool({ isLoading: false, permissions: ["fx.rates.override"], permission: "fx.rates.override" })).toBe(true);
    expect(canRenderFinancialTool({ isLoading: false, permissions: [], permission: "fx.rates.override" })).toBe(false);
  });
});
