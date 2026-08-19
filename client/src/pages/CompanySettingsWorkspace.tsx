import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Building2, Palette, ReceiptText, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import AccessRolesWorkspace from "./AccessRolesWorkspace";

const asError = (error: unknown) => error instanceof Error ? error.message : "تعذر حفظ الإعدادات. تحقق من الصلاحيات وحاول مجدداً.";
type TaxAuditMetadata = { before?: { enableTax?: boolean; defaultTaxRate?: string; taxNumber?: string | null } | null; after?: { enableTax?: boolean; defaultTaxRate?: string; taxNumber?: string | null }; reason?: string };
type BrandForm = { logoUrl: string; headerTitle: string; phonePrimary: string; phoneSecondary: string; addressLine: string; returnPolicy: string; footerNote: string; facebook: string; instagram: string; whatsapp: string; website: string; partnerBrands: string; reason: string };

export default function CompanySettingsWorkspace() {
  const utils = trpc.useUtils();
  const access = trpc.access.context.useQuery();
  const permissions = new Set(access.data?.permissions ?? []);
  const canBrand = permissions.has("settings.branding.manage");
  const canTax = permissions.has("accounting.tax.manage");
  const canAccess = permissions.has("access.roles.manage");
  const branding = trpc.settings.branding.useQuery(undefined, { enabled: canBrand });
  const tax = trpc.accounting.taxSettings.useQuery(undefined, { enabled: canTax });
  const taxAudit = trpc.accounting.taxSettingsAudit.useQuery(undefined, { enabled: canTax });
  const [brandForm, setBrandForm] = useState<BrandForm>({ logoUrl: "", headerTitle: "", phonePrimary: "", phoneSecondary: "", addressLine: "", returnPolicy: "", footerNote: "", facebook: "", instagram: "", whatsapp: "", website: "", partnerBrands: "", reason: "" });
  const [taxForm, setTaxForm] = useState({ enableTax: false, defaultTaxRate: "0.00", taxNumber: "", reason: "" });

  useEffect(() => {
    if (!branding.data) return;
    const social = branding.data.socialLinks ?? {};
    setBrandForm({ logoUrl: branding.data.logoUrl ?? "", headerTitle: branding.data.headerTitle ?? "", phonePrimary: branding.data.phonePrimary ?? "", phoneSecondary: branding.data.phoneSecondary ?? "", addressLine: branding.data.addressLine ?? "", returnPolicy: branding.data.returnPolicy ?? "", footerNote: branding.data.footerNote ?? "", facebook: social.facebook ?? "", instagram: social.instagram ?? "", whatsapp: social.whatsapp ?? "", website: social.website ?? "", partnerBrands: (branding.data.partnerBrands ?? []).join("\n"), reason: "" });
  }, [branding.data]);
  useEffect(() => { if (tax.data) setTaxForm({ enableTax: tax.data.enableTax, defaultTaxRate: tax.data.defaultTaxRate, taxNumber: tax.data.taxNumber ?? "", reason: "" }); }, [tax.data]);

  const updateBrand = trpc.settings.updateBranding.useMutation({ onSuccess: async () => { toast.success("تم حفظ الهوية المؤسسية."); await Promise.all([utils.settings.branding.invalidate(), utils.pos.branding.invalidate()]); }, onError: error => toast.error(asError(error)) });
  const updateTax = trpc.accounting.updateTaxSettings.useMutation({ onSuccess: async () => { toast.success("تم حفظ إعدادات الضريبة."); await Promise.all([utils.accounting.taxSettings.invalidate(), utils.accounting.taxSettingsAudit.invalidate(), utils.pos.checkoutConfig.invalidate()]); }, onError: error => toast.error(asError(error)) });
  const saveBrand = () => updateBrand.mutate({ logoUrl: brandForm.logoUrl, headerTitle: brandForm.headerTitle, phonePrimary: brandForm.phonePrimary, phoneSecondary: brandForm.phoneSecondary, addressLine: brandForm.addressLine, returnPolicy: brandForm.returnPolicy, footerNote: brandForm.footerNote, socialLinks: Object.fromEntries(Object.entries({ facebook: brandForm.facebook, instagram: brandForm.instagram, whatsapp: brandForm.whatsapp, website: brandForm.website }).filter(([, value]) => Boolean(value.trim()))), partnerBrands: brandForm.partnerBrands.split("\n").map(value => value.trim()).filter(Boolean), reason: brandForm.reason });
  const saveTax = () => updateTax.mutate({ enableTax: taxForm.enableTax, defaultTaxRate: taxForm.defaultTaxRate, taxNumber: taxForm.taxNumber || undefined, reason: taxForm.reason });

  return <section dir="rtl" className="mx-auto w-full max-w-[1320px] space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-slate-200 bg-white px-6 py-5 shadow-sm"><div className="flex items-center gap-3"><div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Building2 className="size-5" /></div><div><p className="text-xs font-semibold text-slate-500">إعدادات المؤسسة والرقابة</p><h1 className="text-xl font-black text-slate-950">الإعدادات</h1></div></div><Badge className="border-0 bg-slate-100 text-slate-600 hover:bg-slate-100">الصلاحيات تحدد الأقسام المتاحة</Badge></header>
    <Tabs defaultValue={canBrand ? "brand" : canTax ? "tax" : "access"}>
      <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-2xl bg-white p-2 shadow-sm"><TabsTrigger value="brand" disabled={!canBrand}><Palette className="size-4" />الهوية المؤسسية</TabsTrigger><TabsTrigger value="tax" disabled={!canTax}><ReceiptText className="size-4" />الضريبة</TabsTrigger><TabsTrigger value="access" disabled={!canAccess}><ShieldCheck className="size-4" />الأدوار والصلاحيات</TabsTrigger></TabsList>
      <TabsContent value="brand" className="mt-5"><section className="rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-sm">{canBrand ? <BrandPanel form={brandForm} setForm={setBrandForm} saving={updateBrand.isPending} onSave={saveBrand} /> : <PermissionNotice permission="settings.branding.manage" />}</section></TabsContent>
      <TabsContent value="tax" className="mt-5"><section className="rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-sm">{canTax ? <TaxPanel form={taxForm} setForm={setTaxForm} saving={updateTax.isPending} onSave={saveTax} audit={taxAudit.data ?? []} loadingAudit={taxAudit.isLoading} /> : <PermissionNotice permission="accounting.tax.manage" />}</section></TabsContent>
      <TabsContent value="access" className="mt-5">{canAccess ? <AccessRolesWorkspace /> : <section className="rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-sm"><PermissionNotice permission="access.roles.manage" /></section>}</TabsContent>
    </Tabs>
  </section>;
}

