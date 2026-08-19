import { TRPCError } from "@trpc/server";
import { and, countDistinct, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import {
  auditEvents,
  branches,
  chartAccounts,
  companies,
  companyMemberships,
  companySettings,
  membershipRoles,
  permissions,
  rolePermissions,
  roles,
  userPermissionOverrides,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import type { MembershipRolesUpdateInput, PermissionOverrideCreateInput, RoleCreateInput, RolePermissionsUpdateInput } from "./accessContracts";
import { SYSTEM_ACCOUNT_BASELINE } from "./accountingBaseline";

export const PERMISSION_CATALOG = [
  { code: "customers.view", module: "customers", displayName: "استعراض العملاء", sensitivity: "standard" },
  { code: "customers.manage", module: "customers", displayName: "إدارة العملاء", sensitivity: "elevated" },
  { code: "customers.credit.override", module: "customers", displayName: "تجاوز سقف ائتمان العميل", sensitivity: "critical" },
  { code: "catalog.products.view", module: "catalog", displayName: "استعراض كتالوج الخدمات", sensitivity: "standard" },
  { code: "catalog.products.manage", module: "catalog", displayName: "إدارة منتجات وخدمات الكتالوج", sensitivity: "elevated" },
  { code: "pos.invoice.create", module: "pos", displayName: "إنشاء فاتورة بيع", sensitivity: "elevated" },
  { code: "pos.discount.apply", module: "pos", displayName: "تطبيق خصم", sensitivity: "elevated" },
  { code: "pos.price.override", module: "pos", displayName: "تجاوز الحد الأدنى لسعر البيع", sensitivity: "critical" },
  { code: "pos.invoice.edit_others", module: "pos", displayName: "تعديل فاتورة مستخدم آخر خلال الوردية", sensitivity: "critical" },
  { code: "pos.invoice.reopen", module: "pos", displayName: "إعادة فتح فاتورة بعد إقفال الوردية", sensitivity: "critical" },
  { code: "pos.credit.set_terms", module: "pos", displayName: "تعديل أجل البيع الائتماني", sensitivity: "elevated" },
  { code: "pos.refund.process", module: "pos", displayName: "معالجة استرداد", sensitivity: "critical" },
  { code: "pos.invoice.post", module: "pos", displayName: "اعتماد فاتورة متوازنة", sensitivity: "critical" },
  { code: "invoices.post", module: "invoices", displayName: "ترحيل فاتورة", sensitivity: "critical" },
  { code: "invoices.void", module: "invoices", displayName: "إلغاء فاتورة", sensitivity: "critical" },
  { code: "treasury.vouchers.create", module: "treasury", displayName: "إنشاء سند خزينة", sensitivity: "elevated" },
  { code: "treasury.view", module: "treasury", displayName: "استعراض الخزائن والورديات", sensitivity: "standard" },
  { code: "treasury.manage", module: "treasury", displayName: "إدارة الخزائن", sensitivity: "elevated" },
  { code: "treasury.cash.move", module: "treasury", displayName: "تسجيل إيداع أو سحب نقدي بالوردية", sensitivity: "elevated" },
  { code: "treasury.shift.open", module: "treasury", displayName: "فتح وردية نقدية", sensitivity: "elevated" },
  { code: "treasury.shift.close", module: "treasury", displayName: "إقفال وردية وتسوية عهدة", sensitivity: "critical" },
  { code: "treasury.transfer", module: "treasury", displayName: "تحويل بين الخزائن", sensitivity: "critical" },
  { code: "treasury.adjust", module: "treasury", displayName: "تسوية خزينة", sensitivity: "critical" },
  { code: "fx.rates.override", module: "fx", displayName: "تجاوز سعر صرف", sensitivity: "critical" },
  { code: "accounting.tax.manage", module: "accounting", displayName: "إدارة إعدادات الضريبة", sensitivity: "critical" },
  { code: "accounting.chart.view", module: "accounting", displayName: "استعراض دليل الحسابات", sensitivity: "standard" },
  { code: "accounting.chart.manage", module: "accounting", displayName: "استيراد وتحديث دليل الحسابات", sensitivity: "critical" },
  { code: "settings.branding.manage", module: "settings", displayName: "إدارة هوية المؤسسة والإيصالات", sensitivity: "elevated" },
  { code: "settings.invoice_governance.manage", module: "settings", displayName: "إدارة حوكمة الإلغاء وإقفال الوردية", sensitivity: "critical" },
  { code: "reports.daily.view", module: "reports", displayName: "استعراض التقرير اليومي", sensitivity: "standard" },
  { code: "access.roles.manage", module: "access", displayName: "إدارة الأدوار", sensitivity: "critical" },
  { code: "access.overrides.manage", module: "access", displayName: "إدارة الاستثناءات", sensitivity: "critical" },
  { code: "audit.view", module: "audit", displayName: "استعراض سجل التدقيق", sensitivity: "elevated" },
] as const;

export type PermissionCode = (typeof PERMISSION_CATALOG)[number]["code"];

type ScopedPermission = { code: string; branchId: string | null };
type PermissionOverride = { code: string; effect: "allow" | "deny"; branchId: string | null };

export type AuthorizationContext = {
  membershipId: string;
  companyId: string;
  branchId: string;
  permissionRevision: number;
  permissions: string[];
};

function matchesBranchScope(branchId: string | null, requestedBranchId: string): boolean {
  return branchId === null || branchId === requestedBranchId;
}

/** A direct deny wins over any assigned role or allow override. */
export function evaluatePermission(
  assignments: ScopedPermission[],
  overrides: PermissionOverride[],
  permission: string,
  branchId: string,
): boolean {
  const relevantOverrides = overrides.filter(item => item.code === permission && matchesBranchScope(item.branchId, branchId));
  if (relevantOverrides.some(item => item.effect === "deny")) return false;
  if (relevantOverrides.some(item => item.effect === "allow")) return true;
  return assignments.some(item => item.code === permission && matchesBranchScope(item.branchId, branchId));
}

export function hasRemainingAdministrativePath(survivingManagerMemberships: number): boolean {
  return survivingManagerMemberships > 0;
}

async function requireDatabase() {
  const database = await getDb();
  if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "قاعدة البيانات غير متاحة حاليا." });
  return database;
}

