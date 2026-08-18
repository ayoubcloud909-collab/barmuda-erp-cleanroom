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

export const membershipRolesUpdateSchema = z.object({
  membershipId: z.string().trim().min(8).max(24),
  roleIds: z.array(z.string().trim().min(8).max(24)).max(24),
});

export const permissionOverrideCreateSchema = z.object({
  membershipId: z.string().trim().min(8).max(24),
  permissionCode: z.string().trim().min(3).max(128),
  effect: z.enum(["allow", "deny"]),
  reason: z.string().trim().min(5, "سبب الاستثناء يجب أن يحتوي على خمسة أحرف على الأقل.").max(500),
  expiresAt: z.coerce.date().optional(),
});

export type MembershipRolesUpdateInput = z.infer<typeof membershipRolesUpdateSchema>;
export type PermissionOverrideCreateInput = z.infer<typeof permissionOverrideCreateSchema>;
