import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { nanoid } from "nanoid";
import { auditEvents, chartAccounts, companySettings, customerAccounts, customers, exchangeRates, InsertUser, invoiceItems, invoicePayments, invoiceRevisionEvents, invoiceSequences, invoices, journalEntries, journalLines, posCashMoves, serviceCategories, serviceProducts, shifts, treasuries, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import type { AuthorizationContext } from "./authorization";
import type { CustomerCreateInput } from "./customerContracts";
import type { CategoryCreateInput, ProductCreateInput } from "./catalogContracts";
import type { ExchangeRateCreateInput } from "./exchangeRateContracts";
import type { TaxSettingsUpdateInput } from "./taxSettingsContracts";
import type { CompanyBrandingUpdateInput } from "./companyBrandingContracts";
import type { CashMoveCreateInput, ShiftCloseInput, ShiftOpenInput, TreasuryCreateInput } from "./treasuryContracts";
import { assertCanOpenShift, reconcileShiftCash } from "./shiftReconciliationRules";
import { calculateCashSweep } from "./cashSweepRules";
import { reverseJournalLines, validateBalancedJournal } from "./journalRules";
import type { PosInvoicePostInput } from "./posContracts";
import type { InvoiceCancelInput, InvoiceReopenInput } from "./invoiceTransitionContracts";
import type { InvoiceGovernanceUpdateInput } from "./invoiceGovernanceContracts";
import type { ChartAccountImportInput } from "./chartAccountContracts";
import { buildPostableInvoice } from "./invoicePostingRules";
import { calculateCreditDueDate, formatInvoiceNumber } from "./invoiceNumbering";
import { assertCashPaymentShift } from "./cashShiftRules";
import { lydToMillis, millisToLyd, validateSplitPayment } from "./posRules";
import { shouldProvisionTaxPayableAccount, TAX_PAYABLE_ACCOUNT } from "./taxGovernanceRules";
import { assertCanCancelInvoice, assertInvoiceTransition, canReopenInvoice, requiresCancelReason } from "./invoiceLifecycleRules";
import { buildInvoiceJournalLines } from "./invoiceJournalComposition";

let _db: ReturnType<typeof drizzle> | null = null;

function requireDatabase<T>(database: T | null): T {
  if (!database) throw new Error("قاعدة بيانات البيئة الجديدة غير متاحة حاليا.");
  return database;
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const database = await getDb();
  if (!database) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await database.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const database = await getDb();
  if (!database) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }
  const result = await database.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function listCustomers(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database
    .select({
      id: customers.id,
      displayName: customers.displayName,
      kind: customers.kind,
      status: customers.status,
      phone: customers.phone,
      email: customers.email,
      createdAt: customers.createdAt,
      accountCount: sql<number>`count(${customerAccounts.id})`,
    })
    .from(customers)
    .leftJoin(customerAccounts, eq(customerAccounts.customerId, customers.id))
    .where(and(eq(customers.companyId, context.companyId), eq(customers.branchId, context.branchId)))
    .groupBy(customers.id, customers.displayName, customers.kind, customers.status, customers.phone, customers.email, customers.createdAt)
    .orderBy(desc(customers.createdAt));
}

export async function createCustomer(input: CustomerCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const customerId = nanoid(18);
  const now = new Date();

  await database.transaction(async transaction => {
    await transaction.insert(customers).values({
      id: customerId,
      companyId: context.companyId,
      branchId: context.branchId,
      displayName: input.displayName,
      kind: input.kind,
      phone: input.phone ?? null,
      email: input.email ?? null,
      createdBy: actorUserId,
      createdAt: now,
      updatedAt: now,
    });
    await transaction.insert(customerAccounts).values(
      ["LYD", "USD"].map(currency => ({
        id: nanoid(18),
        companyId: context.companyId,
        branchId: context.branchId,
        customerId,
        currency: currency as "LYD" | "USD",
        createdAt: now,
        updatedAt: now,
      })),
    );
    await transaction.insert(auditEvents).values({
      id: nanoid(18),
      companyId: context.companyId,
      branchId: context.branchId,
      actorUserId,
      action: "customer.created",
      subjectType: "customer",
      subjectId: customerId,
      metadata: { currencies: ["LYD", "USD"], kind: input.kind },
      occurredAt: now,
    });
  });

  const [createdCustomer] = await database.select().from(customers).where(eq(customers.id, customerId)).limit(1);
  return createdCustomer;
}

export async function listCatalog(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const categories = await database.select().from(serviceCategories).where(and(eq(serviceCategories.companyId, context.companyId), eq(serviceCategories.isActive, true))).orderBy(serviceCategories.name);
  const products = await database.select({ id: serviceProducts.id, categoryId: serviceProducts.categoryId, name: serviceProducts.name, sku: serviceProducts.sku, costCurrency: serviceProducts.costCurrency, costPrice: serviceProducts.costPrice, sellPriceLyd: serviceProducts.sellPriceLyd, minSellPriceLyd: serviceProducts.minSellPriceLyd, isActive: serviceProducts.isActive }).from(serviceProducts).where(and(eq(serviceProducts.companyId, context.companyId), eq(serviceProducts.isActive, true))).orderBy(serviceProducts.name);
  return { categories, products };
}

export async function createCategory(input: CategoryCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(serviceCategories).values({ id, companyId: context.companyId, branchId: context.branchId, name: input.name, code: input.code, isActive: true });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "catalog.category.created", subjectType: "service_category", subjectId: id, metadata: { code: input.code } });
  });
  return { id };
}