async function ensurePermissionCatalog(): Promise<void> {
  const database = await requireDatabase();
  for (const permission of PERMISSION_CATALOG) {
    const [existing] = await database.select({ id: permissions.id }).from(permissions).where(eq(permissions.code, permission.code)).limit(1);
    if (!existing) await database.insert(permissions).values({ id: nanoid(18), code: permission.code, module: permission.module, displayName: permission.displayName, sensitivity: permission.sensitivity });
  }
}

/**
 * Creates the one V1 company and branch only for the platform owner, then assigns a normal database role.
 * Future business decisions never inspect that role name; they inspect the mapped permissions.
 */
async function ensureBootstrapAuthorization(userId: number): Promise<void> {
  const database = await requireDatabase();
  await ensurePermissionCatalog();
  const [existingMembership] = await database
    .select({ id: companyMemberships.id, companyId: companyMemberships.companyId, defaultBranchId: companyMemberships.defaultBranchId, isOwner: companyMemberships.isOwner })
    .from(companyMemberships)
    .where(eq(companyMemberships.userId, userId))
    .limit(1);
  if (existingMembership) {
    await ensureBaselineAccounting(existingMembership.companyId, existingMembership.defaultBranchId, userId);
    if (existingMembership.isOwner) await ensureOwnerRoleAssignment(existingMembership.id, existingMembership.companyId, existingMembership.defaultBranchId, userId);
    return;
  }

  const [user] = await database.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || user.role !== "admin") return;

  await database.transaction(async transaction => {
    for (const permission of PERMISSION_CATALOG) {
      const [existingPermission] = await transaction.select().from(permissions).where(eq(permissions.code, permission.code)).limit(1);
      if (!existingPermission) {
        await transaction.insert(permissions).values({
          id: nanoid(18),
          code: permission.code,
          module: permission.module,
          displayName: permission.displayName,
          sensitivity: permission.sensitivity,
        });
      }
    }

    const [company] = await transaction.select().from(companies).orderBy(desc(companies.createdAt)).limit(1);
    const companyId = company?.id ?? nanoid(18);
    if (!company) {
      await transaction.insert(companies).values({ id: companyId, displayName: "المؤسسة الافتراضية" });
    }

    const [branch] = await transaction.select().from(branches).where(eq(branches.companyId, companyId)).limit(1);
    const branchId = branch?.id ?? nanoid(18);
    if (!branch) {
      await transaction.insert(branches).values({ id: branchId, companyId, displayName: "الفرع الافتراضي", code: "DEFAULT" });
    }

    const [settings] = await transaction.select().from(companySettings).where(eq(companySettings.companyId, companyId)).limit(1);
    if (!settings) await transaction.insert(companySettings).values({ companyId, updatedBy: userId });
    const existingAccounts = await transaction.select({ code: chartAccounts.code }).from(chartAccounts).where(eq(chartAccounts.companyId, companyId));
    const existingAccountCodes = new Set(existingAccounts.map(account => account.code));
    const missingAccounts = SYSTEM_ACCOUNT_BASELINE.filter(account => !existingAccountCodes.has(account.code));
    if (missingAccounts.length > 0) {
      await transaction.insert(chartAccounts).values(missingAccounts.map(account => ({ id: nanoid(18), companyId, ...account, isPostable: true, isActive: true, createdBy: userId })));
    }

    const membershipId = nanoid(18);
    await transaction.insert(companyMemberships).values({
      id: membershipId,
      userId,
      companyId,
      defaultBranchId: branchId,
      isOwner: true,
    });

    const [ownerRole] = await transaction.select().from(roles).where(and(eq(roles.companyId, companyId), eq(roles.displayName, "مالك المؤسسة"))).limit(1);
    const roleId = ownerRole?.id ?? nanoid(18);
    if (!ownerRole) {
      await transaction.insert(roles).values({
        id: roleId,
        companyId,
        displayName: "مالك المؤسسة",
        description: "دور تمهيدي قابل للتعديل ولا يعتمد عليه كشرط في الشفرة.",
        createdBy: userId,
      });
      const catalogRows = await transaction.select({ id: permissions.id }).from(permissions).where(eq(permissions.status, "active"));
      await transaction.insert(rolePermissions).values(catalogRows.map(permission => ({ roleId, permissionId: permission.id })));
    }

    await transaction.insert(membershipRoles).values({ id: nanoid(18), membershipId, roleId });
    await transaction.insert(auditEvents).values({
      id: nanoid(18),
      companyId,
      branchId,
      actorUserId: userId,
      action: "authorization.bootstrap",
      subjectType: "company_membership",
      subjectId: membershipId,
      metadata: { branchId, roleId },
    });
  });
}

