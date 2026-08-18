import { z } from "zod";
import { validateProductPricing } from "./posRules";

const moneySchema = z.string().regex(/^\d+(\.\d{1,3})?$/, "القيمة يجب أن تكون موجبة وبثلاث منازل عشرية كحد أقصى.");

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(200),
  code: z.string().trim().min(2).max(64).regex(/^[A-Z0-9_-]+$/, "رمز التصنيف يستخدم أحرفا إنجليزية كبيرة وأرقاما وشرطة فقط."),
});

export const productCreateSchema = z.object({
  categoryId: z.string().trim().min(8).max(24),
  name: z.string().trim().min(2).max(240),
  sku: z.string().trim().min(2).max(96).regex(/^[A-Z0-9_-]+$/, "رمز المنتج يستخدم أحرفا إنجليزية كبيرة وأرقاما وشرطة فقط."),
  costCurrency: z.enum(["USD", "LYD"]),
  costPrice: moneySchema,
  sellPriceLyd: moneySchema,
  minSellPriceLyd: moneySchema,
}).superRefine((value, context) => {
  try { validateProductPricing(value); } catch (error) { context.addIssue({ code: "custom", message: error instanceof Error ? error.message : "تسعير المنتج غير صالح." }); }
});

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
