import { describe, expect, it } from "vitest";
import { categoryCreateSchema, productCreateSchema } from "./catalogContracts";

describe("catalog contracts", () => {
  it("accepts a company catalog category and a valid product price floor", () => {
    expect(categoryCreateSchema.parse({ name: "خدمات رقمية", code: "DIGITAL" }).code).toBe("DIGITAL");
    expect(productCreateSchema.parse({ categoryId: "category-default-1", name: "بطاقة رقمية", sku: "CARD-10", costCurrency: "USD", costPrice: "5.000", sellPriceLyd: "35.000", minSellPriceLyd: "30.000" }).sku).toBe("CARD-10");
  });

  it("rejects a product with a price floor higher than the standard price", () => {
    expect(productCreateSchema.safeParse({ categoryId: "category-default-1", name: "بطاقة رقمية", sku: "CARD-10", costCurrency: "USD", costPrice: "5.000", sellPriceLyd: "30.000", minSellPriceLyd: "35.000" }).success).toBe(false);
  });
});
