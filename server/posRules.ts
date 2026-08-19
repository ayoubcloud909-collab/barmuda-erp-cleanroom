export type PaymentMethod = "cash" | "bank_transfer" | "client_wallet" | "credit_debt";

export type InvoicePaymentInput = {
  method: PaymentMethod;
  amountLyd: string;
  referenceNo?: string;
  creditDueAt?: Date;
};

const LYD_MILLIS = 1000;

export function lydToMillis(value: string): number {
  if (!/^\d+(\.\d{1,3})?$/.test(value)) throw new Error("قيمة الدينار يجب أن تكون موجبة وبثلاث منازل عشرية كحد أقصى.");
  const [whole, fraction = ""] = value.split(".");
  const parsed = Number(whole) * LYD_MILLIS + Number(fraction.padEnd(3, "0"));
  if (!Number.isSafeInteger(parsed)) throw new Error("قيمة الدينار خارج النطاق الحسابي الآمن.");
  return parsed;
}

export function millisToLyd(value: number): string {
  if (!Number.isSafeInteger(value)) throw new Error("قيمة الدينار خارج النطاق الحسابي الآمن.");
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  const whole = Math.floor(absolute / LYD_MILLIS);
  const fraction = (absolute % LYD_MILLIS).toString().padStart(3, "0");
  return `${sign}${whole}.${fraction}`;
}

export function validateProductPricing(input: { costPrice: string; sellPriceLyd: string; minSellPriceLyd: string }): void {
  const cost = lydToMillis(input.costPrice);
  const sell = lydToMillis(input.sellPriceLyd);
  const minimum = lydToMillis(input.minSellPriceLyd);
  if (cost < 0 || sell <= 0 || minimum <= 0) throw new Error("يجب أن تكون أسعار المنتج موجبة.");
  if (minimum > sell) throw new Error("لا يمكن أن يتجاوز الحد الأدنى لسعر البيع السعر القياسي.");
}

export function evaluateLinePrice(input: { standardUnitPriceLyd: string; minUnitPriceLyd: string; appliedUnitPriceLyd: string; quantity: string; hasPriceOverride: boolean; overrideReason?: string }) {
  const standard = lydToMillis(input.standardUnitPriceLyd);
  const minimum = lydToMillis(input.minUnitPriceLyd);
  const applied = lydToMillis(input.appliedUnitPriceLyd);
  const quantity = lydToMillis(input.quantity);
  if (quantity <= 0) throw new Error("كمية البند يجب أن تكون أكبر من صفر.");
  if (applied < minimum && (!input.hasPriceOverride || !input.overrideReason?.trim())) throw new Error("السعر أقل من الحد الأدنى ويتطلب صلاحية تجاوز وسببا موثقا.");
  if (applied > standard) throw new Error("لا يمكن أن يتجاوز السعر المطبق السعر القياسي في V1.");
  return {
    discountLyd: millisToLyd(Math.round((standard - applied) * quantity / LYD_MILLIS)),
    lineTotalLyd: millisToLyd(Math.round(applied * quantity / LYD_MILLIS)),
  };
}

export function validateSplitPayment(totalLyd: string, payments: InvoicePaymentInput[], options: { hasRegisteredCustomer: boolean; creditAvailableLyd: string; hasCreditOverride?: boolean; creditOverrideReason?: string }): void {
  const total = lydToMillis(totalLyd);
  if (total <= 0 || payments.length === 0) throw new Error("الفاتورة تحتاج إجماليا موجبا وخط دفع واحدا على الأقل.");
  const sum = payments.reduce((current, payment) => current + lydToMillis(payment.amountLyd), 0);
  if (sum !== total) throw new Error("مجموع خطوط الدفع يجب أن يطابق إجمالي الفاتورة بالدقة الرياضية.");
  for (const payment of payments) {
    if (lydToMillis(payment.amountLyd) <= 0) throw new Error("كل خط دفع يجب أن يكون موجبا.");
    if (payment.method === "bank_transfer" && !payment.referenceNo?.trim()) throw new Error("التحويل المصرفي يحتاج رقما مرجعيا.");
    if (payment.method === "credit_debt") {
      if (!options.hasRegisteredCustomer) throw new Error("البيع الآجل متاح للعملاء المسجلين فقط.");
      if (!payment.creditDueAt || payment.creditDueAt <= new Date()) throw new Error("البيع الآجل يحتاج تاريخ استحقاق مستقبليا.");
      if (lydToMillis(payment.amountLyd) > lydToMillis(options.creditAvailableLyd)) {
        if (!options.hasCreditOverride || !options.creditOverrideReason?.trim()) throw new Error("دفعة الدين تتجاوز سقف الائتمان المتاح.");
      }
    }
  }
}