export async function createProduct(input: ProductCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [category] = await database.select({ id: serviceCategories.id }).from(serviceCategories).where(and(eq(serviceCategories.id, input.categoryId), eq(serviceCategories.companyId, context.companyId), eq(serviceCategories.isActive, true))).limit(1);
  if (!category) throw new Error("تصنيف المنتج غير موجود في المؤسسة النشطة.");
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(serviceProducts).values({ id, companyId: context.companyId, branchId: context.branchId, categoryId: category.id, name: input.name, sku: input.sku, costCurrency: input.costCurrency, costPrice: input.costPrice, sellPriceLyd: input.sellPriceLyd, minSellPriceLyd: input.minSellPriceLyd, createdBy: actorUserId });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "catalog.product.created", subjectType: "service_product", subjectId: id, metadata: { sku: input.sku, costCurrency: input.costCurrency } });
  });
  return { id };
}

export async function listExchangeRates(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select().from(exchangeRates).where(eq(exchangeRates.companyId, context.companyId)).orderBy(desc(exchangeRates.effectiveAt));
}

export async function listChartAccounts(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select({ id: chartAccounts.id, code: chartAccounts.code, nameAr: chartAccounts.nameAr, category: chartAccounts.category, normalBalance: chartAccounts.normalBalance, isPostable: chartAccounts.isPostable, isActive: chartAccounts.isActive }).from(chartAccounts).where(eq(chartAccounts.companyId, context.companyId)).orderBy(chartAccounts.code);
}

export async function importChartAccounts(input: ChartAccountImportInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.transaction(async transaction => {
    const created: string[] = [];
    const updated: string[] = [];
    for (const row of input.rows) {
      const [existing] = await transaction.select().from(chartAccounts).where(and(eq(chartAccounts.companyId, context.companyId), eq(chartAccounts.code, row.code))).limit(1);
      if (!existing) {
        await transaction.insert(chartAccounts).values({ id: nanoid(18), companyId: context.companyId, ...row, createdBy: actorUserId });
        created.push(row.code);
        continue;
      }
      const [usedLine] = await transaction.select({ id: journalLines.id }).from(journalLines).where(eq(journalLines.accountId, existing.id)).limit(1);
      if (usedLine && existing.normalBalance !== row.normalBalance) throw new Error(`لا يمكن تغيير طبيعة الحساب ${row.code} بعد ربطه بقيود مرحلة.`);
      await transaction.update(chartAccounts).set({ nameAr: row.nameAr, category: row.category, isPostable: row.isPostable, isActive: row.isActive, normalBalance: row.normalBalance }).where(eq(chartAccounts.id, existing.id));
      updated.push(row.code);
    }
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "accounting.chart.imported", subjectType: "chart_account", subjectId: "batch", metadata: { created, updated } });
    return { created, updated };
  });
}

export async function createExchangeRate(input: ExchangeRateCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [previous] = await database.select().from(exchangeRates).where(eq(exchangeRates.companyId, context.companyId)).orderBy(desc(exchangeRates.effectiveAt)).limit(1);
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(exchangeRates).values({ id, companyId: context.companyId, buyRateLyd: input.buyRateLyd, sellRateLyd: input.sellRateLyd, effectiveAt: input.effectiveAt, note: input.note ?? null, createdBy: actorUserId });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "fx.rate.created", subjectType: "exchange_rate", subjectId: id, metadata: { previous: previous ? { buyRateLyd: previous.buyRateLyd, sellRateLyd: previous.sellRateLyd, effectiveAt: previous.effectiveAt } : null, next: { buyRateLyd: input.buyRateLyd, sellRateLyd: input.sellRateLyd, effectiveAt: input.effectiveAt } } });
  });
  return { id };
}

export async function getTaxSettings(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [settings] = await database.select().from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  return settings ?? { companyId: context.companyId, enableTax: false, defaultTaxRate: "0.00", taxNumber: null, updatedBy: null, updatedAt: null };
}

export async function updateTaxSettings(input: TaxSettingsUpdateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [previous] = await database.select().from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  await database.transaction(async transaction => {
    await transaction.insert(companySettings).values({ companyId: context.companyId, enableTax: input.enableTax, defaultTaxRate: input.defaultTaxRate, taxNumber: input.taxNumber ?? null, updatedBy: actorUserId }).onDuplicateKeyUpdate({ set: { enableTax: input.enableTax, defaultTaxRate: input.defaultTaxRate, taxNumber: input.taxNumber ?? null, updatedBy: actorUserId } });
    const [taxPayable] = await transaction.select({ code: chartAccounts.code }).from(chartAccounts).where(and(eq(chartAccounts.companyId, context.companyId), eq(chartAccounts.code, TAX_PAYABLE_ACCOUNT.code))).limit(1);
    if (shouldProvisionTaxPayableAccount(input.enableTax, taxPayable?.code)) await transaction.insert(chartAccounts).values({ id: nanoid(18), companyId: context.companyId, ...TAX_PAYABLE_ACCOUNT, isPostable: true, isActive: true, createdBy: actorUserId });
    if (input.enableTax && taxPayable?.code === TAX_PAYABLE_ACCOUNT.code) await transaction.update(chartAccounts).set({ isActive: true }).where(and(eq(chartAccounts.companyId, context.companyId), eq(chartAccounts.code, TAX_PAYABLE_ACCOUNT.code)));
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "tax_settings_updated", subjectType: "company_settings", subjectId: context.companyId, metadata: { before: previous ? { enableTax: previous.enableTax, defaultTaxRate: previous.defaultTaxRate, taxNumber: previous.taxNumber } : null, after: { enableTax: input.enableTax, defaultTaxRate: input.defaultTaxRate, taxNumber: input.taxNumber ?? null }, reason: input.reason } });
  });
  return getTaxSettings(context);
}

