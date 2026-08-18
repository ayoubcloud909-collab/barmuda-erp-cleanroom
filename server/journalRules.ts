import { lydToMillis } from "./posRules";

export type JournalLineInput = { accountCode: string; debitLyd: string; creditLyd: string };

export function validateBalancedJournal(lines: JournalLineInput[]): void {
  if (lines.length < 2) throw new Error("القيد المحاسبي يحتاج سطرين على الأقل.");
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    const lineDebit = lydToMillis(line.debitLyd);
    const lineCredit = lydToMillis(line.creditLyd);
    if ((lineDebit === 0 && lineCredit === 0) || (lineDebit > 0 && lineCredit > 0)) throw new Error("كل سطر قيد يجب أن يحمل طرفا واحدا فقط: مدين أو دائن.");
    debit += lineDebit;
    credit += lineCredit;
  }
  if (debit !== credit) throw new Error("القيد المحاسبي غير متزن؛ مجموع المدين يجب أن يساوي مجموع الدائن.");
}

export function reverseJournalLines(lines: JournalLineInput[]): JournalLineInput[] {
  validateBalancedJournal(lines);
  return lines.map(line => ({ accountCode: line.accountCode, debitLyd: line.creditLyd, creditLyd: line.debitLyd }));
}
