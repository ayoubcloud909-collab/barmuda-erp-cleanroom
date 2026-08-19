export type InvoiceStatus = "draft" | "pending_payment" | "posted" | "modifying" | "cancelled";

export function assertInvoiceTransition(from: InvoiceStatus, to: InvoiceStatus): void {
  const allowed: Record<InvoiceStatus, InvoiceStatus[]> = {
    draft: ["pending_payment", "cancelled"],
    pending_payment: ["draft", "posted", "cancelled"],
    posted: ["modifying", "cancelled"],
    modifying: ["posted", "cancelled"],
    cancelled: [],
  };
  if (!allowed[from].includes(to)) throw new Error(`انتقال الفاتورة من ${from} إلى ${to} غير مسموح.`);
}

export function canReopenInvoice(input: { isCreator: boolean; shiftIsOpen: boolean; hasEditOthers: boolean; hasReopenPermission: boolean; reason?: string }): boolean {
  if (input.shiftIsOpen && input.isCreator) return true;
  if (input.shiftIsOpen && input.hasEditOthers) return true;
  return input.hasReopenPermission && Boolean(input.reason?.trim());
}