async function ensureBaselineAccounting(companyId: string, branchId: string | null, userId: number): Promise<void> {
  if (!branchId) return;
  const database = await requireDatabase();
  await database.transaction(async transaction => {
    const [settings] = await transaction.select().from(companySettings).where(eq(companySettings.companyId, companyId)).limit(1);
    if (!settings) await transaction.insert(companySettings).values({ companyId, updatedBy: userId });
    const existingAccounts = await transaction.select({ code: chartAccounts.code }).from(chartAccounts).where(eq(chartAccounts.companyId, companyId));
    const existingCodes = new Set(existingAccounts.map(account => account.code));
    const missing = SYSTEM_ACCOUNT_BASELINE.filter(account => !existingCodes.has(account.code));
    if (missing.length > 0) {
      await transaction.insert(chartAccounts).values(missing.map(account => ({ id: nanoid(18), companyId, ...account, isPostable: true, isActive: true, createdBy: userId })));
      await transaction.insert(auditEvents).values({ id: nanoid(18), companyId, branchId, actorUserId: userId, action: "accounting.baseline.ensured", subjectType: "chart_account", subjectId: "baseline", metadata: { accountCodes: missing.map(account => account.code) } });
    }
  });
}

async function ensureOwnerRoleAssignment(membershipId: string, companyId: string, branchId: string | null, userId: number): Promise<void> {
  if (!branchId) return;
  const database = await requireDatabase();
  await database.transaction(async transaction => {
    let [ownerRole] = await transaction.select().from(roles).where(and(eq(roles.companyId, companyId), eq(roles.displayName, "مالك المؤسسة"))).limit(1);
    if (!ownerRole) {
      const id = nanoid(18);
      await transaction.insert(roles).values({ id, companyId, displayName: "مالك المؤسسة", description: "دور تمهيدي يملك جميع الصلاحيات النظامية عند إنشاء المؤسسة.", createdBy: userId });
      [ownerRole] = await transaction.select().from(roles).where(eq(roles.id, id)).limit(1);
    }
    if (!ownerRole) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "تعذر تهيئة دور مالك المؤسسة." });
    const activePermissions = await transaction.select({ id: permissions.id }).from(permissions).where(eq(permissions.status, "active"));
    const currentPermissions = await transaction.select({ permissionId: rolePermissions.permissionId }).from(rolePermissions).where(eq(rolePermissions.roleId, ownerRole.id));
    const currentIds = new Set(currentPermissions.map(item => item.permissionId));
    const missingPermissions = activePermissions.filter(item => !currentIds.has(item.id));
    if (missingPermissions.length) await transaction.insert(rolePermissions).values(missingPermissions.map(item => ({ roleId: ownerRole.id, permissionId: item.id })));
    const [assignment] = await transaction.select({ id: membershipRoles.id }).from(membershipRoles).where(and(eq(membershipRoles.membershipId, membershipId), eq(membershipRoles.roleId, ownerRole.id))).limit(1);
    if (!assignment) await transaction.insert(membershipRoles).values({ id: nanoid(18), membershipId, roleId: ownerRole.id, branchId });
  });
}

