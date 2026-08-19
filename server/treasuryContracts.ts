import { z } from "zod";

const moneySchema = z.string().regex(/^\d+(\.\d{1,3})?$/, "القيمة يجب أن تكون غير سالبة وبثلاث منازل عشرية كحد أقصى.");
const noteSchema = z.string().trim().min(2).max(1000);

export const treasuryCreateSchema = z.object({
  code: z.string().trim().min(2).max(64).regex(/^[A-Z0-9_-]+$/, "رمز الخزينة يستخدم أحرفا إنجليزية كبيرة وأرقاما وشرطة فقط."),
  displayName: z.string().trim().min(2).max(160),
  kind: z.enum(["cash_drawer", "main_vault"]),
});

export const shiftOpenSchema = z.object({
  treasuryId: z.string().trim().min(8).max(24),
  openingCashLyd: moneySchema,
});

export const cashMoveCreateSchema = z.object({
  shiftId: z.string().trim().min(8).max(24),
  type: z.enum(["cash_in", "cash_out"]),
  amountLyd: moneySchema.refine(value => value !== "0" && value !== "0.0" && value !== "0.00" && value !== "0.000", "مبلغ الحركة يجب أن يكون أكبر من صفر."),
  reasonCategory: z.enum(["change_float", "manual_collection", "petty_cash", "expense", "owner_draw", "other"]),
  notes: noteSchema,
  referenceNo: z.string().trim().min(2).max(160).optional(),
});

export const shiftCloseSchema = z.object({
  shiftId: z.string().trim().min(8).max(24),
  countedCashLyd: moneySchema,
  sweepPolicy: z.enum(["all", "keep_float", "custom"]),
  retainedFloatLyd: moneySchema.optional(),
  customSweepLyd: moneySchema.optional(),
  varianceReasonCategory: z.enum(["unrecorded_petty_cash", "change_error", "cashier_shortage", "unrecorded_deposit", "cash_collection_error", "unidentified_cash", "other"]).optional(),
  varianceNotes: noteSchema.optional(),
}).superRefine((value, context) => {
  if (value.sweepPolicy === "keep_float" && value.retainedFloatLyd === undefined) context.addIssue({ code: "custom", message: "إبقاء العهدة يتطلب إدخال مبلغ العهدة." });
  if (value.sweepPolicy === "custom" && value.customSweepLyd === undefined) context.addIssue({ code: "custom", message: "الترحيل المخصص يتطلب إدخال مبلغ الترحيل." });
});

export type TreasuryCreateInput = z.infer<typeof treasuryCreateSchema>;
export type ShiftOpenInput = z.infer<typeof shiftOpenSchema>;
export type CashMoveCreateInput = z.infer<typeof cashMoveCreateSchema>;
export type ShiftCloseInput = z.infer<typeof shiftCloseSchema>;
