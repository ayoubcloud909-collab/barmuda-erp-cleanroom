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

/** Company-level controls for invoice cancellation and post-shift governance. */
export const companySettings = mysqlTable("company_settings", {
  companyId: varchar("companyId", { length: 24 }).primaryKey().references(() => companies.id),
  enableStrictShiftLock: boolean("enableStrictShiftLock").default(false).notNull(),
  requireCancelReason: boolean("requireCancelReason").default(false).notNull(),
  enableTax: boolean("enableTax").default(false).notNull(),
  defaultTaxRate: decimal("defaultTaxRate", { precision: 5, scale: 2 }).default("0.00").notNull(),
  taxNumber: varchar("taxNumber", { length: 50 }),
  logoUrl: varchar("logoUrl", { length: 255 }),
  headerTitle: varchar("headerTitle", { length: 150 }),
  phonePrimary: varchar("phonePrimary", { length: 30 }),
  phoneSecondary: varchar("phoneSecondary", { length: 30 }),
  addressLine: varchar("addressLine", { length: 255 }),
  returnPolicy: varchar("returnPolicy", { length: 1000 }),
  footerNote: varchar("footerNote", { length: 500 }),
  socialLinks: json("socialLinks").$type<Record<string, string>>().default({}).notNull(),
  partnerBrands: json("partnerBrands").$type<string[]>().default([]).notNull(),
  updatedBy: int("updatedBy").references(() => users.id),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Company-scoped chart of accounts. Accounts are archived rather than deleted once used in a journal. */
export const chartAccounts = mysqlTable(
  "chart_accounts",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    code: varchar("code", { length: 16 }).notNull(),
    nameAr: varchar("nameAr", { length: 240 }).notNull(),
    category: mysqlEnum("category", ["current_asset", "current_liability", "equity", "revenue", "cost_of_sales", "expense"]).notNull(),
    normalBalance: mysqlEnum("normalBalance", ["debit", "credit"]).notNull(),
    isPostable: boolean("isPostable").default(true).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("chart_accounts_company_code_idx").on(table.companyId, table.code)],
);

/** Immutable posted journal header; reversals reference, not overwrite, their source entry. */
export const journalEntries = mysqlTable(
  "journal_entries",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    sourceType: varchar("sourceType", { length: 64 }).notNull(),
    sourceId: varchar("sourceId", { length: 24 }).notNull(),
    description: varchar("description", { length: 500 }).notNull(),
    status: mysqlEnum("status", ["posted", "reversed"]).default("posted").notNull(),
    reversedEntryId: varchar("reversedEntryId", { length: 24 }),
    postedAt: timestamp("postedAt").defaultNow().notNull(),
    createdBy: int("createdBy").notNull().references(() => users.id),
  },
  table => [index("journal_entries_company_branch_posted_idx").on(table.companyId, table.branchId, table.postedAt), index("journal_entries_source_idx").on(table.sourceType, table.sourceId)],
);

/** Debit and credit lines for a posted entry; service code verifies exact balance before storage. */
export const journalLines = mysqlTable(
  "journal_lines",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    journalEntryId: varchar("journalEntryId", { length: 24 }).notNull().references(() => journalEntries.id),
    accountId: varchar("accountId", { length: 24 }).notNull().references(() => chartAccounts.id),
    debitLyd: decimal("debitLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    creditLyd: decimal("creditLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    memo: varchar("memo", { length: 500 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("journal_lines_entry_idx").on(table.journalEntryId), index("journal_lines_account_idx").on(table.accountId)],
);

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

/** Company-owned product categorization, optionally limited to one branch in future releases. */
export const serviceCategories = mysqlTable(
  "service_categories",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).references(() => branches.id),
    name: varchar("name", { length: 200 }).notNull(),
    code: varchar("code", { length: 64 }).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("service_categories_company_code_idx").on(table.companyId, table.code), index("service_categories_company_active_idx").on(table.companyId, table.isActive)],
);

/** Catalog record carrying cost-source currency and LYD retail safety boundaries. */
export const serviceProducts = mysqlTable(
  "service_products",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).references(() => branches.id),
    categoryId: varchar("categoryId", { length: 24 }).notNull().references(() => serviceCategories.id),
    name: varchar("name", { length: 240 }).notNull(),
    sku: varchar("sku", { length: 96 }).notNull(),
    costCurrency: mysqlEnum("costCurrency", ["USD", "LYD"]).notNull(),
    costPrice: decimal("costPrice", { precision: 18, scale: 3 }).notNull(),
    sellPriceLyd: decimal("sellPriceLyd", { precision: 18, scale: 3 }).notNull(),
    minSellPriceLyd: decimal("minSellPriceLyd", { precision: 18, scale: 3 }).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("service_products_company_sku_idx").on(table.companyId, table.sku), index("service_products_company_category_active_idx").on(table.companyId, table.categoryId, table.isActive)],
);