export async function getAuthorizationContext(userId: number): Promise<AuthorizationContext | null> {
  await ensureBootstrapAuthorization(userId);
  const database = await requireDatabase();
  const [membership] = await database
    .select()
    .from(companyMemberships)
    .where(and(eq(companyMemberships.userId, userId), eq(companyMemberships.status, "active")))
    .orderBy(desc(companyMemberships.createdAt))
    .limit(1);

  if (!membership?.defaultBranchId) return null;

  const [branch] = await database
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, membership.defaultBranchId), eq(branches.companyId, membership.companyId), eq(branches.status, "active")))
    .limit(1);
  if (!branch) return null;

  const assignmentRows = await database
    .select({ code: permissions.code, branchId: membershipRoles.branchId })
    .from(membershipRoles)
    .innerJoin(roles, and(eq(roles.id, membershipRoles.roleId), eq(roles.status, "active")))
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, and(eq(permissions.id, rolePermissions.permissionId), eq(permissions.status, "active")))
    .where(and(eq(membershipRoles.membershipId, membership.id), or(isNull(membershipRoles.expiresAt), gt(membershipRoles.expiresAt, new Date()))));

  const overrideRows = await database
    .select({ code: permissions.code, effect: userPermissionOverrides.effect, branchId: userPermissionOverrides.branchId })
    .from(userPermissionOverrides)
    .innerJoin(permissions, and(eq(permissions.id, userPermissionOverrides.permissionId), eq(permissions.status, "active")))
    .where(and(eq(userPermissionOverrides.membershipId, membership.id), or(isNull(userPermissionOverrides.expiresAt), gt(userPermissionOverrides.expiresAt, new Date()))));

  const codes = new Set([...assignmentRows.map(row => row.code), ...overrideRows.map(row => row.code)]);
  const effective = Array.from(codes).filter(code => evaluatePermission(assignmentRows, overrideRows, code, branch.id));

  return {
    membershipId: membership.id,
    companyId: membership.companyId,
    branchId: branch.id,
    permissionRevision: membership.permissionRevision,
    permissions: effective.sort(),
  };
}

export async function requirePermission(userId: number, permission: PermissionCode): Promise<AuthorizationContext> {
  const context = await getAuthorizationContext(userId);
  if (!context) throw new TRPCError({ code: "FORBIDDEN", message: "لا توجد عضوية نشطة أو فرع تشغيلي صالح لهذا المستخدم." });
  if (!context.permissions.includes(permission)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "لا تملك الصلاحية المطلوبة لتنفيذ هذه العملية." });
  }
  return context;
}