export async function listTaxSettingsAudit(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select({ id: auditEvents.id, actorName: users.name, metadata: auditEvents.metadata, occurredAt: auditEvents.occurredAt }).from(auditEvents).innerJoin(users, eq(auditEvents.actorUserId, users.id)).where(and(eq(auditEvents.companyId, context.companyId), eq(auditEvents.branchId, context.branchId), eq(auditEvents.action, "tax_settings_updated"))).orderBy(desc(auditEvents.occurredAt));
}

export async function getInvoiceGovernance(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [settings] = await database.select({ enableStrictShiftLock: companySettings.enableStrictShiftLock, requireCancelReason: companySettings.requireCancelReason }).from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  return settings ?? { enableStrictShiftLock: false, requireCancelReason: false };
}

export async function updateInvoiceGovernance(input: InvoiceGovernanceUpdateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const previous = await getInvoiceGovernance(context);
  await database.transaction(async transaction => {
    await transaction.insert(companySettings).values({ companyId: context.companyId, enableStrictShiftLock: input.enableStrictShiftLock, requireCancelReason: input.requireCancelReason, updatedBy: actorUserId }).onDuplicateKeyUpdate({ set: { enableStrictShiftLock: input.enableStrictShiftLock, requireCancelReason: input.requireCancelReason, updatedBy: actorUserId } });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "invoice_governance_updated", subjectType: "company_settings", subjectId: context.companyId, metadata: { before: previous, after: { enableStrictShiftLock: input.enableStrictShiftLock, requireCancelReason: input.requireCancelReason }, reason: input.reason } });
  });
  return getInvoiceGovernance(context);
}

export async function getCompanyBranding(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [settings] = await database.select().from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  return settings ?? { companyId: context.companyId, logoUrl: null, headerTitle: null, phonePrimary: null, phoneSecondary: null, addressLine: null, returnPolicy: null, footerNote: null, socialLinks: {}, partnerBrands: [] };
}

export async function updateCompanyBranding(input: CompanyBrandingUpdateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [previous] = await database.select().from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  const next = { logoUrl: input.logoUrl || null, headerTitle: input.headerTitle || null, phonePrimary: input.phonePrimary || null, phoneSecondary: input.phoneSecondary || null, addressLine: input.addressLine || null, returnPolicy: input.returnPolicy || null, footerNote: input.footerNote || null, socialLinks: input.socialLinks, partnerBrands: input.partnerBrands };
  await database.transaction(async transaction => {
    await transaction.insert(companySettings).values({ companyId: context.companyId, ...next, updatedBy: actorUserId }).onDuplicateKeyUpdate({ set: { ...next, updatedBy: actorUserId } });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "company_branding_updated", subjectType: "company_settings", subjectId: context.companyId, metadata: { before: previous ? { logoUrl: previous.logoUrl, headerTitle: previous.headerTitle, socialLinks: previous.socialLinks, partnerBrands: previous.partnerBrands } : null, after: next, reason: input.reason } });
  });
  return getCompanyBranding(context);
}

export async function listTreasuries(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select().from(treasuries).where(and(eq(treasuries.companyId, context.companyId), eq(treasuries.branchId, context.branchId), eq(treasuries.status, "active"))).orderBy(treasuries.kind, treasuries.displayName);
}

export async function createTreasury(input: TreasuryCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(treasuries).values({ id, companyId: context.companyId, branchId: context.branchId, code: input.code, displayName: input.displayName, kind: input.kind, createdBy: actorUserId });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "treasury.created", subjectType: "treasury", subjectId: id, metadata: { code: input.code, kind: input.kind } });
  });
  return { id };
}

async function getCashShiftTotals(shiftId: string, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [sales] = await database.select({ amount: sql<string>`coalesce(sum(${invoicePayments.amountLyd}), 0)` }).from(invoicePayments).innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id)).where(and(eq(invoices.id, invoicePayments.invoiceId), eq(invoices.companyId, context.companyId), eq(invoices.branchId, context.branchId), eq(invoices.shiftId, shiftId), eq(invoices.status, "posted"), eq(invoicePayments.paymentMethod, "cash")));
  const [moves] = await database.select({ cashIn: sql<string>`coalesce(sum(case when ${posCashMoves.type} = 'cash_in' then ${posCashMoves.amountLyd} else 0 end), 0)`, cashOut: sql<string>`coalesce(sum(case when ${posCashMoves.type} = 'cash_out' then ${posCashMoves.amountLyd} else 0 end), 0)` }).from(posCashMoves).where(and(eq(posCashMoves.companyId, context.companyId), eq(posCashMoves.branchId, context.branchId), eq(posCashMoves.shiftId, shiftId)));
  return { cashSalesLyd: String(sales?.amount ?? "0.000"), cashRefundsLyd: "0.000", cashInLyd: String(moves?.cashIn ?? "0.000"), cashOutLyd: String(moves?.cashOut ?? "0.000") };
}

