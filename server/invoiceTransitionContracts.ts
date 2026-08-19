import { z } from "zod";

const invoiceIdSchema = z.string().trim().min(8).max(24);
const reasonSchema = z.string().trim().min(2).max(500);

export const invoiceCancelSchema = z.object({ invoiceId: invoiceIdSchema, reason: reasonSchema.optional() });
export const invoiceReopenSchema = z.object({ invoiceId: invoiceIdSchema, reason: reasonSchema.optional() });

export type InvoiceCancelInput = z.infer<typeof invoiceCancelSchema>;
export type InvoiceReopenInput = z.infer<typeof invoiceReopenSchema>;
