import { z } from "zod";

const rateSchema = z.string().regex(/^\d+(\.\d{1,6})?$/, "سعر الصرف يجب أن يكون موجبا وبست منازل عشرية كحد أقصى.").refine(value => Number(value) > 0, "سعر الصرف يجب أن يكون أكبر من صفر.");

export const exchangeRateCreateSchema = z.object({
  buyRateLyd: rateSchema,
  sellRateLyd: rateSchema,
  effectiveAt: z.coerce.date(),
  note: z.string().trim().max(500).optional().transform(value => value || undefined),
});

export type ExchangeRateCreateInput = z.infer<typeof exchangeRateCreateSchema>;