export async function listShifts(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select({ id: shifts.id, treasuryId: shifts.treasuryId, treasuryName: treasuries.displayName, cashierUserId: shifts.cashierUserId, status: shifts.status, openedAt: shifts.openedAt, closedAt: shifts.closedAt, openingCashLyd: shifts.openingCashLyd, expectedCashLyd: shifts.expectedCashLyd, closingCountedCashLyd: shifts.closingCountedCashLyd, varianceLyd: shifts.varianceLyd, sweepAmountLyd: shifts.sweepAmountLyd, retainedFloatLyd: shifts.retainedFloatLyd, varianceReasonCategory: shifts.varianceReasonCategory, varianceNotes: shifts.varianceNotes }).from(shifts).innerJoin(treasuries, eq(shifts.treasuryId, treasuries.id)).where(and(eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId))).orderBy(desc(shifts.openedAt));
}

export async function getCurrentShift(actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [shift] = await database.select({ id: shifts.id, treasuryId: shifts.treasuryId, treasuryName: treasuries.displayName, status: shifts.status, openedAt: shifts.openedAt, openingCashLyd: shifts.openingCashLyd }).from(shifts).innerJoin(treasuries, eq(shifts.treasuryId, treasuries.id)).where(and(eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId), eq(shifts.cashierUserId, actorUserId), eq(shifts.status, "open"))).limit(1);
  if (!shift) return null;
  const totals = await getCashShiftTotals(shift.id, context);
  const reconciliation = reconcileShiftCash({ openingCashLyd: shift.openingCashLyd, ...totals, countedCashLyd: "0.000" });
  return { ...shift, expectedCashLyd: reconciliation.expectedCashLyd };
}

export async function openShift(input: ShiftOpenInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [openShift] = await database.select({ id: shifts.id }).from(shifts).where(and(eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId), eq(shifts.cashierUserId, actorUserId), eq(shifts.status, "open"))).limit(1);
  assertCanOpenShift(Boolean(openShift), input.openingCashLyd);
  const [treasury] = await database.select({ id: treasuries.id }).from(treasuries).where(and(eq(treasuries.id, input.treasuryId), eq(treasuries.companyId, context.companyId), eq(treasuries.branchId, context.branchId), eq(treasuries.kind, "cash_drawer"), eq(treasuries.status, "active"))).limit(1);
  if (!treasury) throw new Error("خزينة درج الكاشير غير متاحة ضمن الفرع النشط.");
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(shifts).values({ id, companyId: context.companyId, branchId: context.branchId, treasuryId: treasury.id, cashierUserId: actorUserId, openingCashLyd: input.openingCashLyd, expectedCashLyd: input.openingCashLyd });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "treasury.shift.opened", subjectType: "shift", subjectId: id, metadata: { treasuryId: treasury.id, openingCashLyd: input.openingCashLyd } });
  });
  return { id };
}

export async function createCashMove(input: CashMoveCreateInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [shift] = await database.select({ id: shifts.id, status: shifts.status }).from(shifts).where(and(eq(shifts.id, input.shiftId), eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId))).limit(1);
  if (!shift || shift.status !== "open") throw new Error("لا يمكن تسجيل حركة نقدية إلا على وردية مفتوحة ضمن الفرع النشط.");
  const id = nanoid(18);
  await database.transaction(async transaction => {
    await transaction.insert(posCashMoves).values({ id, companyId: context.companyId, branchId: context.branchId, shiftId: shift.id, userId: actorUserId, type: input.type, amountLyd: input.amountLyd, reasonCategory: input.reasonCategory, notes: input.notes, referenceNo: input.referenceNo ?? null });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: `treasury.cash.${input.type}`, subjectType: "pos_cash_move", subjectId: id, metadata: { shiftId: shift.id, amountLyd: input.amountLyd, reasonCategory: input.reasonCategory, referenceNo: input.referenceNo ?? null } });
  });
  return { id };
}

