import { z } from "zod";

const moneySchema = z.string().regex(/^\d+(\.\d{1,3})?$/, "القيمة يجب أن تكون موجبة وبثلاث منازل عشرية كحد أقصى.");
const positiveAmountSchema = moneySchema.refine(value => Number(value) > 0, "القيمة يجب أن تكون أكبر من صفر.");

export const posInvoicePostSchema = z.object({
  customerId: z.string().trim().min(8).max(24).optional(),
  creditTermsDays: z.number().int().min(1).max(3650).optional(),
  creditTermsReason: z.string().trim().min(2).max(500).optional(),
  items: z.array(z.object({
    productId: z.string().trim().min(8).max(24),
    quantity: positiveAmountSchema,
    appliedUnitPriceLyd: positiveAmountSchema.optional(),
    priceOverrideReason: z.string().trim().min(2).max(500).optional(),
  })).min(1, "الفاتورة تحتاج بنداً واحداً على الأقل."),
  payments: z.array(z.object({
    method: z.enum(["cash", "bank_transfer", "client_wallet", "credit_debt"]),
    amountLyd: positiveAmountSchema,
    referenceNo: z.string().trim().min(2).max(160).optional(),
  })).min(1, "الفاتورة تحتاج خط دفع واحداً على الأقل."),
});

export type PosInvoicePostInput = z.infer<typeof posInvoicePostSchema>;

export const posInvoiceRepostSchema = posInvoicePostSchema.extend({
  invoiceId: z.string().trim().min(8).max(24),
  approvedCashSettlement: z.boolean().default(false),
});

export type PosInvoiceRepostInput = z.infer<typeof posInvoiceRepostSchema>;
