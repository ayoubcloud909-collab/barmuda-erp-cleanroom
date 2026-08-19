export const TAX_PAYABLE_ACCOUNT = { code: "2301", nameAr: "ضريبة المبيعات المستحقة", category: "current_liability" as const, normalBalance: "credit" as const };

export function shouldProvisionTaxPayableAccount(enableTax: boolean, existingAccountCode?: string | null): boolean {
  return enableTax && existingAccountCode !== TAX_PAYABLE_ACCOUNT.code;
}

export function normalizeTaxAuditMetadata(value: unknown) {
  const metadata = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const snapshot = (candidate: unknown) => {
    if (!candidate || typeof candidate !== "object") return null;
    const raw = candidate as Record<string, unknown>;
    return { enableTax: Boolean(raw.enableTax), defaultTaxRate: typeof raw.defaultTaxRate === "string" ? raw.defaultTaxRate : "0.00", taxNumber: typeof raw.taxNumber === "string" ? raw.taxNumber : null };
  };
  return { before: snapshot(metadata.before), after: snapshot(metadata.after), reason: typeof metadata.reason === "string" ? metadata.reason : "" };
}