export async function closeShift(input: ShiftCloseInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const [shift] = await database.select().from(shifts).where(and(eq(shifts.id, input.shiftId), eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId))).limit(1);
  if (!shift || shift.status !== "open") throw new Error("الوردية غير متاحة للإقفال.");
  const totals = await getCashShiftTotals(shift.id, context);
  const reconciliation = reconcileShiftCash({ openingCashLyd: shift.openingCashLyd, ...totals, countedCashLyd: input.countedCashLyd });
  const sweep = calculateCashSweep({ countedCashLyd: input.countedCashLyd, policy: input.sweepPolicy, retainedFloatLyd: input.retainedFloatLyd, customSweepLyd: input.customSweepLyd, varianceLyd: reconciliation.varianceLyd, varianceReason: input.varianceReasonCategory, varianceNotes: input.varianceNotes });
  const [mainVault] = await database.select({ id: treasuries.id }).from(treasuries).where(and(eq(treasuries.companyId, context.companyId), eq(treasuries.branchId, context.branchId), eq(treasuries.kind, "main_vault"), eq(treasuries.status, "active"))).limit(1);
  if (sweep.sweepAmountLyd !== "0.000" && !mainVault) throw new Error("إقفال الوردية مع ترحيل نقدي يتطلب خزينة رئيسية نشطة في الفرع.");
  await database.transaction(async transaction => {
    const accountRows = await transaction.select({ id: chartAccounts.id, code: chartAccounts.code }).from(chartAccounts).where(and(eq(chartAccounts.companyId, context.companyId), inArray(chartAccounts.code, ["1101", "1102", "4002", "5002"])));
    const accounts = new Map(accountRows.map(account => [account.code, account.id]));
    const accountId = (code: string) => {
      const id = accounts.get(code);
      if (!id) throw new Error(`الحساب النظامي ${code} غير متاح للمؤسسة.`);
      return id;
    };
    const writeEntry = async (sourceType: string, lines: Array<{ accountCode: string; debitLyd: string; creditLyd: string }>, description: string) => {
      validateBalancedJournal(lines);
      const entryId = nanoid(18);
      await transaction.insert(journalEntries).values({ id: entryId, companyId: context.companyId, branchId: context.branchId, sourceType, sourceId: shift.id, description, createdBy: actorUserId });
      await transaction.insert(journalLines).values(lines.map(line => ({ id: nanoid(18), journalEntryId: entryId, accountId: accountId(line.accountCode), debitLyd: line.debitLyd, creditLyd: line.creditLyd, memo: description })));
    };
    if (reconciliation.varianceLyd !== "0.000") {
      const negative = reconciliation.varianceLyd.startsWith("-");
      const amount = negative ? reconciliation.varianceLyd.slice(1) : reconciliation.varianceLyd;
      await writeEntry("shift_variance", negative ? [{ accountCode: "5002", debitLyd: amount, creditLyd: "0.000" }, { accountCode: "1102", debitLyd: "0.000", creditLyd: amount }] : [{ accountCode: "1102", debitLyd: amount, creditLyd: "0.000" }, { accountCode: "4002", debitLyd: "0.000", creditLyd: amount }], "تسوية فرق نقدي للوردية");
    }
    if (sweep.sweepAmountLyd !== "0.000") await writeEntry("shift_cash_sweep", [{ accountCode: "1101", debitLyd: sweep.sweepAmountLyd, creditLyd: "0.000" }, { accountCode: "1102", debitLyd: "0.000", creditLyd: sweep.sweepAmountLyd }], "ترحيل سيولة من درج الكاشير إلى الخزينة الرئيسية");
    await transaction.update(shifts).set({ status: "closed", closedAt: new Date(), expectedCashLyd: reconciliation.expectedCashLyd, closingCountedCashLyd: reconciliation.countedCashLyd, varianceLyd: reconciliation.varianceLyd, sweepAmountLyd: sweep.sweepAmountLyd, retainedFloatLyd: sweep.retainedFloatLyd, varianceReasonCategory: input.varianceReasonCategory ?? null, varianceNotes: input.varianceNotes ?? null }).where(eq(shifts.id, shift.id));
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "treasury.shift.closed", subjectType: "shift", subjectId: shift.id, metadata: { totals, reconciliation, sweep, varianceReasonCategory: input.varianceReasonCategory ?? null, varianceNotes: input.varianceNotes ?? null, mainVaultId: mainVault?.id ?? null } });
  });
  return { shiftId: shift.id, reconciliation, sweep };
}

