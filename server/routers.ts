import { COOKIE_NAME } from "@shared/const";
import { getAuthorizationContext, requirePermission } from "./authorization";
import { cancelPostedInvoice, closeShift, createCashMove, createCategory, createCustomer, createExchangeRate, createProduct, createTreasury, getCompanyBranding, getCurrentShift, getInvoiceGovernance, getTaxSettings, importChartAccounts, listCatalog, listChartAccounts, listCustomers, listExchangeRates, listRecentInvoices, listShifts, listTaxSettingsAudit, listTreasuries, openShift, postPosInvoice, reopenPostedInvoice, updateCompanyBranding, updateInvoiceGovernance, updateTaxSettings } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { customerCreateSchema } from "./customerContracts";
import { createManagedRole, createPermissionOverride, getMembershipManagementData, getRoleManagementData, updateManagedRolePermissions, updateMembershipRoles } from "./authorization";
import { membershipRolesUpdateSchema, permissionOverrideCreateSchema, roleCreateSchema, rolePermissionsUpdateSchema } from "./accessContracts";
import { categoryCreateSchema, productCreateSchema } from "./catalogContracts";
import { exchangeRateCreateSchema } from "./exchangeRateContracts";
import { taxSettingsUpdateSchema } from "./taxSettingsContracts";
import { companyBrandingUpdateSchema } from "./companyBrandingContracts";
import { cashMoveCreateSchema, shiftCloseSchema, shiftOpenSchema, treasuryCreateSchema } from "./treasuryContracts";
import { posInvoicePostSchema } from "./posContracts";
import { invoiceCancelSchema, invoiceReopenSchema } from "./invoiceTransitionContracts";
import { invoiceGovernanceUpdateSchema } from "./invoiceGovernanceContracts";
import { chartAccountImportSchema } from "./chartAccountContracts";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  access: router({
    context: protectedProcedure.query(async ({ ctx }) => {
      const context = await getAuthorizationContext(ctx.user.id);
      if (!context) return { membership: null, permissions: [] as string[] };
      return { membership: { companyId: context.companyId, branchId: context.branchId, revision: context.permissionRevision }, permissions: context.permissions };
    }),
    roles: router({
      catalog: protectedProcedure.query(({ ctx }) => getRoleManagementData(ctx.user.id)),
      create: protectedProcedure.input(roleCreateSchema).mutation(async ({ ctx, input }) => {
        const roleId = await createManagedRole(ctx.user.id, input);
        return { roleId };
      }),
      updatePermissions: protectedProcedure.input(rolePermissionsUpdateSchema).mutation(({ ctx, input }) => updateManagedRolePermissions(ctx.user.id, input)),
    }),
    memberships: router({
      list: protectedProcedure.query(({ ctx }) => getMembershipManagementData(ctx.user.id)),
      updateRoles: protectedProcedure.input(membershipRolesUpdateSchema).mutation(({ ctx, input }) => updateMembershipRoles(ctx.user.id, input)),
      createOverride: protectedProcedure.input(permissionOverrideCreateSchema).mutation(({ ctx, input }) => createPermissionOverride(ctx.user.id, input)),
    }),
  }),
  customers: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const context = await requirePermission(ctx.user.id, "customers.view");
      return listCustomers(context);
    }),
    create: protectedProcedure.input(customerCreateSchema).mutation(async ({ ctx, input }) => {
      const context = await requirePermission(ctx.user.id, "customers.manage");
      return createCustomer(input, ctx.user.id, context);
    }),
  }),
  catalog: router({
    list: protectedProcedure.query(async ({ ctx }) => listCatalog(await requirePermission(ctx.user.id, "catalog.products.view"))),
    createCategory: protectedProcedure.input(categoryCreateSchema).mutation(async ({ ctx, input }) => createCategory(input, ctx.user.id, await requirePermission(ctx.user.id, "catalog.products.manage"))),
    createProduct: protectedProcedure.input(productCreateSchema).mutation(async ({ ctx, input }) => createProduct(input, ctx.user.id, await requirePermission(ctx.user.id, "catalog.products.manage"))),
  }),
  pos: router({
    branding: protectedProcedure.query(async ({ ctx }) => getCompanyBranding(await requirePermission(ctx.user.id, "pos.invoice.create"))),
    checkoutConfig: protectedProcedure.query(async ({ ctx }) => getTaxSettings(await requirePermission(ctx.user.id, "pos.invoice.create"))),
    invoice: router({
      list: protectedProcedure.query(async ({ ctx }) => listRecentInvoices(await requirePermission(ctx.user.id, "pos.invoice.create"))),
      post: protectedProcedure.input(posInvoicePostSchema).mutation(async ({ ctx, input }) => postPosInvoice(input, ctx.user.id, await requirePermission(ctx.user.id, "pos.invoice.post"))),
      // invoices.void هو حد تفويض مالي مستقل؛ وتطبق الخدمة أدناه صلاحيات السياق التشغيلي للمنشئ/الوردية.
      cancel: protectedProcedure.input(invoiceCancelSchema).mutation(async ({ ctx, input }) => cancelPostedInvoice(input, ctx.user.id, await requirePermission(ctx.user.id, "invoices.void"))),
      reopen: protectedProcedure.input(invoiceReopenSchema).mutation(async ({ ctx, input }) => reopenPostedInvoice(input, ctx.user.id, await requirePermission(ctx.user.id, "pos.invoice.create"))),
    }),
  }),
  fx: router({
    listRates: protectedProcedure.query(async ({ ctx }) => listExchangeRates(await requirePermission(ctx.user.id, "fx.rates.override"))),
    createRate: protectedProcedure.input(exchangeRateCreateSchema).mutation(async ({ ctx, input }) => createExchangeRate(input, ctx.user.id, await requirePermission(ctx.user.id, "fx.rates.override"))),
  }),
  accounting: router({
    chartAccounts: protectedProcedure.query(async ({ ctx }) => listChartAccounts(await requirePermission(ctx.user.id, "accounting.chart.view"))),
    importChart: protectedProcedure.input(chartAccountImportSchema).mutation(async ({ ctx, input }) => importChartAccounts(input, ctx.user.id, await requirePermission(ctx.user.id, "accounting.chart.manage"))),
    taxSettings: protectedProcedure.query(async ({ ctx }) => getTaxSettings(await requirePermission(ctx.user.id, "accounting.tax.manage"))),
    taxSettingsAudit: protectedProcedure.query(async ({ ctx }) => listTaxSettingsAudit(await requirePermission(ctx.user.id, "accounting.tax.manage"))),
    updateTaxSettings: protectedProcedure.input(taxSettingsUpdateSchema).mutation(async ({ ctx, input }) => updateTaxSettings(input, ctx.user.id, await requirePermission(ctx.user.id, "accounting.tax.manage"))),
  }),
  treasury: router({
    list: protectedProcedure.query(async ({ ctx }) => listTreasuries(await requirePermission(ctx.user.id, "treasury.view"))),
    create: protectedProcedure.input(treasuryCreateSchema).mutation(async ({ ctx, input }) => createTreasury(input, ctx.user.id, await requirePermission(ctx.user.id, "treasury.manage"))),
    shifts: router({
      list: protectedProcedure.query(async ({ ctx }) => listShifts(await requirePermission(ctx.user.id, "treasury.view"))),
      current: protectedProcedure.query(async ({ ctx }) => getCurrentShift(ctx.user.id, await requirePermission(ctx.user.id, "pos.invoice.create"))),
      open: protectedProcedure.input(shiftOpenSchema).mutation(async ({ ctx, input }) => openShift(input, ctx.user.id, await requirePermission(ctx.user.id, "treasury.shift.open"))),
      close: protectedProcedure.input(shiftCloseSchema).mutation(async ({ ctx, input }) => closeShift(input, ctx.user.id, await requirePermission(ctx.user.id, "treasury.shift.close"))),
    }),
    cashMoves: router({
      create: protectedProcedure.input(cashMoveCreateSchema).mutation(async ({ ctx, input }) => createCashMove(input, ctx.user.id, await requirePermission(ctx.user.id, "treasury.cash.move"))),
    }),
  }),
  settings: router({
    branding: protectedProcedure.query(async ({ ctx }) => getCompanyBranding(await requirePermission(ctx.user.id, "settings.branding.manage"))),
    updateBranding: protectedProcedure.input(companyBrandingUpdateSchema).mutation(async ({ ctx, input }) => updateCompanyBranding(input, ctx.user.id, await requirePermission(ctx.user.id, "settings.branding.manage"))),
    invoiceGovernance: protectedProcedure.query(async ({ ctx }) => getInvoiceGovernance(await requirePermission(ctx.user.id, "settings.invoice_governance.manage"))),
    updateInvoiceGovernance: protectedProcedure.input(invoiceGovernanceUpdateSchema).mutation(async ({ ctx, input }) => updateInvoiceGovernance(input, ctx.user.id, await requirePermission(ctx.user.id, "settings.invoice_governance.manage"))),
  }),
});

export type AppRouter = typeof appRouter;