function BrandPanel({ form, setForm, saving, onSave }: { form: BrandForm; setForm: React.Dispatch<React.SetStateAction<BrandForm>>; saving: boolean; onSave: () => void }) {
  const set = (key: keyof BrandForm, value: string) => setForm(current => ({ ...current, [key]: value }));
  return <><div className="mb-6"><h2 className="font-bold text-slate-950">الهوية التي تظهر في الإيصالات</h2><p className="mt-1 text-sm text-slate-500">كل الحقول اختيارية. يعرض الإيصال الاسم النصي فقط عند عدم وجود شعار.</p></div><div className="grid gap-4 md:grid-cols-2"><Field label="رابط الشعار الرسمي"><Input dir="ltr" value={form.logoUrl} onChange={event => set("logoUrl", event.target.value)} placeholder="https://…" /></Field><Field label="الاسم التجاري"><Input value={form.headerTitle} onChange={event => set("headerTitle", event.target.value)} /></Field><Field label="الهاتف الرئيسي"><Input dir="ltr" value={form.phonePrimary} onChange={event => set("phonePrimary", event.target.value)} /></Field><Field label="هاتف ثانوي"><Input dir="ltr" value={form.phoneSecondary} onChange={event => set("phoneSecondary", event.target.value)} /></Field><div className="md:col-span-2"><Field label="العنوان"><Input value={form.addressLine} onChange={event => set("addressLine", event.target.value)} /></Field></div><Field label="فيسبوك"><Input dir="ltr" value={form.facebook} onChange={event => set("facebook", event.target.value)} /></Field><Field label="إنستغرام"><Input dir="ltr" value={form.instagram} onChange={event => set("instagram", event.target.value)} /></Field><Field label="واتساب"><Input dir="ltr" value={form.whatsapp} onChange={event => set("whatsapp", event.target.value)} /></Field><Field label="الموقع الإلكتروني"><Input dir="ltr" value={form.website} onChange={event => set("website", event.target.value)} /></Field><Field label="سياسة الإرجاع"><Textarea value={form.returnPolicy} onChange={event => set("returnPolicy", event.target.value)} /></Field><Field label="ملاحظة أسفل الإيصال"><Textarea value={form.footerNote} onChange={event => set("footerNote", event.target.value)} /></Field><Field label="البراندات أو الشركاء (سطر لكل اسم)"><Textarea value={form.partnerBrands} onChange={event => set("partnerBrands", event.target.value)} /></Field><Field label="سبب التحديث"><Textarea value={form.reason} onChange={event => set("reason", event.target.value)} placeholder="يوثق في سجل التدقيق" /></Field></div><div className="mt-6 flex justify-end"><Button disabled={saving} onClick={onSave} className="bg-teal-700 text-white hover:bg-teal-800">حفظ الهوية</Button></div></>;
}

