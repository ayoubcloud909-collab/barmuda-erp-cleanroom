import { describe, expect, it } from "vitest";
import { companyBrandingUpdateSchema } from "./companyBrandingContracts";

describe("company branding settings contract", () => {
  it("accepts only provided branding values and structured social links", () => {
    expect(companyBrandingUpdateSchema.parse({ headerTitle: "برمودا للخدمات", phonePrimary: "0910000000", socialLinks: { instagram: "@barmuda_ly" }, partnerBrands: ["ببجي", "ليبيانا"], reason: "تحديث الهوية الرسمية" }).partnerBrands).toEqual(["ببجي", "ليبيانا"]);
  });
  it("rejects an invalid logo URL", () => {
    expect(companyBrandingUpdateSchema.safeParse({ logoUrl: "not-a-url", reason: "تحديث الهوية الرسمية" }).success).toBe(false);
  });
});
