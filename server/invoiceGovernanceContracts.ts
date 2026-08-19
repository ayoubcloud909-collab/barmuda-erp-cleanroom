import { z } from "zod";

export const invoiceGovernanceUpdateSchema = z.object({
  enableStrictShiftLock: z.boolean(),
  requireCancelReason: z.boolean(),
  reason: z.string().trim().min(2).max(500),
});

export type InvoiceGovernanceUpdateInput = z.infer<typeof invoiceGovernanceUpdateSchema>;
