import { buildInvoiceCostSnapshot } from "./invoiceSnapshots";
import { evaluateLinePrice, lydToMillis, millisToLyd } from "./posRules";
import { calculateInvoiceTax } from "./taxRules";

export type PostableProduct = { id: string; name: string; sku: string; costCurrency: "USD" | "LYD"; costPrice: string; sellPriceLyd: string; minSellPriceLyd: string };
export type PostableLine = { productId: string; quantity: string; appliedUnitPriceLyd?: string; priceOverrideReason?: string };

export function buildPostableInvoice(input: { products: PostableProduct[]; lines: PostableLine[]; exchangeRateLyd: string; taxEnabled: boolean; taxRatePercent: string; canOverridePrice: boolean }) {
  const productById = new Map(input.products.map(product => [product.id, product]));
  let subtotal = 0;
  let discount = 0;
  let cost = 0;
  const items = input.lines.map(line => {
    const product = productById.get(line.productId);
    if (!product) throw new Error("أحد منتجات الفاتورة غير متاح ضمن الكتالوج النشط.");
    const appliedUnitPriceLyd = line.appliedUnitPriceLyd ?? product.sellPriceLyd;
    const price = evaluateLinePrice({ standardUnitPriceLyd: product.sellPriceLyd, minUnitPriceLyd: product.minSellPriceLyd, appliedUnitPriceLyd, quantity: line.quantity, hasPriceOverride: input.canOverridePrice, overrideReason: line.priceOverrideReason });
    const snapshot = buildInvoiceCostSnapshot({ costCurrency: product.costCurrency, costPrice: product.costPrice, exchangeRateLyd: input.exchangeRateLyd });
    const quantity = lydToMillis(line.quantity);
    const lineCostLyd = Math.round(lydToMillis(snapshot.unitCostLyd) * quantity / 1000);
    subtotal += lydToMillis(price.lineTotalLyd);
    discount += lydToMillis(price.discountLyd);
    cost += lineCostLyd;
    return { product, line, appliedUnitPriceLyd, price, snapshot, lineCostLyd: millisToLyd(lineCostLyd) };
  });
  const tax = calculateInvoiceTax({ taxableBaseLyd: millisToLyd(subtotal), enabled: input.taxEnabled, ratePercent: input.taxRatePercent });
  return { items, totalBeforeDiscountLyd: millisToLyd(subtotal + discount), totalDiscountLyd: millisToLyd(discount), totalBeforeTaxLyd: millisToLyd(subtotal), totalCostLyd: millisToLyd(cost), ...tax };
}
