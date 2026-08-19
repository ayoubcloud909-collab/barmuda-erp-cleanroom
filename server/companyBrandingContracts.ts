import { z } from "zod";

export const companyBrandingUpdateSchema = z.object({
  logoUrl: z.string().url("رابط الشعار غير صالح.").optional().or(z.literal("")),
  headerTitle: z.string().trim().max(150).optional(),
  phonePrimary: z.string().trim().max(30).optional(),
  phoneSecondary: z.string().trim().max(30).optional(),
  addressLine: z.string().trim().max(255).optional(),
  returnPolicy: z.string().trim().max(1000).optional(),
  footerNote: z.string().trim().max(500).optional(),
  socialLinks: z.record(z.string(), z.string().trim().max(255)).default({}),
  partnerBrands: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  reason: z.string().trim().min(5, "سبب التعديل مطلوب.").max(500),
});

export type CompanyBrandingUpdateInput = z.infer<typeof companyBrandingUpdateSchema>;
