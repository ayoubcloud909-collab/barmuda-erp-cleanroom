import { z } from "zod";

const accountRowSchema = z.object({
  code: z.string().trim().min(2).max(16),
  nameAr: z.string().trim().min(2).max(240),
  category: z.enum(["current_asset", "current_liability", "equity", "revenue", "cost_of_sales", "expense"]),
  normalBalance: z.enum(["debit", "credit"]),
  isPostable: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const chartAccountImportSchema = z.object({ rows: z.array(accountRowSchema).min(1).max(500) });
export type ChartAccountImportInput = z.infer<typeof chartAccountImportSchema>;