export async function getRoleManagementData(userId: number) {
  const context = await requirePermission(userId, "access.roles.manage");
  const database = await requireDatabase();
  const permissionRows = await database
    .select({ code: permissions.code, module: permissions.module, displayName: permissions.displayName, sensitivity: permissions.sensitivity })
    .from(permissions)
    .where(eq(permissions.status, "active"))
    .orderBy(permissions.module, permissions.code);
  const roleRows = await database
    .select({
      id: roles.id,
      displayName: roles.displayName,
      description: roles.description,
      status: roles.status,
      permissionCode: permissions.code,
    })
    .from(roles)
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(roles.companyId, context.companyId))
    .orderBy(roles.displayName, permissions.code);

  const groupedRoles = new Map<string, { id: string; displayName: string; description: string | null; status: "active" | "archived"; permissionCodes: string[] }>();
  for (const row of roleRows) {
    const existing = groupedRoles.get(row.id) ?? { id: row.id, displayName: row.displayName, description: row.description, status: row.status, permissionCodes: [] };
    if (row.permissionCode) existing.permissionCodes.push(row.permissionCode);
    groupedRoles.set(row.id, existing);
  }

  return { context, permissions: permissionRows, roles: Array.from(groupedRoles.values()) };
}

async function resolvePermissionIds(codes: string[]) {
  const database = await requireDatabase();
  const uniqueCodes = Array.from(new Set(codes));
  if (uniqueCodes.length === 0) return [];
  const rows = await database.select({ id: permissions.id, code: permissions.code }).from(permissions).where(and(inArray(permissions.code, uniqueCodes), eq(permissions.status, "active")));
  if (rows.length !== uniqueCodes.length) throw new TRPCError({ code: "BAD_REQUEST", message: "تتضمن قائمة الدور صلاحية غير معتمدة أو متوقفة." });
  return rows;
}

async function bumpAffectedMembershipRevisions(roleId: string) {
  const database = await requireDatabase();
  const assignments = await database.select({ membershipId: membershipRoles.membershipId }).from(membershipRoles).where(eq(membershipRoles.roleId, roleId));
  const membershipIds = assignments.map(item => item.membershipId);
  if (membershipIds.length > 0) {
    await database.update(companyMemberships).set({ permissionRevision: sql`${companyMemberships.permissionRevision} + 1` }).where(inArray(companyMemberships.id, membershipIds));
  }
}

export async function createManagedRole(userId: number, input: RoleCreateInput) {
  const context = await requirePermission(userId, "access.roles.manage");
  const database = await requireDatabase();
  const permissionRows = await resolvePermissionIds(input.permissionCodes);
  const roleId = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(roles).values({
      id: roleId,
      companyId: context.companyId,
      displayName: input.displayName,
      description: input.description ?? null,
      createdBy: userId,
    });
    if (permissionRows.length > 0) await transaction.insert(rolePermissions).values(permissionRows.map(permission => ({ roleId, permissionId: permission.id })));
    await transaction.insert(auditEvents).values({
      id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId: userId,
      action: "authorization.role.created", subjectType: "role", subjectId: roleId,
      metadata: { permissionCodes: input.permissionCodes },
    });
  });
  return roleId;
}

export async function updateManagedRolePermissions(userId: number, input: RolePermissionsUpdateInput) {
  const context = await requirePermission(userId, "access.roles.manage");
  const database = await requireDatabase();
  const [role] = await database.select().from(roles).where(and(eq(roles.id, input.roleId), eq(roles.companyId, context.companyId), eq(roles.status, "active"))).limit(1);
  if (!role) throw new TRPCError({ code: "NOT_FOUND", message: "الدور المطلوب غير موجود في المؤسسة النشطة." });
  const nextPermissions = await resolvePermissionIds(input.permissionCodes);
  const currentRows = await database
    .select({ code: permissions.code })
    .from(rolePermissions)
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(rolePermissions.roleId, role.id));
  const currentCodes = currentRows.map(row => row.code);
  const removesAccessManagement = currentCodes.includes("access.roles.manage") && !input.permissionCodes.includes("access.roles.manage");

  if (removesAccessManagement) {
    const [survivingManagerCount] = await database
      .select({ count: countDistinct(membershipRoles.membershipId) })
      .from(membershipRoles)
      .innerJoin(companyMemberships, and(eq(companyMemberships.id, membershipRoles.membershipId), eq(companyMemberships.companyId, context.companyId), eq(companyMemberships.status, "active")))
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
      .innerJoin(permissions, and(eq(permissions.id, rolePermissions.permissionId), eq(permissions.code, "access.roles.manage")))
      .where(ne(membershipRoles.roleId, role.id));
    if (!hasRemainingAdministrativePath(Number(survivingManagerCount?.count ?? 0))) {
      throw new TRPCError({ code: "CONFLICT", message: "لا يمكن سحب آخر مسار فعّال لإدارة الأدوار داخل المؤسسة." });
    }
  }

  await database.transaction(async transaction => {
    await transaction.delete(rolePermissions).where(eq(rolePermissions.roleId, role.id));
    if (nextPermissions.length > 0) await transaction.insert(rolePermissions).values(nextPermissions.map(permission => ({ roleId: role.id, permissionId: permission.id })));
    await transaction.insert(auditEvents).values({
      id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId: userId,
      action: "authorization.role.permissions_updated", subjectType: "role", subjectId: role.id,
      metadata: { before: currentCodes, after: input.permissionCodes },
    });
  });
  await bumpAffectedMembershipRevisions(role.id);
  return { roleId: role.id, permissionRevisionUpdated: true };
}

