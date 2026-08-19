export type RevisionItem = { productId: string; quantity: string; appliedUnitPriceLyd: string };
export type RevisionPayment = { method: string; amountLyd: string; referenceNo?: string | null };

function keyed<T>(items: T[], key: (item: T) => string): Map<string, T> { return new Map(items.map(item => [key(item), item] as [string, T])); }

export function buildInvoiceRevisionDiff(before: { items: RevisionItem[]; payments: RevisionPayment[] }, after: { items: RevisionItem[]; payments: RevisionPayment[] }) {
  const beforeItems = keyed(before.items, item => `${item.productId}:${item.appliedUnitPriceLyd}`);
  const afterItems = keyed(after.items, item => `${item.productId}:${item.appliedUnitPriceLyd}`);
  const beforePayments = keyed(before.payments, payment => `${payment.method}:${payment.referenceNo ?? ""}`);
  const afterPayments = keyed(after.payments, payment => `${payment.method}:${payment.referenceNo ?? ""}`);
  const itemKeys = Array.from(new Set([...Array.from(beforeItems.keys()), ...Array.from(afterItems.keys())]));
  const paymentKeys = Array.from(new Set([...Array.from(beforePayments.keys()), ...Array.from(afterPayments.keys())]));
  const changedItems = itemKeys.flatMap(key => {
    const previous = beforeItems.get(key); const next = afterItems.get(key);
    return JSON.stringify(previous) === JSON.stringify(next) ? [] : [{ before: previous ?? null, after: next ?? null }];
  });
  const changedPayments = paymentKeys.flatMap(key => {
    const previous = beforePayments.get(key); const next = afterPayments.get(key);
    return JSON.stringify(previous) === JSON.stringify(next) ? [] : [{ before: previous ?? null, after: next ?? null }];
  });
  return { changedItems, changedPayments, hasChanges: changedItems.length > 0 || changedPayments.length > 0 };
}
