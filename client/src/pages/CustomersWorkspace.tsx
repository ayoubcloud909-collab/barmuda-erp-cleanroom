import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import { Building2, CircleAlert, Plus, RefreshCw, UserRound, UsersRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type CustomerKind = "person" | "business";

const kindLabel: Record<CustomerKind, string> = { person: "فرد", business: "جهة أعمال" };

export default function CustomersWorkspace() {
  const utils = trpc.useUtils();
  const customersQuery = trpc.customers.list.useQuery();
  const createCustomer = trpc.customers.create.useMutation({
    onSuccess: async () => {
      await utils.customers.list.invalidate();
      toast.success("تم إنشاء العميل وحسابيه بالعملتين بنجاح.");
    },
    onError: error => toast.error(error.message || "تعذر إنشاء العميل."),
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ displayName: "", kind: "person" as CustomerKind, phone: "", email: "" });

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await createCustomer.mutateAsync(form);
    setForm({ displayName: "", kind: "person", phone: "", email: "" });
    setDialogOpen(false);
  };

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6" dir="rtl">
      <header className="flex flex-col gap-5 rounded-[1.75rem] border border-slate-200/80 bg-white px-6 py-7 shadow-[0_18px_52px_-40px_rgba(15,23,42,0.42)] sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            <UsersRound className="size-6" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.12em] text-slate-500">نواة العملاء</p>
              <Badge className="border-0 bg-teal-50 text-teal-700 hover:bg-teal-50">حسابات LYD وUSD</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">العملاء والحسابات</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">تسجل هذه الوحدة الطرف المتعامل وحساباته الابتدائية فقط. لا تنشئ حركة مالية أو رصيدا متداولا حتى تكتمل عقود دفتر الأستاذ.</p>
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-slate-900 text-white hover:bg-slate-800">
              <Plus className="size-4" />
              إضافة عميل
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg" dir="rtl">
            <DialogHeader className="text-right">
              <DialogTitle>إضافة عميل جديد</DialogTitle>
              <DialogDescription className="leading-6">سينشئ النظام حسابي عميل ابتدائيين بعملتي LYD وUSD بقيمة افتتاحية صفرية، ويسجل حدث تدقيق للعملية.</DialogDescription>
            </DialogHeader>
            <form className="mt-2 grid gap-4" onSubmit={submit}>
              <div className="grid gap-2">
                <Label htmlFor="customer-name">اسم العميل</Label>
                <Input id="customer-name" required minLength={2} value={form.displayName} onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))} placeholder="الاسم كما سيظهر في المستندات" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="customer-kind">نوع العميل</Label>
                <Select value={form.kind} onValueChange={value => setForm(current => ({ ...current, kind: value as CustomerKind }))}>
                  <SelectTrigger id="customer-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="person">فرد</SelectItem>
                    <SelectItem value="business">جهة أعمال</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="customer-phone">الهاتف <span className="text-slate-400">اختياري</span></Label>
                  <Input id="customer-phone" value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value }))} inputMode="tel" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="customer-email">البريد <span className="text-slate-400">اختياري</span></Label>
                  <Input id="customer-email" type="email" value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} dir="ltr" />
                </div>
              </div>
              <Button type="submit" disabled={createCustomer.isPending} className="mt-2 bg-teal-600 text-white hover:bg-teal-700">
                {createCustomer.isPending ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
                حفظ العميل
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </header>

      <Card className="overflow-hidden border-slate-200/80 bg-white shadow-[0_18px_52px_-42px_rgba(15,23,42,0.4)]">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <CardTitle className="text-base text-slate-950">سجل العملاء</CardTitle>
            <CardDescription className="mt-1.5 leading-6">القراءة المباشرة من قاعدة بيانات المشروع الجديدة فقط.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => customersQuery.refetch()} disabled={customersQuery.isFetching} className="border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
            <RefreshCw className={customersQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            تحديث
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {customersQuery.isLoading ? <CustomerLoading /> : null}
          {customersQuery.isError ? <CustomerError onRetry={() => customersQuery.refetch()} /> : null}
          {customersQuery.data && customersQuery.data.length === 0 ? <CustomerEmpty onCreate={() => setDialogOpen(true)} /> : null}
          {customersQuery.data && customersQuery.data.length > 0 ? <CustomerTable customers={customersQuery.data} /> : null}
        </CardContent>
      </Card>
    </section>
  );
}

function CustomerLoading() {
  return <div className="space-y-3 p-6">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-14 w-full" />)}</div>;
}

function CustomerError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-600"><CircleAlert className="size-5" /></div>
      <div><p className="font-bold text-slate-900">تعذر تحميل سجل العملاء</p><p className="mt-1 text-sm leading-6 text-slate-500">تحقق من تهيئة قاعدة بيانات المشروع الجديد ثم أعد المحاولة.</p></div>
      <Button variant="outline" onClick={onRetry} className="border-slate-200">إعادة المحاولة</Button>
    </div>
  );
}

function CustomerEmpty({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700"><UserRound className="size-5" /></div>
      <div><p className="font-bold text-slate-900">لا يوجد عملاء بعد</p><p className="mt-1 max-w-md text-sm leading-6 text-slate-500">ابدأ بإضافة أول عميل إلى قاعدة بيانات النسخة الجديدة. لن تتم قراءة أو استيراد أي بيانات من البيئة السابقة.</p></div>
      <Button onClick={onCreate} className="bg-slate-900 text-white hover:bg-slate-800"><Plus className="size-4" />إضافة أول عميل</Button>
    </div>
  );
}

function CustomerTable({ customers }: { customers: Array<{ id: string; displayName: string; kind: CustomerKind; status: "active" | "archived"; phone: string | null; email: string | null; accountCount: number; createdAt: Date }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-right">
        <thead className="bg-slate-50 text-xs font-semibold text-slate-500"><tr><th className="px-6 py-4">العميل</th><th className="px-6 py-4">النوع</th><th className="px-6 py-4">التواصل</th><th className="px-6 py-4">الحسابات</th><th className="px-6 py-4">تاريخ الإضافة</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {customers.map(customer => (
            <tr key={customer.id} className="transition-colors hover:bg-slate-50/70">
              <td className="px-6 py-4"><p className="font-bold text-slate-900">{customer.displayName}</p><p className="mt-1 text-xs text-slate-500">{customer.status === "active" ? "نشط" : "مؤرشف"}</p></td>
              <td className="px-6 py-4"><Badge variant="outline" className="border-slate-200 bg-white text-slate-600">{kindLabel[customer.kind]}</Badge></td>
              <td className="px-6 py-4 text-sm text-slate-600"><p>{customer.phone || "—"}</p><p className="mt-1 text-xs" dir="ltr">{customer.email || "—"}</p></td>
              <td className="px-6 py-4"><span className="text-sm font-semibold text-slate-800">{customer.accountCount} حسابات</span><p className="mt-1 text-xs text-slate-500">LYD وUSD</p></td>
              <td className="px-6 py-4 text-sm text-slate-500">{new Intl.DateTimeFormat("ar-LY", { dateStyle: "medium" }).format(customer.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
