import type { JournalLineInput } from "./journalRules";
import { validateBalancedJournal } from "./journalRules";

export type InvoicePaymentForJournal = { method: "cash" | "bank_transfer" | "client_wallet" | "credit_debt"; amountLyd: string };

export function buildInvoiceJournalLines(input: { payments: InvoicePaymentForJournal[]; totalBeforeTaxLyd: string; taxAmountLyd: string; totalCostLyd: string }): { revenue: JournalLineInput[]; cogs: JournalLineInput[] } {
  const paymentAccount = { cash: "1102", bank_transfer: "1104", client_wallet: "2101", credit_debt: "1201" } as const;
  const revenue: JournalLineInput[] = input.payments.map(payment => ({ accountCode: paymentAccount[payment.method], debitLyd: payment.method === "client_wallet" ? "0.000" : payment.amountLyd, creditLyd: payment.method === "client_wallet" ? payment.amountLyd : "0.000" }));
  revenue.push({ accountCode: "4001", debitLyd: "0.000", creditLyd: input.totalBeforeTaxLyd });
  if (input.taxAmountLyd !== "0.000") revenue.push({ accountCode: "2301", debitLyd: "0.000", creditLyd: input.taxAmountLyd });
  const cogs: JournalLineInput[] = [{ accountCode: "5001", debitLyd: input.totalCostLyd, creditLyd: "0.000" }, { accountCode: "1103", debitLyd: "0.000", creditLyd: input.totalCostLyd }];
  validateBalancedJournal(revenue);
  validateBalancedJournal(cogs);
  return { revenue, cogs };
}
