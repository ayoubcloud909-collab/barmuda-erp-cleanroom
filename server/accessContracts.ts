import { z } from "zod";

export const roleCreateSchema = z.object({
  displayName: z.string().trim().min(2, "اسم الدور يجب أن يحتوي على حرفين على الأقل.").max(160),
  description: z.string().trim().max(500).optional().transform(value => value || undefined),
  permissionCodes: z.array(z.string().trim().min(1)).max(64).default([]),
});

export const rolePermissionsUpdateSchema = z.object({
  roleId: z.string().trim().min(8).max(24),
  permissionCodes: z.array(z.string().trim().min(1)).max(64),
});

export type RoleCreateInput = z.infer<typeof roleCreateSchema>;
export type RolePermissionsUpdateInput = z.infer<typeof rolePermissionsUpdateSchema>;
