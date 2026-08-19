import { useAuth } from "@/_core/hooks/useAuth";
import { ThermalReceipt, type ThermalReceiptData } from "@/components/ThermalReceipt";
import { RecentInvoicesPanel } from "@/components/RecentInvoicesPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { Barcode, CreditCard, Minus, PencilLine, Plus, Printer, Search, ShoppingCart, Trash2, UserRound, WalletCards } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type CartLine = { id: string; name: string; price: number; standardPrice: number; minPrice: number; quantity: number; priceOverrideReason?: string };
type PaymentMethod = "cash" | "bank_transfer" | "client_wallet" | "credit_debt";
type Payment = { method: PaymentMethod; amount: string; referenceNo?: string };

const format = (value: number) => `${value.toFixed(3)} د.ل`;
const paymentLabel: Record<PaymentMethod, string> = { cash: "نقداً بالدرج", bank_transfer: "تحويل مصرفي", client_wallet: "محفظة العميل", credit_debt: "بيع آجل" };
const asError = (error: unknown) => error instanceof Error ? error.message : "تعذر اعتماد الفاتورة. تحقق من البيانات والصلاحيات ثم حاول مجدداً.";

export default function PosWorkspace() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const catalog = trpc.catalog.list.useQuery();
  const customers = trpc.customers.list.useQuery();
  const access = trpc.access.context.useQuery();
  const activeShift = trpc.treasury.shifts.current.useQuery();
  const branding = trpc.pos.branding.useQuery();
  const checkoutConfig = trpc.pos.checkoutConfig.useQuery();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState("general");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([{ method: "cash", amount: "" }]);
  const [receipt, setReceipt] = useState<ThermalReceiptData | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [priceForm, setPriceForm] = useState({ value: "", reason: "" });
  const [creditTermsForm, setCreditTermsForm] = useState({ days: "30", reason: "" });
  const searchRef = useRef<HTMLInputElement>(null);
  const products = catalog.data?.products ?? [];
  const permissions = new Set(access.data?.permissions ?? []);
  const canApplyDiscount = permissions.has("pos.discount.apply");
  const canOverridePrice = permissions.has("pos.price.override");
  const canSetCreditTerms = permissions.has("pos.credit.set_terms");
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const taxRate = checkoutConfig.data?.enableTax ? Number(checkoutConfig.data.defaultTaxRate) : 0;
  const taxAmount = Math.round(subtotal * taxRate * 10) / 1000;
  const total = subtotal + taxAmount;
  const paid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const remaining = total - paid;
  const selectedCustomer = customerId === "general" ? undefined : (customers.data ?? []).find(customer => customer.id === customerId);
  const filteredProducts = useMemo(() => products.filter(product => `${product.name} ${product.sku}`.toLowerCase().includes(search.toLowerCase())), [products, search]);
  const editingLine = cart.find(line => line.id === editingId) ?? null;
  const hasCashLine = payments.some(payment => payment.method === "cash" && Number(payment.amount || 0) > 0);
  const hasCreditLine = payments.some(payment => payment.method === "credit_debt" && Number(payment.amount || 0) > 0);

  const postInvoice = trpc.pos.invoice.post.useMutation({
    onSuccess: async result => {
      setReceipt({
        invoiceNumber: result.invoiceNumber,
        issuedAt: new Date().toLocaleString("ar-LY"),
        cashierName: user?.name ?? "",
        customerName: selectedCustomer?.displayName ?? "عميل عام",
        lines: result.items.map(item => ({ name: item.name, quantity: Number(item.quantity), totalLyd: item.lineTotalLyd })),
        totalLyd: result.totalLyd,
        payments: result.payments.map(payment => ({ label: paymentLabel[payment.method], amountLyd: payment.amountLyd })),
        changeLyd: "0.000",
        branding: branding.data ?? undefined,
      });
      setPaymentOpen(false);
      setCart([]);
      setPayments([{ method: "cash", amount: "" }]);
      setCreditTermsForm({ days: "30", reason: "" });
      await Promise.all([utils.treasury.shifts.current.invalidate(), utils.treasury.shifts.list.invalidate()]);
      window.setTimeout(() => { window.print(); searchRef.current?.focus(); }, 150);
      toast.success(`تم اعتماد الفاتورة ${result.invoiceNumber}.`);
    },
    onError: error => toast.error(asError(error)),
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F9" && cart.length && !postInvoice.isPending) { event.preventDefault(); setPaymentOpen(true); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cart.length, postInvoice.isPending]);

  const add = (product: typeof products[number]) => setCart(current => {
    const existing = current.find(line => line.id === product.id);
    if (existing) return current.map(line => line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line);
    return [...current, { id: product.id, name: product.name, price: Number(product.sellPriceLyd), standardPrice: Number(product.sellPriceLyd), minPrice: Number(product.minSellPriceLyd), quantity: 1 }];
  });
  const changeQuantity = (id: string, delta: number) => setCart(current => current.flatMap(line => line.id === id ? (line.quantity + delta > 0 ? [{ ...line, quantity: line.quantity + delta }] : []) : [line]));
  const openPriceEditor = (line: CartLine) => { setEditingId(line.id); setPriceForm({ value: line.price.toFixed(3), reason: line.priceOverrideReason ?? "" }); };
  const savePrice = () => {
    if (!editingLine) return;
    const next = Number(priceForm.value);
    if (!Number.isFinite(next) || next <= 0) return toast.error("أدخل سعراً موجباً وصالحاً.");
    if (next > editingLine.standardPrice) return toast.error("لا يمكن أن يتجاوز السعر المطبق السعر القياسي في الإصدار الأول.");
    if (next !== editingLine.standardPrice && !canApplyDiscount) return toast.error("تعديل السعر يتطلب صلاحية تطبيق الخصم.");
    if (next < editingLine.minPrice && (!canOverridePrice || !priceForm.reason.trim())) return toast.error("السعر الأقل من الحد الأدنى يتطلب صلاحية تجاوز وسبباً موثقاً.");
    setCart(current => current.map(line => line.id === editingLine.id ? { ...line, price: next, priceOverrideReason: next < line.minPrice ? priceForm.reason.trim() : undefined } : line));
    setEditingId(null);
  };
  const complete = () => {
    if (Math.abs(remaining) > 0.0005) return toast.error("يجب أن يطابق مجموع الدفع إجمالي السلة بالدقة الرياضية.");
    if (hasCashLine && !activeShift.data) return toast.error("يتطلب الدفع النقدي فتح وردية وخزينة كاشير أولاً.");
    postInvoice.mutate({
      customerId: customerId === "general" ? undefined : customerId,
      items: cart.map(line => ({ productId: line.id, quantity: line.quantity.toFixed(3), appliedUnitPriceLyd: line.price.toFixed(3), priceOverrideReason: line.priceOverrideReason })),
      payments: payments.map(payment => ({ method: payment.method, amountLyd: payment.amount, referenceNo: payment.referenceNo || undefined })),
      creditTermsDays: hasCreditLine ? Number(creditTermsForm.days) : undefined,
      creditTermsReason: hasCreditLine ? creditTermsForm.reason || undefined : undefined,
    });
  };

  return <section dir="rtl" className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-slate-200 bg-white px-6 py-4 shadow-sm">
      <div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ShoppingCart className="size-5" /></div><div><p className="text-xs font-semibold text-slate-500">نقطة بيع سريعة</p><h1 className="text-lg font-bold text-slate-950">عملية بيع جديدة</h1></div></div>
      <div className="flex flex-wrap gap-2"><Badge className="border-0 bg-teal-50 text-teal-700 hover:bg-teal-50">F9 لإتمام الدفع</Badge><Badge className={activeShift.data ? "border-0 bg-emerald-50 text-emerald-700 hover:bg-emerald-50" : "border-0 bg-amber-50 text-amber-700 hover:bg-amber-50"}>{activeShift.data ? `وردية مفتوحة — ${activeShift.data.treasuryName}` : "الدفع غير النقدي متاح فقط"}</Badge></div>
    </header>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.12fr)_minmax(340px,0.88fr)]">
      <div className="order-2 min-w-0 xl:order-1"><div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm"><div className="relative mb-4"><Search className="pointer-events-none absolute right-3 top-3 size-4 text-slate-400" /><Input ref={searchRef} value={search} onChange={event => setSearch(event.target.value)} className="pr-10" placeholder="ابحث بالاسم أو الباركود أو SKU" autoFocus /></div><div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{catalog.isLoading ? <p className="col-span-full py-16 text-center text-sm text-slate-500">جارٍ تحميل الكتالوج...</p> : filteredProducts.length ? filteredProducts.map(product => <button key={product.id} type="button" onClick={() => add(product)} className="group rounded-2xl border border-slate-200 p-4 text-right transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:bg-teal-50/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><div className="mb-7 flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-teal-100 group-hover:text-teal-700"><Barcode className="size-5" /></div><p className="font-bold text-slate-900">{product.name}</p><p className="mt-1 font-mono text-xs text-slate-500" dir="ltr">{product.sku}</p><div className="mt-4 flex items-center justify-between"><span className="font-bold text-teal-700">{format(Number(product.sellPriceLyd))}</span><Plus className="size-4 text-slate-400" /></div></button>) : <p className="col-span-full rounded-xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-500">لا توجد منتجات مطابقة. أضف منتجات من الكتالوج أولا.</p>}</div></div></div>
      <aside className="order-1 xl:order-2"><div className="sticky top-24 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-[0_18px_50px_-38px_rgba(15,23,42,0.55)]"><div className="border-b border-slate-100 p-4"><Label className="mb-2 block text-xs text-slate-500">العميل</Label><Select value={customerId} onValueChange={setCustomerId}><SelectTrigger><UserRound className="ml-2 size-4 text-slate-400" /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="general">عميل عام — لا يقبل محفظة أو آجلاً</SelectItem>{(customers.data ?? []).map(customer => <SelectItem key={customer.id} value={customer.id}>{customer.displayName}</SelectItem>)}</SelectContent></Select></div><div className="min-h-64 space-y-3 p-4">{cart.length ? cart.map(line => <article key={line.id} className="rounded-xl bg-slate-50 p-3"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-slate-800">{line.name}</p><div className="mt-1 flex items-center gap-2"><span className="text-xs text-slate-500">{format(line.price)} للوحدة</span><button type="button" className="text-xs font-semibold text-teal-700 hover:text-teal-800" onClick={() => openPriceEditor(line)}><PencilLine className="ml-1 inline size-3" />تعديل السعر</button></div>{line.price < line.standardPrice && <p className="mt-1 text-[11px] text-amber-700">سعر معدل {line.price < line.minPrice ? "بتجاوز موثق" : "ضمن الحد المسموح"}</p>}</div><button type="button" onClick={() => setCart(current => current.filter(item => item.id !== line.id))} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" /></button></div><div className="mt-3 flex items-center justify-between"><div className="flex items-center rounded-lg border border-slate-200 bg-white"><button type="button" onClick={() => changeQuantity(line.id, -1)} className="p-1.5"><Minus className="size-3" /></button><span className="min-w-8 text-center text-sm font-bold">{line.quantity}</span><button type="button" onClick={() => changeQuantity(line.id, 1)} className="p-1.5"><Plus className="size-3" /></button></div><span className="font-bold text-slate-900">{format(line.price * line.quantity)}</span></div></article>) : <div className="flex min-h-56 flex-col items-center justify-center text-center"><ShoppingCart className="mb-3 size-7 text-slate-300" /><p className="font-semibold text-slate-700">السلة فارغة</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">اختر منتجا من الكتالوج لبدء البيع.</p></div>}</div><div className="border-t border-slate-100 bg-slate-50/70 p-4"><div className="mb-4 space-y-1"><div className="flex items-end justify-between"><div><p className="text-xs font-semibold text-slate-500">الإجمالي</p><p className="mt-1 text-2xl font-black text-slate-950">{format(total)}</p></div><span className="text-xs text-slate-500">{cart.length} بنود</span></div>{checkoutConfig.data?.enableTax && <p className="text-xs text-slate-500">ضريبة ({taxRate.toFixed(2)}٪): <span dir="ltr">{format(taxAmount)}</span></p>}</div><Dialog open={paymentOpen} onOpenChange={setPaymentOpen}><DialogTrigger asChild><Button disabled={!cart.length} className="w-full bg-teal-700 text-white hover:bg-teal-800"><WalletCards className="size-4" />إتمام الدفع <span className="mr-auto text-xs opacity-70">F9</span></Button></DialogTrigger><DialogContent dir="rtl" className="max-w-xl"><DialogHeader className="text-right"><DialogTitle>الدفع والاعتماد</DialogTitle></DialogHeader><div className="space-y-4"><div className="rounded-2xl bg-slate-50 p-4"><div className="flex justify-between"><span className="text-slate-600">إجمالي الفاتورة</span><strong>{format(total)}</strong></div><div className={`mt-2 flex justify-between text-sm ${Math.abs(remaining) < 0.0005 ? "text-teal-700" : "text-amber-700"}`}><span>{remaining > 0 ? "المتبقي" : "الباقي للعميل"}</span><strong>{format(Math.abs(remaining))}</strong></div></div>{payments.map((payment, index) => <div key={index} className="space-y-2 rounded-xl border border-slate-100 p-3"><div className="grid grid-cols-[1fr_0.8fr_auto] items-end gap-2"><div><Label className="mb-1 block text-xs">الطريقة</Label><Select value={payment.method} onValueChange={method => setPayments(current => current.map((item, position) => position === index ? { ...item, method: method as PaymentMethod, referenceNo: "" } : item))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cash">نقداً</SelectItem><SelectItem value="bank_transfer">تحويل بنكي</SelectItem><SelectItem value="client_wallet" disabled={customerId === "general"}>محفظة العميل</SelectItem><SelectItem value="credit_debt" disabled={customerId === "general"}>بيع آجل</SelectItem></SelectContent></Select></div><div><Label className="mb-1 block text-xs">المبلغ د.ل</Label><Input inputMode="decimal" dir="ltr" value={payment.amount} onChange={event => setPayments(current => current.map((item, position) => position === index ? { ...item, amount: event.target.value } : item))} /></div><Button variant="ghost" size="icon" disabled={payments.length === 1} onClick={() => setPayments(current => current.filter((_, position) => position !== index))}><Trash2 className="size-4" /></Button></div>{payment.method === "bank_transfer" && <div><Label className="mb-1 block text-xs">رقم مرجع التحويل</Label><Input dir="ltr" value={payment.referenceNo ?? ""} onChange={event => setPayments(current => current.map((item, position) => position === index ? { ...item, referenceNo: event.target.value } : item))} /></div>}</div>)}<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setPayments(current => [...current, { method: "cash", amount: "" }])}><Plus className="size-4" />خط دفع</Button>{[10, 20, 50, 100].map(amount => <Button key={amount} variant="outline" onClick={() => setPayments(current => current.map((item, index) => index === 0 ? { ...item, amount: String(amount) } : item))}>{amount}</Button>)}</div><Button disabled={postInvoice.isPending} onClick={complete} className="w-full bg-slate-900 text-white hover:bg-slate-800"><CreditCard className="size-4" />{postInvoice.isPending ? "جارٍ الاعتماد..." : "اعتماد وطباعة الفاتورة"}</Button><p className="text-center text-xs leading-5 text-slate-500">يتحقق الخادم من الرصيد والدفع والوردية قبل حجز رقم الفاتورة وإنشاء القيود.</p></div></DialogContent></Dialog></div></div></aside>
    </div>
    <RecentInvoicesPanel />
    {paymentOpen && hasCreditLine && <section className="fixed bottom-4 left-4 z-[60] w-[min(23rem,calc(100vw-2rem))] rounded-2xl border border-teal-200 bg-white p-4 shadow-2xl"><div className="mb-3"><p className="font-bold text-slate-900">أجل البيع الائتماني</p><p className="mt-1 text-xs leading-5 text-slate-500">المدة الافتراضية 30 يوماً. تعديلها يتطلب صلاحية وسبباً موثقاً.</p></div><div className="grid grid-cols-[0.7fr_1.3fr] gap-2"><div><Label className="mb-1 block text-xs">الأيام</Label><Input dir="ltr" inputMode="numeric" disabled={!canSetCreditTerms} value={creditTermsForm.days} onChange={event => setCreditTermsForm(current => ({ ...current, days: event.target.value }))} /></div><div><Label className="mb-1 block text-xs">سبب التعديل</Label><Input disabled={!canSetCreditTerms} value={creditTermsForm.reason} onChange={event => setCreditTermsForm(current => ({ ...current, reason: event.target.value }))} placeholder={canSetCreditTerms ? "إلزامي عند تغيير المدة" : "30 يوماً افتراضياً"} /></div></div>{!canSetCreditTerms && <p className="mt-2 text-[11px] text-amber-700">لا تملك صلاحية تعديل أجل البيع؛ ستستخدم الفاتورة 30 يوماً.</p>}</section>}
    <Dialog open={editingId !== null} onOpenChange={open => { if (!open) setEditingId(null); }}><DialogContent dir="rtl" className="max-w-md"><DialogHeader className="text-right"><DialogTitle>تعديل سعر البند</DialogTitle></DialogHeader>{editingLine && <><div className="space-y-3"><div className="rounded-xl bg-slate-50 p-3 text-sm"><p>السعر القياسي: <strong dir="ltr">{format(editingLine.standardPrice)}</strong></p><p className="mt-1">الحد الأدنى: <strong dir="ltr">{format(editingLine.minPrice)}</strong></p></div><div><Label>السعر المطبق د.ل</Label><Input dir="ltr" className="mt-1" inputMode="decimal" value={priceForm.value} onChange={event => setPriceForm(current => ({ ...current, value: event.target.value }))} /></div><div><Label>سبب التجاوز</Label><Input className="mt-1" value={priceForm.reason} onChange={event => setPriceForm(current => ({ ...current, reason: event.target.value }))} placeholder="إلزامي فقط عند النزول تحت الحد الأدنى" /></div></div><DialogFooter><Button onClick={savePrice} className="bg-teal-700 text-white hover:bg-teal-800">حفظ السعر</Button></DialogFooter></>}</DialogContent></Dialog>
    <Dialog open={Boolean(receipt)} onOpenChange={open => { if (!open) setReceipt(null); }}><DialogContent dir="rtl" className="max-h-[90vh] max-w-md overflow-y-auto"><DialogHeader className="text-right"><DialogTitle>الإيصال الحراري</DialogTitle></DialogHeader>{receipt && <><div className="rounded-xl border border-slate-200 bg-white p-3"><ThermalReceipt receipt={receipt} /></div><Button onClick={() => window.print()} className="w-full bg-slate-900 text-white hover:bg-slate-800"><Printer className="size-4" />طباعة الإيصال</Button></>}</DialogContent></Dialog>
  </section>;
}