export async function postPosInvoice(input: PosInvoicePostInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const now = new Date();
  const [customer] = input.customerId ? await database.select().from(customers).where(and(eq(customers.id, input.customerId), eq(customers.companyId, context.companyId), eq(customers.branchId, context.branchId), eq(customers.status, "active"))).limit(1) : [];
  if (input.customerId && !customer) throw new Error("العميل المحدد غير متاح ضمن الفرع النشط.");
  const productIds = Array.from(new Set(input.items.map(item => item.productId)));
  const products = await database.select().from(serviceProducts).where(and(eq(serviceProducts.companyId, context.companyId), eq(serviceProducts.isActive, true), inArray(serviceProducts.id, productIds)));
  if (products.length !== productIds.length) throw new Error("أحد منتجات الفاتورة غير متاح ضمن كتالوج المؤسسة.");
  const [settings] = await database.select().from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
  const needsUsdRate = products.some(product => product.costCurrency === "USD");
  const [latestRate] = needsUsdRate ? await database.select().from(exchangeRates).where(eq(exchangeRates.companyId, context.companyId)).orderBy(desc(exchangeRates.effectiveAt)).limit(1) : [];
  if (needsUsdRate && !latestRate) throw new Error("اعتماد فاتورة تضم تكلفة بالدولار يتطلب سعر صرف يدوي فعالاً.");
  const canOverridePrice = context.permissions.includes("pos.price.override");
  const hasDiscount = input.items.some(item => {
    const product = products.find(candidate => candidate.id === item.productId);
    return Boolean(product && item.appliedUnitPriceLyd && item.appliedUnitPriceLyd !== product.sellPriceLyd);
  });
  if (hasDiscount && !context.permissions.includes("pos.discount.apply")) throw new Error("تعديل سعر البيع يتطلب صلاحية تطبيق الخصم.");
  const exchangeRateLyd = latestRate?.sellRateLyd ?? "1.000000";
  const posting = buildPostableInvoice({ products, lines: input.items, exchangeRateLyd, taxEnabled: settings?.enableTax ?? false, taxRatePercent: settings?.defaultTaxRate ?? "0.00", canOverridePrice });
  const creditMillis = input.payments.filter(payment => payment.method === "credit_debt").reduce((sum, payment) => sum + lydToMillis(payment.amountLyd), 0);
  const creditAvailableLyd = customer ? millisToLyd(Math.max(0, lydToMillis(customer.creditLimitLyd) - lydToMillis(customer.creditOutstandingLyd))) : "0.000";
  const creditTermsDays = input.creditTermsDays ?? 30;
  if (creditMillis > 0 && creditTermsDays !== 30 && (!context.permissions.includes("pos.credit.set_terms") || !input.creditTermsReason?.trim())) throw new Error("تعديل أجل البيع الائتماني يتطلب صلاحية وسبباً موثقاً.");
  const dueDate = creditMillis > 0 ? calculateCreditDueDate(now, creditTermsDays) : undefined;
  validateSplitPayment(posting.totalWithTaxLyd, input.payments.map(payment => ({ method: payment.method, amountLyd: payment.amountLyd, referenceNo: payment.referenceNo, creditDueAt: payment.method === "credit_debt" ? dueDate : undefined })), { hasRegisteredCustomer: Boolean(customer), creditAvailableLyd, hasCreditOverride: context.permissions.includes("customers.credit.override"), creditOverrideReason: context.permissions.includes("customers.credit.override") ? "صلاحية تجاوز ائتماني" : undefined });
  const cashMillis = input.payments.filter(payment => payment.method === "cash").reduce((sum, payment) => sum + lydToMillis(payment.amountLyd), 0);
  const [cashShift] = await database.select({ id: shifts.id, status: shifts.status, treasuryId: shifts.treasuryId }).from(shifts).where(and(eq(shifts.companyId, context.companyId), eq(shifts.branchId, context.branchId), eq(shifts.cashierUserId, actorUserId), eq(shifts.status, "open"))).limit(1);
  assertCashPaymentShift({ cashAmountLyd: millisToLyd(cashMillis), shift: cashShift ?? null });
  if (cashMillis > 0 && !cashShift?.treasuryId) throw new Error("الدفع النقدي يتطلب خزينة درج كاشير محددة.");
  const fiscalYear = now.getUTCFullYear();
  const invoiceId = nanoid(18);
  return database.transaction(async transaction => {
    await transaction.execute(sql`INSERT INTO invoice_sequences (companyId, fiscalYear, lastNumber) VALUES (${context.companyId}, ${fiscalYear}, 1) ON DUPLICATE KEY UPDATE lastNumber = lastNumber + 1`);
    const [sequence] = await transaction.select().from(invoiceSequences).where(and(eq(invoiceSequences.companyId, context.companyId), eq(invoiceSequences.fiscalYear, fiscalYear))).limit(1).for("update");
    if (!sequence) throw new Error("تعذر حجز تسلسل الفاتورة.");
    const invoiceNumber = formatInvoiceNumber(fiscalYear, sequence.lastNumber);
    await transaction.insert(invoices).values({ id: invoiceId, companyId: context.companyId, branchId: context.branchId, shiftId: cashMillis > 0 ? cashShift!.id : null, customerId: customer?.id ?? null, invoiceNumber, status: "posted", totalBeforeDiscountLyd: posting.totalBeforeDiscountLyd, totalDiscountLyd: posting.totalDiscountLyd, totalLyd: posting.totalWithTaxLyd, totalCostLyd: posting.totalCostLyd, totalPaidLyd: posting.totalWithTaxLyd, totalCreditLyd: millisToLyd(creditMillis), taxEnabledSnapshot: posting.taxEnabledSnapshot, taxRateSnapshot: posting.taxRateSnapshot, taxAmountLyd: posting.taxAmountLyd, exchangeRateLyd, dueDate: dueDate ?? null, creditTermsDays, postedAt: now, createdBy: actorUserId });
    await transaction.insert(invoiceItems).values(posting.items.map(item => ({ id: nanoid(18), invoiceId, productId: item.product.id, productNameSnapshot: item.product.name, skuSnapshot: item.product.sku, quantity: item.line.quantity, costCurrencySnapshot: item.product.costCurrency, unitCostSourceSnapshot: item.product.costPrice, unitCostUsd: item.snapshot.unitCostUsd, costExchangeRateLyd: item.snapshot.exchangeRateLyd, unitCostLyd: item.snapshot.unitCostLyd, standardUnitPriceLyd: item.product.sellPriceLyd, minUnitPriceLyd: item.product.minSellPriceLyd, appliedUnitPriceLyd: item.appliedUnitPriceLyd, discountLyd: item.price.discountLyd, lineTotalLyd: item.price.lineTotalLyd, pricingOverrideReason: item.line.priceOverrideReason ?? null, pricingOverrideBy: item.line.priceOverrideReason ? actorUserId : null })));
    await transaction.insert(invoicePayments).values(input.payments.map(payment => ({ id: nanoid(18), invoiceId, companyId: context.companyId, branchId: context.branchId, paymentMethod: payment.method, amountLyd: payment.amountLyd, treasuryId: payment.method === "cash" ? cashShift!.treasuryId : null, referenceNo: payment.referenceNo ?? null, creditDueAt: payment.method === "credit_debt" ? dueDate : null, createdBy: actorUserId })));
    const accountCodes = ["1102", "1103", "1104", "1201", "2101", "2301", "4001", "5001"];
    const accounts = await transaction.select({ id: chartAccounts.id, code: chartAccounts.code }).from(chartAccounts).where(and(eq(chartAccounts.companyId, context.companyId), inArray(chartAccounts.code, accountCodes)));
    const accountByCode = new Map(accounts.map(account => [account.code, account.id]));
    const accountId = (code: string) => { const id = accountByCode.get(code); if (!id) throw new Error(`الحساب النظامي ${code} غير متاح للمؤسسة.`); return id; };
    const { revenue: revenueLines, cogs: cogsLines } = buildInvoiceJournalLines({ payments: input.payments, totalBeforeTaxLyd: posting.totalBeforeTaxLyd, taxAmountLyd: posting.taxAmountLyd, totalCostLyd: posting.totalCostLyd });
    const writeJournal = async (sourceType: string, description: string, lines: Array<{ accountCode: string; debitLyd: string; creditLyd: string }>) => { const entryId = nanoid(18); await transaction.insert(journalEntries).values({ id: entryId, companyId: context.companyId, branchId: context.branchId, sourceType, sourceId: invoiceId, description, createdBy: actorUserId }); await transaction.insert(journalLines).values(lines.map(line => ({ id: nanoid(18), journalEntryId: entryId, accountId: accountId(line.accountCode), debitLyd: line.debitLyd, creditLyd: line.creditLyd, memo: description }))); };
    await writeJournal("invoice_revenue", `إيراد الفاتورة ${invoiceNumber}`, revenueLines);
    await writeJournal("invoice_cogs", `تكلفة الفاتورة ${invoiceNumber}`, cogsLines);
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "pos.invoice.posted", subjectType: "invoice", subjectId: invoiceId, metadata: { invoiceNumber, paymentMethods: input.payments.map(payment => payment.method), totalLyd: posting.totalWithTaxLyd, shiftId: cashMillis > 0 ? cashShift!.id : null, exchangeRateLyd, creditTermsDays: creditMillis > 0 ? creditTermsDays : null, creditTermsReason: creditMillis > 0 ? input.creditTermsReason?.trim() || null : null } });
    return { invoiceId, invoiceNumber, totalLyd: posting.totalWithTaxLyd, payments: input.payments, items: posting.items.map(item => ({ name: item.product.name, quantity: item.line.quantity, lineTotalLyd: item.price.lineTotalLyd })), taxAmountLyd: posting.taxAmountLyd, dueDate: dueDate ?? null };
  });
}