function TaxPanel({ form, setForm, saving, onSave, audit, loadingAudit }: { form: { enableTax: boolean; defaultTaxRate: string; taxNumber: string; reason: string }; setForm: React.Dispatch<React.SetStateAction<{ enableTax: boolean; defaultTaxRate: string; taxNumber: string; reason: string }>>; saving: boolean; onSave: () => void; audit: Array<{ id: string; actorName: string | null; metadata: unknown; occurredAt: Date }>; loadingAudit: boolean }) {
  return <><div className="mb-6"><h2 className="font-bold text-slate-950">الضريبة الاختيارية</h2><p className="mt-1 text-sm text-slate-500">تظل الفاتورة دون ضريبة عندما تكون الميزة مغلقة. عند تفعيلها ينشئ النظام حساب الضريبة المستحقة 2301 تلقائياً.</p></div><div className="max-w-2xl space-y-5"><div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4"><div><p className="font-semibold text-slate-900">تفعيل الضريبة</p><p className="mt-1 text-xs text-slate-500">تظهر في إجمالي POS والإيصال بعد الحفظ.</p></div><Switch checked={form.enableTax} onCheckedChange={enableTax => setForm(current => ({ ...current, enableTax }))} /></div><Field label="النسبة الافتراضية ٪"><Input dir="ltr" inputMode="decimal" value={form.defaultTaxRate} onChange={event => setForm(current => ({ ...current, defaultTaxRate: event.target.value }))} /></Field><Field label="الرقم الضريبي"><Input dir="ltr" value={form.taxNumber} onChange={event => setForm(current => ({ ...current, taxNumber: event.target.value }))} /></Field><Field label="سبب التحديث"><Textarea value={form.reason} onChange={event => setForm(current => ({ ...current, reason: event.target.value }))} placeholder="يوثق في سجل التدقيق" /></Field><div className="flex justify-end"><Button disabled={saving} onClick={onSave} className="bg-teal-700 text-white hover:bg-teal-800">حفظ إعدادات الضريبة</Button></div></div><TaxAuditPanel entries={audit} loading={loadingAudit} /></>;
}

function TaxAuditPanel({ entries, loading }: { entries: Array<{ id: string; actorName: string | null; metadata: unknown; occurredAt: Date }>; loading: boolean }) {
  return <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200"><div className="border-b border-slate-100 bg-slate-50 p-4"><h3 className="font-bold text-slate-900">سجل تغييرات الضريبة</h3><p className="mt-1 text-xs text-slate-500">القيم السابقة واللاحقة مأخوذة من سجل التدقيق غير القابل للتعديل.</p></div><div className="overflow-x-auto"><table className="min-w-[780px] w-full text-right text-sm"><thead className="bg-white text-xs text-slate-500"><tr><th className="px-4 py-3">التوقيت</th><th className="px-4 py-3">الفاعل</th><th className="px-4 py-3">قبل</th><th className="px-4 py-3">بعد</th><th className="px-4 py-3">السبب</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">جارٍ تحميل السجل...</td></tr> : entries.length ? entries.map(entry => { const meta = (entry.metadata ?? {}) as TaxAuditMetadata; return <tr key={entry.id} className="border-t border-slate-100"><td className="px-4 py-3 text-xs text-slate-600">{new Date(entry.occurredAt).toLocaleString("ar-LY")}</td><td className="px-4 py-3 font-semibold text-slate-800">{entry.actorName ?? "—"}</td><td className="px-4 py-3"><TaxSnapshot value={meta.before} /></td><td className="px-4 py-3"><TaxSnapshot value={meta.after} /></td><td className="px-4 py-3 text-slate-600">{meta.reason || "—"}</td></tr>; }) : <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">لا توجد تغييرات ضريبية مسجلة بعد.</td></tr>}</tbody></table></div></section>;
}

function TaxSnapshot({ value }: { value?: TaxAuditMetadata["after"] | null }) { return <span className="text-xs leading-5 text-slate-600">{value ? `${value.enableTax ? "مفعلة" : "مغلقة"} · ${value.defaultTaxRate ?? "0.00"}٪ · ${value.taxNumber || "بدون رقم"}` : "—"}</span>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div><Label className="mb-1.5 block text-sm text-slate-700">{label}</Label>{children}</div>; }
function PermissionNotice({ permission }: { permission: string }) { return <div className="py-10 text-center"><ShieldCheck className="mx-auto mb-3 size-8 text-slate-300" /><p className="font-semibold text-slate-800">لا تملك صلاحية هذا القسم</p><p className="mt-2 text-sm text-slate-500">تتطلب هذه العملية الصلاحية <span dir="ltr">{permission}</span>.</p></div>; }