async function countOtherMembershipsWithAccessManagement(companyId: string, excludedMembershipId: string) {
  const database = await requireDatabase();
  const [result] = await database
    .select({ count: countDistinct(membershipRoles.membershipId) })
    .from(membershipRoles)
    .innerJoin(companyMemberships, and(eq(companyMemberships.id, membershipRoles.membershipId), eq(companyMemberships.companyId, companyId), eq(companyMemberships.status, "active")))
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, membershipRoles.roleId))
    .innerJoin(permissions, and(eq(permissions.id, rolePermissions.permissionId), eq(permissions.code, "access.roles.manage")))
    .where(ne(membershipRoles.membershipId, excludedMembershipId));
  return Number(result?.count ?? 0);
}

export async function getMembershipManagementData(userId: number) {
  const context = await requirePermission(userId, "access.roles.manage");
  const database = await requireDatabase();
  const membershipRows = await database
    .select({ id: companyMemberships.id, userId: companyMemberships.userId, name: users.name, email: users.email, status: companyMemberships.status, isOwner: companyMemberships.isOwner, permissionRevision: companyMemberships.permissionRevision })
    .from(companyMemberships)
    .innerJoin(users, eq(users.id, companyMemberships.userId))
    .where(eq(companyMemberships.companyId, context.companyId))
    .orderBy(desc(companyMemberships.isOwner), users.name);
  const roleRows = await database.select({ id: roles.id, displayName: roles.displayName }).from(roles).where(and(eq(roles.companyId, context.companyId), eq(roles.status, "active"))).orderBy(roles.displayName);
  const assignmentRows = await database
    .select({ membershipId: membershipRoles.membershipId, roleId: membershipRoles.roleId, roleName: roles.displayName, branchId: membershipRoles.branchId })
    .from(membershipRoles)
    .innerJoin(roles, eq(roles.id, membershipRoles.roleId))
    .innerJoin(companyMemberships, eq(companyMemberships.id, membershipRoles.membershipId))
    .where(eq(companyMemberships.companyId, context.companyId));
  const overrideRows = await database
    .select({ membershipId: userPermissionOverrides.membershipId, id: userPermissionOverrides.id, code: permissions.code, effect: userPermissionOverrides.effect, reason: userPermissionOverrides.reason, expiresAt: userPermissionOverrides.expiresAt })
    .from(userPermissionOverrides)
    .innerJoin(permissions, eq(permissions.id, userPermissionOverrides.permissionId))
    .innerJoin(companyMemberships, eq(companyMemberships.id, userPermissionOverrides.membershipId))
    .where(eq(companyMemberships.companyId, context.companyId));

  return {
    roles: roleRows,
    memberships: membershipRows.map(membership => ({
      ...membership,
      roleIds: assignmentRows.filter(row => row.membershipId === membership.id).map(row => row.roleId),
      roles: assignmentRows.filter(row => row.membershipId === membership.id).map(row => ({ id: row.roleId, displayName: row.roleName, branchId: row.branchId })),
      overrides: overrideRows.filter(row => row.membershipId === membership.id),
    })),
  };
}