/** Immutable, manually approved USD-to-LYD rate history for the company. */
export const exchangeRates = mysqlTable(
  "exchange_rates",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    buyRateLyd: decimal("buyRateLyd", { precision: 18, scale: 6 }).notNull(),
    sellRateLyd: decimal("sellRateLyd", { precision: 18, scale: 6 }).notNull(),
    effectiveAt: timestamp("effectiveAt").notNull(),
    note: varchar("note", { length: 500 }),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("exchange_rates_company_effective_idx").on(table.companyId, table.effectiveAt)],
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
    creditLimitLyd: decimal("creditLimitLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    creditOutstandingLyd: decimal("creditOutstandingLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    createdBy: int("createdBy")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("customers_company_branch_name_idx").on(table.companyId, table.branchId, table.displayName), index("customers_company_status_idx").on(table.companyId, table.status)],
);

/** Physical or operational cash destination inside a company branch. */
export const treasuries = mysqlTable(
  "treasuries",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    code: varchar("code", { length: 64 }).notNull(),
    displayName: varchar("displayName", { length: 160 }).notNull(),
    kind: mysqlEnum("kind", ["cash_drawer", "main_vault"]).default("cash_drawer").notNull(),
    status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("treasuries_company_code_idx").on(table.companyId, table.code), index("treasuries_branch_status_idx").on(table.branchId, table.status)],
);