export async function cancelPostedInvoice(input: InvoiceCancelInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const now = new Date();
  return database.transaction(async transaction => {
    const [invoice] = await transaction.select().from(invoices).where(and(eq(invoices.id, input.invoiceId), eq(invoices.companyId, context.companyId), eq(invoices.branchId, context.branchId))).limit(1).for("update");
    if (!invoice) throw new Error("الفاتورة المطلوبة غير متاحة ضمن الفرع النشط.");
    assertInvoiceTransition(invoice.status, "cancelled");
    const [settings] = await transaction.select({ requireCancelReason: companySettings.requireCancelReason, enableStrictShiftLock: companySettings.enableStrictShiftLock }).from(companySettings).where(eq(companySettings.companyId, context.companyId)).limit(1);
    const [invoiceShift] = invoice.shiftId ? await transaction.select({ status: shifts.status }).from(shifts).where(eq(shifts.id, invoice.shiftId)).limit(1) : [];
    assertCanCancelInvoice({ isCreator: invoice.createdBy === actorUserId, shiftStatus: invoiceShift?.status, hasEditOthers: context.permissions.includes("pos.invoice.edit_others"), hasReopenPermission: context.permissions.includes("pos.invoice.reopen") });
    if (requiresCancelReason({ requireCancelReason: settings?.requireCancelReason ?? false, strictShiftLock: settings?.enableStrictShiftLock ?? false, shiftStatus: invoiceShift?.status }) && !input.reason?.trim()) throw new Error("سياسة المؤسسة تتطلب سبباً لإلغاء هذه الفاتورة.");
    const postedEntries = await transaction.select({ entryId: journalEntries.id, description: journalEntries.description }).from(journalEntries).where(and(eq(journalEntries.companyId, context.companyId), eq(journalEntries.branchId, context.branchId), eq(journalEntries.sourceId, invoice.id), inArray(journalEntries.sourceType, ["invoice_revenue", "invoice_cogs"]), eq(journalEntries.status, "posted"))).for("update");
    if (postedEntries.length < 2) throw new Error("قيود الفاتورة الأصلية غير مكتملة ولا يمكن إلغاؤها بأمان.");
    const reversalEntryIds: string[] = [];
    for (const entry of postedEntries) {
      const lines = await transaction.select({ accountId: journalLines.accountId, debitLyd: journalLines.debitLyd, creditLyd: journalLines.creditLyd }).from(journalLines).where(eq(journalLines.journalEntryId, entry.entryId));
      const reversed = reverseJournalLines(lines.map(line => ({ accountCode: line.accountId, debitLyd: line.debitLyd, creditLyd: line.creditLyd })));
      const reversalEntryId = nanoid(18);
      reversalEntryIds.push(reversalEntryId);
      await transaction.insert(journalEntries).values({ id: reversalEntryId, companyId: context.companyId, branchId: context.branchId, sourceType: "invoice_cancellation_reversal", sourceId: invoice.id, description: `قيد عكسي لإلغاء ${invoice.invoiceNumber}`, reversedEntryId: entry.entryId, createdBy: actorUserId, postedAt: now });
      await transaction.insert(journalLines).values(reversed.map((line, index) => ({ id: nanoid(18), journalEntryId: reversalEntryId, accountId: lines[index]!.accountId, debitLyd: line.debitLyd, creditLyd: line.creditLyd, memo: `عكس ${entry.description}` })));
      await transaction.update(journalEntries).set({ status: "reversed", reversedEntryId: reversalEntryId }).where(eq(journalEntries.id, entry.entryId));
    }
    await transaction.update(invoices).set({ status: "cancelled", cancelledAt: now }).where(eq(invoices.id, invoice.id));
    await transaction.insert(invoiceRevisionEvents).values({ id: nanoid(18), invoiceId: invoice.id, companyId: context.companyId, branchId: context.branchId, actorUserId, action: "cancelled", reason: input.reason?.trim() || null, diff: { status: { before: invoice.status, after: "cancelled" }, reversalEntryIds } });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "invoice.cancelled", subjectType: "invoice", subjectId: invoice.id, metadata: { invoiceNumber: invoice.invoiceNumber, reason: input.reason?.trim() || null, reversalEntryIds } });
    return { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, status: "cancelled" as const, reversalEntryIds };
  });
}