export async function updateMembershipRoles(userId: number, input: MembershipRolesUpdateInput) {
  const context = await requirePermission(userId, "access.roles.manage");
  const database = await requireDatabase();
  const [membership] = await database.select().from(companyMemberships).where(and(eq(companyMemberships.id, input.membershipId), eq(companyMemberships.companyId, context.companyId))).limit(1);
  if (!membership) throw new TRPCError({ code: "NOT_FOUND", message: "العضوية المطلوبة لا تنتمي إلى المؤسسة النشطة." });
  const activeRoles = input.roleIds.length === 0 ? [] : await database.select({ id: roles.id }).from(roles).where(and(inArray(roles.id, Array.from(new Set(input.roleIds))), eq(roles.companyId, context.companyId), eq(roles.status, "active")));
  if (activeRoles.length !== Array.from(new Set(input.roleIds)).length) throw new TRPCError({ code: "BAD_REQUEST", message: "تتضمن العضوية دورا غير نشط أو لا ينتمي إلى المؤسسة." });
  const nextRoleIds = activeRoles.map(role => role.id);
  const nextManageRows = nextRoleIds.length === 0 ? [] : await database
    .select({ id: roles.id })
    .from(roles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, and(eq(permissions.id, rolePermissions.permissionId), eq(permissions.code, "access.roles.manage")))
    .where(inArray(roles.id, nextRoleIds));
  if (nextManageRows.length === 0 && !(await countOtherMembershipsWithAccessManagement(context.companyId, membership.id))) {
    throw new TRPCError({ code: "CONFLICT", message: "لا يمكن إزالة آخر عضوية تملك مسار إدارة الأدوار." });
  }

  await database.transaction(async transaction => {
    await transaction.delete(membershipRoles).where(eq(membershipRoles.membershipId, membership.id));
    if (nextRoleIds.length > 0) await transaction.insert(membershipRoles).values(nextRoleIds.map(roleId => ({ id: nanoid(18), membershipId: membership.id, roleId, branchId: membership.defaultBranchId })));
    await transaction.update(companyMemberships).set({ permissionRevision: sql`${companyMemberships.permissionRevision} + 1` }).where(eq(companyMemberships.id, membership.id));
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId: userId, action: "authorization.membership.roles_updated", subjectType: "company_membership", subjectId: membership.id, metadata: { roleIds: nextRoleIds } });
  });
  return { membershipId: membership.id, permissionRevisionUpdated: true };
}

export async function createPermissionOverride(userId: number, input: PermissionOverrideCreateInput) {
  const context = await requirePermission(userId, "access.overrides.manage");
  const database = await requireDatabase();
  const [membership] = await database.select().from(companyMemberships).where(and(eq(companyMemberships.id, input.membershipId), eq(companyMemberships.companyId, context.companyId))).limit(1);
  if (!membership) throw new TRPCError({ code: "NOT_FOUND", message: "العضوية المطلوبة لا تنتمي إلى المؤسسة النشطة." });
  const [permission] = await database.select().from(permissions).where(and(eq(permissions.code, input.permissionCode), eq(permissions.status, "active"))).limit(1);
  if (!permission) throw new TRPCError({ code: "BAD_REQUEST", message: "الصلاحية المطلوبة غير معتمدة." });
  if (input.expiresAt && input.expiresAt <= new Date()) throw new TRPCError({ code: "BAD_REQUEST", message: "يجب أن يكون انتهاء الاستثناء في المستقبل." });
  if (input.effect === "deny" && input.permissionCode === "access.roles.manage" && !(await countOtherMembershipsWithAccessManagement(context.companyId, membership.id))) {
    throw new TRPCError({ code: "CONFLICT", message: "لا يمكن حجب آخر مسار لإدارة الأدوار داخل المؤسسة." });
  }
  const overrideId = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(userPermissionOverrides).values({ id: overrideId, membershipId: membership.id, permissionId: permission.id, effect: input.effect, branchId: membership.defaultBranchId, reason: input.reason, expiresAt: input.expiresAt ?? null, createdBy: userId });
    await transaction.update(companyMemberships).set({ permissionRevision: sql`${companyMemberships.permissionRevision} + 1` }).where(eq(companyMemberships.id, membership.id));
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId: userId, action: "authorization.override.created", subjectType: "company_membership", subjectId: membership.id, metadata: { overrideId, permissionCode: input.permissionCode, effect: input.effect, expiresAt: input.expiresAt ?? null } });
  });
  return { overrideId, permissionRevisionUpdated: true };
}