/** An accountable cashier session; cash payments may post only while this is open. */
export const shifts = mysqlTable(
  "shifts",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    treasuryId: varchar("treasuryId", { length: 24 }).notNull().references(() => treasuries.id),
    cashierUserId: int("cashierUserId").notNull().references(() => users.id),
    status: mysqlEnum("status", ["open", "closed"]).default("open").notNull(),
    openedAt: timestamp("openedAt").defaultNow().notNull(),
    closedAt: timestamp("closedAt"),
    openingCashLyd: decimal("openingCashLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    expectedCashLyd: decimal("expectedCashLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    closingCountedCashLyd: decimal("closingCountedCashLyd", { precision: 18, scale: 3 }),
    varianceLyd: decimal("varianceLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    sweepAmountLyd: decimal("sweepAmountLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    retainedFloatLyd: decimal("retainedFloatLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    varianceReasonCategory: varchar("varianceReasonCategory", { length: 64 }),
    varianceNotes: varchar("varianceNotes", { length: 1000 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("shifts_cashier_status_idx").on(table.cashierUserId, table.status), index("shifts_branch_treasury_status_idx").on(table.branchId, table.treasuryId, table.status)],
);

/** Auditable cash movements that occur during an accountable cashier shift. */
export const posCashMoves = mysqlTable(
  "pos_cash_moves",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    shiftId: varchar("shiftId", { length: 24 }).notNull().references(() => shifts.id),
    userId: int("userId").notNull().references(() => users.id),
    type: mysqlEnum("type", ["cash_in", "cash_out"]).notNull(),
    amountLyd: decimal("amountLyd", { precision: 18, scale: 3 }).notNull(),
    reasonCategory: varchar("reasonCategory", { length: 64 }).notNull(),
    notes: varchar("notes", { length: 1000 }),
    referenceNo: varchar("referenceNo", { length: 160 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("pos_cash_moves_shift_created_idx").on(table.shiftId, table.createdAt), index("pos_cash_moves_company_branch_idx").on(table.companyId, table.branchId)],
);

/** Formal LYD invoice header. FX cash conversion remains a separate module and can be referenced later. */
export const invoices = mysqlTable(
  "invoices",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    shiftId: varchar("shiftId", { length: 24 }).references(() => shifts.id),
    customerId: varchar("customerId", { length: 24 }).references(() => customers.id),
    invoiceNumber: varchar("invoiceNumber", { length: 64 }).notNull(),
    status: mysqlEnum("status", ["draft", "pending_payment", "posted", "modifying", "cancelled"]).default("draft").notNull(),
    totalBeforeDiscountLyd: decimal("totalBeforeDiscountLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    totalDiscountLyd: decimal("totalDiscountLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    totalLyd: decimal("totalLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    totalCostLyd: decimal("totalCostLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    totalPaidLyd: decimal("totalPaidLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    totalCreditLyd: decimal("totalCreditLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    taxEnabledSnapshot: boolean("taxEnabledSnapshot").default(false).notNull(),
    taxRateSnapshot: decimal("taxRateSnapshot", { precision: 5, scale: 2 }).default("0.00").notNull(),
    taxAmountLyd: decimal("taxAmountLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    exchangeRateLyd: decimal("exchangeRateLyd", { precision: 18, scale: 6 }).default("1.000000").notNull(),
    fxTradeId: varchar("fxTradeId", { length: 24 }),
    dueDate: timestamp("dueDate"),
    creditTermsDays: int("creditTermsDays").default(30).notNull(),
    postedAt: timestamp("postedAt"),
    cancelledAt: timestamp("cancelledAt"),
    reopenedAt: timestamp("reopenedAt"),
    reopenedBy: int("reopenedBy").references(() => users.id),
    reopenReason: varchar("reopenReason", { length: 500 }),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("invoices_company_number_idx").on(table.companyId, table.invoiceNumber), index("invoices_company_branch_status_idx").on(table.companyId, table.branchId, table.status), index("invoices_customer_idx").on(table.customerId)],
);

/** Immutable before/after record for each posted-invoice re-open, re-post, or cancellation transition. */
export const invoiceRevisionEvents = mysqlTable(
  "invoice_revision_events",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    invoiceId: varchar("invoiceId", { length: 24 }).notNull().references(() => invoices.id),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    actorUserId: int("actorUserId").notNull().references(() => users.id),
    action: mysqlEnum("action", ["reopened", "reposted", "cancelled"]).notNull(),
    reason: varchar("reason", { length: 500 }),
    diff: json("diff").notNull(),
    occurredAt: timestamp("occurredAt").defaultNow().notNull(),
  },
  table => [index("invoice_revisions_invoice_idx").on(table.invoiceId), index("invoice_revisions_company_branch_idx").on(table.companyId, table.branchId)],
);

/** One atomic sequence per company and fiscal year, reserving invoice identifiers inside invoice transactions. */
export const invoiceSequences = mysqlTable(
  "invoice_sequences",
  {
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    fiscalYear: int("fiscalYear").notNull(),
    lastNumber: int("lastNumber").default(0).notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("invoice_sequences_company_year_idx").on(table.companyId, table.fiscalYear)],
);

/** Immutable product, pricing, cost, and approval snapshot for one invoice line. */
export const invoiceItems = mysqlTable(
  "invoice_items",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    invoiceId: varchar("invoiceId", { length: 24 }).notNull().references(() => invoices.id),
    productId: varchar("productId", { length: 24 }).notNull().references(() => serviceProducts.id),
    productNameSnapshot: varchar("productNameSnapshot", { length: 240 }).notNull(),
    skuSnapshot: varchar("skuSnapshot", { length: 96 }).notNull(),
    quantity: decimal("quantity", { precision: 18, scale: 3 }).notNull(),
    costCurrencySnapshot: mysqlEnum("costCurrencySnapshot", ["USD", "LYD"]).notNull(),
    unitCostSourceSnapshot: decimal("unitCostSourceSnapshot", { precision: 18, scale: 3 }).notNull(),
    unitCostUsd: decimal("unitCostUsd", { precision: 18, scale: 3 }),
    costExchangeRateLyd: decimal("costExchangeRateLyd", { precision: 18, scale: 6 }).default("1.000000").notNull(),
    unitCostLyd: decimal("unitCostLyd", { precision: 18, scale: 3 }).notNull(),
    standardUnitPriceLyd: decimal("standardUnitPriceLyd", { precision: 18, scale: 3 }).notNull(),
    minUnitPriceLyd: decimal("minUnitPriceLyd", { precision: 18, scale: 3 }).notNull(),
    appliedUnitPriceLyd: decimal("appliedUnitPriceLyd", { precision: 18, scale: 3 }).notNull(),
    discountLyd: decimal("discountLyd", { precision: 18, scale: 3 }).default("0.000").notNull(),
    lineTotalLyd: decimal("lineTotalLyd", { precision: 18, scale: 3 }).notNull(),
    pricingOverrideReason: varchar("pricingOverrideReason", { length: 500 }),
    pricingOverrideBy: int("pricingOverrideBy").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("invoice_items_invoice_idx").on(table.invoiceId), index("invoice_items_product_idx").on(table.productId)],
);

/** One or more positive LYD settlement lines that must balance the posted invoice exactly. */
export const invoicePayments = mysqlTable(
  "invoice_payments",
  {
    id: varchar("id", { length: 24 }).primaryKey(),
    invoiceId: varchar("invoiceId", { length: 24 }).notNull().references(() => invoices.id),
    companyId: varchar("companyId", { length: 24 }).notNull().references(() => companies.id),
    branchId: varchar("branchId", { length: 24 }).notNull().references(() => branches.id),
    paymentMethod: mysqlEnum("paymentMethod", ["cash", "bank_transfer", "client_wallet", "credit_debt"]).notNull(),
    amountLyd: decimal("amountLyd", { precision: 18, scale: 3 }).notNull(),
    treasuryId: varchar("treasuryId", { length: 24 }),
    referenceNo: varchar("referenceNo", { length: 160 }),
    creditDueAt: timestamp("creditDueAt"),
    walletReference: varchar("walletReference", { length: 160 }),
    createdBy: int("createdBy").notNull().references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("invoice_payments_invoice_idx").on(table.invoiceId), index("invoice_payments_company_branch_idx").on(table.companyId, table.branchId)],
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
