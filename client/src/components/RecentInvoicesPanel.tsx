import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { Ban, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const statusLabel = { draft: "مسودة", pending_payment: "بانتظار الدفع", posted: "معتمدة", modifying: "قيد التعديل", cancelled: "ملغاة" } as const;
const statusStyle = { draft: "bg-slate-100 text-slate-700", pending_payment: "bg-amber-50 text-amber-700", posted: "bg-emerald-50 text-emerald-700", modifying: "bg-sky-50 text-sky-700", cancelled: "bg-red-50 text-red-700" } as const;

export function RecentInvoicesPanel() {
  const utils = trpc.useUtils();
  const access = trpc.access.context.useQuery();
  const invoices = trpc.pos.invoice.list.useQuery();
  const canCancel = (access.data?.permissions ?? []).includes("invoices.void");
  const [target, setTarget] = useState<{ id: string; number: string } | null>(null);
  const [reason, setReason] = useState("");
  const cancel = trpc.pos.invoice.cancel.useMutation({ onSuccess: async result => { setTarget(null); setReason(""); toast.success(`تم إلغاء ${result.invoiceNumber} بالقيد العكسي.`); await Promise.all([utils.pos.invoice.list.invalidate(), utils.treasury.shifts.list.invalidate(), utils.treasury.shifts.current.invalidate()]); }, onError: error => toast.error(error.message) });
  return <section className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-sm"><header className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div className="flex items-center gap-2"><FileText className="size-4 text-slate-500" /><h2 className="font-bold text-slate-900">آخر الفواتير</h2></div><span className="text-xs text-slate-500">آخر 20 فاتورة ضمن الفرع</span></header><div className="overflow-x-auto"><table className="min-w-[720px] w-full text-right text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">الرقم</th><th className="px-5 py-3">العميل</th><th className="px-5 py-3">الإجمالي</th><th className="px-5 py-3">الحالة</th><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3"></th></tr></thead><tbody>{invoices.isLoading ? <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-500">جارٍ تحميل الفواتير...</td></tr> : (invoices.data ?? []).length ? invoices.data?.map(invoice => <tr key={invoice.id} className="border-t border-slate-100"><td className="px-5 py-3 font-mono font-semibold text-slate-800" dir="ltr">{invoice.invoiceNumber}</td><td className="px-5 py-3 text-slate-700">{invoice.customerName ?? "عميل عام"}</td><td className="px-5 py-3 font-semibold text-slate-900" dir="ltr">{Number(invoice.totalLyd).toFixed(3)} د.ل</td><td className="px-5 py-3"><Badge className={`border-0 ${statusStyle[invoice.status]}`}>{statusLabel[invoice.status]}</Badge></td><td className="px-5 py-3 text-xs text-slate-500">{new Date(invoice.createdAt).toLocaleString("ar-LY")}</td><td className="px-5 py-3">{canCancel && invoice.status === "posted" ? <Button size="sm" variant="outline" onClick={() => setTarget({ id: invoice.id, number: invoice.invoiceNumber })} className="border-red-200 text-red-700 hover:bg-red-50"><Ban className="size-3.5" />إلغاء</Button> : null}</td></tr>) : <tr><td colSpan={6} className="px-5 py-9 text-center text-slate-500">لا توجد فواتير معتمدة أو مسودات في هذا الفرع بعد.</td></tr>}</tbody></table></div><Dialog open={Boolean(target)} onOpenChange={open => { if (!open) { setTarget(null); setReason(""); } }}><DialogContent dir="rtl" className="max-w-md"><DialogHeader className="text-right"><DialogTitle>إلغاء الفاتورة {target?.number}</DialogTitle></DialogHeader><div className="space-y-2"><Label>سبب الإلغاء</Label><Input value={reason} onChange={event => setReason(event.target.value)} placeholder="قد يكون إلزامياً حسب سياسة المؤسسة" /><p className="text-xs leading-5 text-slate-500">ينشئ النظام قيداً عكسياً كاملاً ويحفظ السبب والفاعل في سجل التدقيق.</p></div><DialogFooter><Button disabled={!target || cancel.isPending} onClick={() => target && cancel.mutate({ invoiceId: target.id, reason: reason || undefined })} className="bg-red-700 text-white hover:bg-red-800">{cancel.isPending ? "جارٍ الإلغاء..." : "تأكيد الإلغاء"}</Button></DialogFooter></DialogContent></Dialog></section>;
}
