import { z } from "zod";

const optionalTrimmedText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform(value => value || undefined);

export const customerCreateSchema = z.object({
  displayName: z.string().trim().min(2, "اسم العميل يجب أن يحتوي على حرفين على الأقل.").max(200),
  kind: z.enum(["person", "business"]),
  phone: optionalTrimmedText(32),
  email: z
    .string()
    .trim()
    .email("يرجى إدخال بريد إلكتروني صحيح.")
    .max(320)
    .optional()
    .or(z.literal(""))
    .transform(value => value || undefined),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
