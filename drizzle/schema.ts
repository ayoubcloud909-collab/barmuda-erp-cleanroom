import {
  boolean,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/** Technical identity record managed by OAuth. Its platform role is not used for business authorization. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 320 }),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** Tenant boundary; V1 displays one default company while retaining multi-tenant storage. */
export const companies = mysqlTable("companies", {
  id: varchar("id", { length: 24 }).primaryKey(),
  displayName: varchar("displayName", { length: 200 }).notNull(),
  status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
  timezone: varchar("timezone", { length: 64 }).default("UTC").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Operational subdivision inside one company. */
export const branches = mysqlTable(
  "branches",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 })
      .notNull()
      .references(() => companies.id),
    displayName: varchar("displayName", { length: 200 }).notNull(),
    code: varchar("code", { length: 64 }).notNull(),
    status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("branches_company_code_idx").on(table.companyId, table.code)],
);

/** A user's trusted membership and default working branch in one company. */
export const companyMemberships = mysqlTable(
  "company_memberships",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id),
    companyId: varchar("companyId", { length: 24 })
      .notNull()
      .references(() => companies.id),
    defaultBranchId: varchar("defaultBranchId", { length: 24 }).references(() => branches.id),
    status: mysqlEnum("status", ["active", "suspended"]).default("active").notNull(),
    isOwner: boolean("isOwner").default(false).notNull(),
    permissionRevision: int("permissionRevision").default(1).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("memberships_user_company_idx").on(table.userId, table.companyId), index("memberships_company_idx").on(table.companyId)],
);

/** A controlled catalog of actions that the server can enforce. */
export const permissions = mysqlTable(
  "permissions",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    code: varchar("code", { length: 128 }).notNull(),
    module: varchar("module", { length: 64 }).notNull(),
    displayName: varchar("displayName", { length: 200 }).notNull(),
    sensitivity: mysqlEnum("sensitivity", ["standard", "elevated", "critical"]).default("standard").notNull(),
    status: mysqlEnum("status", ["active", "retired"]).default("active").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("permissions_code_idx").on(table.code), index("permissions_module_idx").on(table.module)],
);

/** A company-owned, human-editable bundle of permissions. No business operation checks a role name. */
export const roles = mysqlTable(
  "roles",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 })
      .notNull()
      .references(() => companies.id),
    displayName: varchar("displayName", { length: 160 }).notNull(),
    description: varchar("description", { length: 500 }),
    status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
    createdBy: int("createdBy")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("roles_company_name_idx").on(table.companyId, table.displayName), index("roles_company_status_idx").on(table.companyId, table.status)],
);

export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    roleId: varchar("roleId", { length: 24 })
      .notNull()
      .references(() => roles.id),
    permissionId: varchar("permissionId", { length: 24 })
      .notNull()
      .references(() => permissions.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("role_permissions_role_permission_idx").on(table.roleId, table.permissionId)],
);

/** Assigns a role to a membership, optionally constrained to a specific branch. */
export const membershipRoles = mysqlTable(
  "membership_roles",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    membershipId: varchar("membershipId", { length: 24 })
      .notNull()
      .references(() => companyMemberships.id),
    roleId: varchar("roleId", { length: 24 })
      .notNull()
      .references(() => roles.id),
    branchId: varchar("branchId", { length: 24 }).references(() => branches.id),
    expiresAt: timestamp("expiresAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("membership_roles_membership_idx").on(table.membershipId), index("membership_roles_role_idx").on(table.roleId)],
);

/** An auditable individual allow or deny that overrides roles for a limited scope or period. */
export const userPermissionOverrides = mysqlTable(
  "user_permission_overrides",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    membershipId: varchar("membershipId", { length: 24 })
      .notNull()
      .references(() => companyMemberships.id),
    permissionId: varchar("permissionId", { length: 24 })
      .notNull()
      .references(() => permissions.id),
    effect: mysqlEnum("effect", ["allow", "deny"]).notNull(),
    branchId: varchar("branchId", { length: 24 }).references(() => branches.id),
    reason: varchar("reason", { length: 500 }).notNull(),
    expiresAt: timestamp("expiresAt"),
    createdBy: int("createdBy")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("permission_overrides_membership_idx").on(table.membershipId), index("permission_overrides_expiry_idx").on(table.expiresAt)],
);

/** A counterparty scoped to the company and branch that owns its operational record. */
export const customers = mysqlTable(
  "customers",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 })
      .notNull()
      .references(() => companies.id),
    branchId: varchar("branchId", { length: 24 })
      .notNull()
      .references(() => branches.id),
    displayName: varchar("displayName", { length: 200 }).notNull(),
    kind: mysqlEnum("kind", ["person", "business"]).notNull(),
    status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
    phone: varchar("phone", { length: 32 }),
    email: varchar("email", { length: 320 }),
    createdBy: int("createdBy")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("customers_company_branch_name_idx").on(table.companyId, table.branchId, table.displayName), index("customers_company_status_idx").on(table.companyId, table.status)],
);

/** A controlled account per customer and supported currency, isolated by company and branch. */
export const customerAccounts = mysqlTable(
  "customer_accounts",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 })
      .notNull()
      .references(() => companies.id),
    branchId: varchar("branchId", { length: 24 })
      .notNull()
      .references(() => branches.id),
    customerId: varchar("customerId", { length: 24 })
      .notNull()
      .references(() => customers.id),
    currency: mysqlEnum("currency", ["LYD", "USD"]).notNull(),
    openingBalance: decimal("openingBalance", { precision: 18, scale: 3 }).default("0.000").notNull(),
    status: mysqlEnum("status", ["active", "closed"]).default("active").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("customer_accounts_currency_idx").on(table.customerId, table.currency), index("customer_accounts_company_branch_idx").on(table.companyId, table.branchId)],
);

/** Immutable evidence of sensitive actions, including authorization changes, without secrets. */
export const auditEvents = mysqlTable(
  "audit_events",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).references(() => branches.id),
    actorUserId: int("actorUserId")
      .notNull()
      .references(() => users.id),
    action: varchar("action", { length: 96 }).notNull(),
    subjectType: varchar("subjectType", { length: 96 }).notNull(),
    subjectId: varchar("subjectId", { length: 96 }).notNull(),
    requestId: varchar("requestId", { length: 96 }),
    metadata: json("metadata"),
    occurredAt: timestamp("occurredAt").defaultNow().notNull(),
  },
  table => [index("audit_subject_idx").on(table.subjectType, table.subjectId), index("audit_actor_idx").on(table.actorUserId), index("audit_company_branch_idx").on(table.companyId, table.branchId)],
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Customer = typeof customers.$inferSelect;