export async function reopenPostedInvoice(input: InvoiceReopenInput, actorUserId: number, context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  const now = new Date();
  return database.transaction(async transaction => {
    const [invoice] = await transaction.select().from(invoices).where(and(eq(invoices.id, input.invoiceId), eq(invoices.companyId, context.companyId), eq(invoices.branchId, context.branchId))).limit(1).for("update");
    if (!invoice) throw new Error("الفاتورة المطلوبة غير متاحة ضمن الفرع النشط.");
    assertInvoiceTransition(invoice.status, "modifying");
    const [invoiceShift] = invoice.shiftId ? await transaction.select({ status: shifts.status }).from(shifts).where(eq(shifts.id, invoice.shiftId)).limit(1) : [];
    const permitted = canReopenInvoice({ isCreator: invoice.createdBy === actorUserId, shiftIsOpen: invoiceShift?.status !== "closed", hasEditOthers: context.permissions.includes("pos.invoice.edit_others"), hasReopenPermission: context.permissions.includes("pos.invoice.reopen"), reason: input.reason });
    if (!permitted) throw new Error("إعادة فتح هذه الفاتورة تتطلب صلاحية مناسبة أو سبباً موثقاً بعد إقفال الوردية.");
    const postedEntries = await transaction.select({ entryId: journalEntries.id, description: journalEntries.description }).from(journalEntries).where(and(eq(journalEntries.companyId, context.companyId), eq(journalEntries.branchId, context.branchId), eq(journalEntries.sourceId, invoice.id), inArray(journalEntries.sourceType, ["invoice_revenue", "invoice_cogs"]), eq(journalEntries.status, "posted"))).for("update");
    if (postedEntries.length < 2) throw new Error("قيود الفاتورة الأصلية غير مكتملة ولا يمكن إعادة فتحها بأمان.");
    const reversalEntryIds: string[] = [];
    for (const entry of postedEntries) {
      const lines = await transaction.select({ accountId: journalLines.accountId, debitLyd: journalLines.debitLyd, creditLyd: journalLines.creditLyd }).from(journalLines).where(eq(journalLines.journalEntryId, entry.entryId));
      const reversed = reverseJournalLines(lines.map(line => ({ accountCode: line.accountId, debitLyd: line.debitLyd, creditLyd: line.creditLyd })));
      const reversalEntryId = nanoid(18);
      reversalEntryIds.push(reversalEntryId);
      await transaction.insert(journalEntries).values({ id: reversalEntryId, companyId: context.companyId, branchId: context.branchId, sourceType: "invoice_reopen_reversal", sourceId: invoice.id, description: `عكس مؤقت لإعادة فتح ${invoice.invoiceNumber}`, reversedEntryId: entry.entryId, createdBy: actorUserId, postedAt: now });
      await transaction.insert(journalLines).values(reversed.map((line, index) => ({ id: nanoid(18), journalEntryId: reversalEntryId, accountId: lines[index]!.accountId, debitLyd: line.debitLyd, creditLyd: line.creditLyd, memo: `عكس مؤقت ${entry.description}` })));
      await transaction.update(journalEntries).set({ status: "reversed", reversedEntryId: reversalEntryId }).where(eq(journalEntries.id, entry.entryId));
    }
    await transaction.update(invoices).set({ status: "modifying", reopenedAt: now, reopenedBy: actorUserId, reopenReason: input.reason?.trim() || null }).where(eq(invoices.id, invoice.id));
    await transaction.insert(invoiceRevisionEvents).values({ id: nanoid(18), invoiceId: invoice.id, companyId: context.companyId, branchId: context.branchId, actorUserId, action: "reopened", reason: input.reason?.trim() || null, diff: { status: { before: invoice.status, after: "modifying" }, reversalEntryIds } });
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "invoice.reopened", subjectType: "invoice", subjectId: invoice.id, metadata: { invoiceNumber: invoice.invoiceNumber, reason: input.reason?.trim() || null, reversalEntryIds, shiftStatus: invoiceShift?.status ?? null } });
    return { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, status: "modifying" as const, reversalEntryIds };
  });
}

export async function listRecentInvoices(context: AuthorizationContext) {
  const database = requireDatabase(await getDb());
  return database.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, status: invoices.status, totalLyd: invoices.totalLyd, createdAt: invoices.createdAt, postedAt: invoices.postedAt, customerName: customers.displayName }).from(invoices).leftJoin(customers, eq(invoices.customerId, customers.id)).where(and(eq(invoices.companyId, context.companyId), eq(invoices.branchId, context.branchId))).orderBy(desc(invoices.createdAt)).limit(20);
}
