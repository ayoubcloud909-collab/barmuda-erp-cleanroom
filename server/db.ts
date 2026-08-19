import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { nanoid } from "nanoid";
import { auditEvents, companySettings, customerAccounts, customers, exchangeRates, InsertUser, serviceCategories, serviceProducts, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import type { AuthorizationContext } from "./authorization";
import type { CustomerCreateInput } from "./customerContracts";
import type { CategoryCreateInput, ProductCreateInput } from "./catalogContracts";
import type { ExchangeRateCreateInput } from "./exchangeRateContracts";
import type { TaxSettingsUpdateInput } from "./taxSettingsContracts";
import type { CompanyBrandingUpdateInput } from "./companyBrandingContracts";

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
    await transaction.insert(auditEvents).values({ id: nanoid(18), companyId: context.companyId, branchId: context.branchId, actorUserId, action: "tax_settings_updated", subjectType: "company_settings", subjectId: context.companyId, metadata: { before: previous ? { enableTax: previous.enableTax, defaultTaxRate: previous.defaultTaxRate, taxNumber: previous.taxNumber } : null, after: { enableTax: input.enableTax, defaultTaxRate: input.defaultTaxRate, taxNumber: input.taxNumber ?? null }, reason: input.reason } });
  });
  return getTaxSettings(context);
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
