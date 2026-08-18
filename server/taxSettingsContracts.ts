import { z } from "zod";

export const taxSettingsUpdateSchema = z.object({
  enableTax: z.boolean(),
  defaultTaxRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "نسبة الضريبة غير صالحة.").refine(value => Number(value) >= 0 && Number(value) <= 100, "نسبة الضريبة يجب أن تكون بين 0 و100."),
  taxNumber: z.string().trim().max(50).optional().transform(value => value || undefined),
  reason: z.string().trim().min(5, "سبب التعديل مطلوب.").max(500),
});

export type TaxSettingsUpdateInput = z.infer<typeof taxSettingsUpdateSchema>;
