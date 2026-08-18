import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { CircleAlert, KeyRound, LockKeyhole, Plus, RefreshCw, Save, ShieldCheck, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import MembershipAccessPanel from "@/components/MembershipAccessPanel";

type Permission = { code: string; module: string; displayName: string; sensitivity: "standard" | "elevated" | "critical" };
type ManagedRole = { id: string; displayName: string; description: string | null; status: "active" | "archived"; permissionCodes: string[] };

const sensitivityLabel = { standard: "عادية", elevated: "مرتفعة", critical: "حرجة" } as const;
const moduleLabel: Record<string, string> = {
  customers: "العملاء", pos: "نقطة البيع", invoices: "الفواتير", treasury: "الخزينة", fx: "العملات", reports: "التقارير", access: "إدارة الوصول", audit: "التدقيق",
};

export default function AccessRolesWorkspace() {
  const utils = trpc.useUtils();
  const catalogQuery = trpc.access.roles.catalog.useQuery();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [draftCodes, setDraftCodes] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newRole, setNewRole] = useState({ displayName: "", description: "", permissionCodes: [] as string[] });

  const roles = catalogQuery.data?.roles ?? [];
  const permissions = catalogQuery.data?.permissions ?? [];
  const selectedRole = roles.find(role => role.id === selectedRoleId) ?? roles[0];

  useEffect(() => {
    if (selectedRole && selectedRoleId !== selectedRole.id) setSelectedRoleId(selectedRole.id);
  }, [selectedRole, selectedRoleId]);

  useEffect(() => {
    if (selectedRole) setDraftCodes(selectedRole.permissionCodes);
  }, [selectedRole?.id, selectedRole?.permissionCodes.join("|")]);

  const groupedPermissions = useMemo(() => {
    return permissions.reduce<Record<string, Permission[]>>((groups, permission) => {
      const module = groups[permission.module] ?? [];
      module.push(permission);
      groups[permission.module] = module;
      return groups;
    }, {});
  }, [permissions]);

  const updatePermissions = trpc.access.roles.updatePermissions.useMutation({
    onSuccess: async () => {
      await utils.access.roles.catalog.invalidate();
      await utils.access.context.invalidate();
      toast.success("تم تحديث مصفوفة الصلاحيات وتحديث مراجعة الوصول.");
    },
    onError: error => toast.error(error.message || "تعذر تحديث الدور."),
  });
  const createRole = trpc.access.roles.create.useMutation({
    onSuccess: async () => {
      await utils.access.roles.catalog.invalidate();
      setCreateOpen(false);
      setNewRole({ displayName: "", description: "", permissionCodes: [] });
      toast.success("تم إنشاء الدور الجديد. يمكنك تعيينه للأعضاء في خطوة العضويات التالية.");
    },
    onError: error => toast.error(error.message || "تعذر إنشاء الدور."),
  });

  const toggleCode = (code: string, target: "draft" | "create") => {
    const setter = target === "draft" ? setDraftCodes : (value: string[]) => setNewRole(current => ({ ...current, permissionCodes: value }));
    const current = target === "draft" ? draftCodes : newRole.permissionCodes;
    setter(current.includes(code) ? current.filter(item => item !== code) : [...current, code]);
  };

  if (catalogQuery.isLoading) return <AccessLoading />;
  if (catalogQuery.isError) return <AccessError onRetry={() => catalogQuery.refetch()} />;

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6" dir="rtl">
      <header className="flex flex-col gap-5 rounded-[1.75rem] border border-slate-200/80 bg-white px-6 py-7 shadow-[0_18px_52px_-40px_rgba(15,23,42,0.42)] sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-700"><KeyRound className="size-6" strokeWidth={1.8} /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold tracking-[0.12em] text-slate-500">الوصول والرقابة</p><Badge className="border-0 bg-teal-50 text-teal-700 hover:bg-teal-50">صلاحيات ذرية ديناميكية</Badge></div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">الأدوار والصلاحيات</h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">تُدار الأدوار من هذه الشاشة كحزم مرنة. لا يعتمد أي إجراء مالي على اسم الدور؛ يتحقق الخادم من الصلاحية وسياق المؤسسة والفرع والعملية.</p>
          </div>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild><Button className="bg-slate-900 text-white hover:bg-slate-800"><Plus className="size-4" />إنشاء دور</Button></DialogTrigger>
          <DialogContent className="max-w-2xl" dir="rtl">
            <DialogHeader className="text-right"><DialogTitle>إنشاء دور مرن</DialogTitle><DialogDescription className="leading-6">الاسم حر داخل المؤسسة، لكن الصلاحيات تأتي من كتالوج التطبيق حتى تبقى قابلة للفحص الخادمي والتدقيق.</DialogDescription></DialogHeader>
            <form className="mt-2 grid gap-4" onSubmit={event => { event.preventDefault(); createRole.mutate(newRole); }}>
              <div className="grid gap-2"><Label htmlFor="role-name">اسم الدور</Label><Input id="role-name" required minLength={2} value={newRole.displayName} onChange={event => setNewRole(current => ({ ...current, displayName: event.target.value }))} placeholder="مثال: مشرف وردية مسائية" /></div>
              <div className="grid gap-2"><Label htmlFor="role-description">وصف الدور <span className="text-slate-400">اختياري</span></Label><Textarea id="role-description" value={newRole.description} onChange={event => setNewRole(current => ({ ...current, description: event.target.value }))} /></div>
              <PermissionMatrix grouped={groupedPermissions} selectedCodes={newRole.permissionCodes} onToggle={code => toggleCode(code, "create")} compact />
              <Button type="submit" disabled={createRole.isPending} className="bg-violet-700 text-white hover:bg-violet-800"><Plus className="size-4" />{createRole.isPending ? "جارٍ الإنشاء" : "حفظ الدور"}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </header>

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="border-slate-200/80 bg-white shadow-[0_18px_52px_-42px_rgba(15,23,42,0.4)]">
          <CardHeader className="flex-row items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><CardTitle className="text-base text-slate-950">أدوار المؤسسة</CardTitle><CardDescription className="mt-1 leading-6">{roles.length} أدوار قابلة للتعديل.</CardDescription></div><Button variant="ghost" size="icon" onClick={() => catalogQuery.refetch()}><RefreshCw className={catalogQuery.isFetching ? "size-4 animate-spin" : "size-4"} /></Button></CardHeader>
          <CardContent className="space-y-2 p-3">
            {roles.map(role => <button key={role.id} type="button" onClick={() => setSelectedRoleId(role.id)} className={`w-full rounded-2xl border p-4 text-right transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${selectedRole?.id === role.id ? "border-violet-200 bg-violet-50/70" : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"}`}><div className="flex items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{role.displayName}</p><p className="mt-1 text-xs leading-5 text-slate-500">{role.description || "دور مخصص بدون وصف."}</p></div><Badge variant="outline" className="border-slate-200 bg-white text-slate-600">{role.permissionCodes.length} صلاحيات</Badge></div></button>)}
            {roles.length === 0 ? <div className="px-4 py-10 text-center text-sm text-slate-500">لا توجد أدوار قابلة للعرض في المؤسسة الحالية.</div> : null}
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 bg-white shadow-[0_18px_52px_-42px_rgba(15,23,42,0.4)]">
          {selectedRole ? <><CardHeader className="border-b border-slate-100 pb-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2"><CardTitle className="text-lg text-slate-950">{selectedRole.displayName}</CardTitle><Badge className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-100">{selectedRole.status === "active" ? "نشط" : "مؤرشف"}</Badge></div><CardDescription className="mt-2 max-w-xl leading-6">{selectedRole.description || "يمكن إضافة وصف تشغيلي لهذا الدور لاحقا."}</CardDescription></div><div className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><ShieldCheck className="size-5" /></div></div></CardHeader><CardContent className="space-y-5 p-5"><div className="rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-sm leading-6 text-slate-700"><LockKeyhole className="ml-2 inline size-4 text-amber-700" />أي تعديل يحفظ في سجل التدقيق. يمنع النظام سحب آخر مسار فعال لإدارة الأدوار داخل المؤسسة.</div><PermissionMatrix grouped={groupedPermissions} selectedCodes={draftCodes} onToggle={code => toggleCode(code, "draft")} /><div className="flex justify-end"><Button disabled={updatePermissions.isPending || draftCodes.join("|") === selectedRole.permissionCodes.join("|")} onClick={() => updatePermissions.mutate({ roleId: selectedRole.id, permissionCodes: draftCodes })} className="bg-violet-700 text-white hover:bg-violet-800"><Save className="size-4" />{updatePermissions.isPending ? "جارٍ الحفظ" : "حفظ مصفوفة الصلاحيات"}</Button></div></CardContent></> : <CardContent className="flex min-h-80 items-center justify-center text-sm text-slate-500">اختر دورا لإدارة صلاحياته.</CardContent>}
        </Card>
      </div>
      <MembershipAccessPanel />
    </section>
  );
}

function PermissionMatrix({ grouped, selectedCodes, onToggle, compact = false }: { grouped: Record<string, Permission[]>; selectedCodes: string[]; onToggle: (code: string) => void; compact?: boolean }) {
  return <div className={compact ? "max-h-72 space-y-4 overflow-y-auto pr-1" : "space-y-5"}>{Object.entries(grouped).map(([module, permissions]) => <div key={module} className="rounded-2xl border border-slate-100"><div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3"><p className="text-sm font-bold text-slate-800">{moduleLabel[module] || module}</p><span className="text-xs text-slate-500">{permissions.length} صلاحيات</span></div><div className="divide-y divide-slate-100">{permissions.map(permission => <label key={permission.code} className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{permission.displayName}</p><p className="mt-1 truncate font-mono text-[11px] text-slate-500" dir="ltr">{permission.code}</p></div><div className="flex items-center gap-3"><Badge variant="outline" className={`border-0 ${permission.sensitivity === "critical" ? "bg-red-50 text-red-700" : permission.sensitivity === "elevated" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{sensitivityLabel[permission.sensitivity]}</Badge><Checkbox checked={selectedCodes.includes(permission.code)} onCheckedChange={() => onToggle(permission.code)} /></div></label>)}</div></div>)}</div>;
}

function AccessLoading() { return <div className="mx-auto w-full max-w-7xl space-y-5"><Skeleton className="h-40 w-full" /><div className="grid gap-5 xl:grid-cols-2"><Skeleton className="h-[520px]" /><Skeleton className="h-[520px]" /></div></div>; }
function AccessError({ onRetry }: { onRetry: () => void }) { return <div className="mx-auto flex min-h-80 w-full max-w-xl flex-col items-center justify-center gap-4 rounded-[1.75rem] border border-red-100 bg-white p-8 text-center"><div className="flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-600"><CircleAlert className="size-6" /></div><div><p className="font-bold text-slate-900">تعذر تحميل إدارة الصلاحيات</p><p className="mt-1 text-sm leading-6 text-slate-500">تحتاج هذه الصفحة إلى صلاحية إدارة الأدوار وعضوية نشطة ضمن المؤسسة.</p></div><Button variant="outline" onClick={onRetry}>إعادة المحاولة</Button></div>; }
