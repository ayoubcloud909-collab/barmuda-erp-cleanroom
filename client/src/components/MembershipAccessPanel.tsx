import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { CalendarClock, KeyRound, Plus, Save, ShieldCheck, UserCog } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Membership = {
  id: string; name: string | null; email: string | null; status: "active" | "suspended"; isOwner: boolean; permissionRevision: number;
  roleIds: string[]; roles: Array<{ id: string; displayName: string; branchId: string | null }>;
  overrides: Array<{ id: string; code: string; effect: "allow" | "deny"; reason: string; expiresAt: Date | null }>;
};

export default function MembershipAccessPanel() {
  const utils = trpc.useUtils();
  const membersQuery = trpc.access.memberships.list.useQuery();
  const catalogQuery = trpc.access.roles.catalog.useQuery();
  const [editor, setEditor] = useState<Membership | null>(null);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [override, setOverride] = useState({ permissionCode: "", effect: "allow" as "allow" | "deny", reason: "", expiresAt: "" });

  useEffect(() => { if (editor) setRoleIds(editor.roleIds); }, [editor?.id, editor?.roleIds.join("|")]);

  const updateRoles = trpc.access.memberships.updateRoles.useMutation({
    onSuccess: async () => { await utils.access.memberships.list.invalidate(); await utils.access.context.invalidate(); toast.success("تم تحديث أدوار العضوية ومراجعة الصلاحيات."); },
    onError: error => toast.error(error.message || "تعذر تحديث أدوار العضوية."),
  });
  const createOverride = trpc.access.memberships.createOverride.useMutation({
    onSuccess: async () => { await utils.access.memberships.list.invalidate(); await utils.access.context.invalidate(); setOverride({ permissionCode: "", effect: "allow", reason: "", expiresAt: "" }); toast.success("تم حفظ الاستثناء الفردي وتحديث مراجعة الصلاحيات."); },
    onError: error => toast.error(error.message || "تعذر حفظ الاستثناء الفردي."),
  });

  const roles = catalogQuery.data?.roles ?? [];
  const permissions = catalogQuery.data?.permissions ?? [];
  const members = membersQuery.data?.memberships ?? [];

  if (membersQuery.isError || catalogQuery.isError) {
    return <Card className="border-red-100 bg-white"><CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center"><div className="flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-600"><KeyRound className="size-5" /></div><div><p className="font-bold text-slate-900">تعذر تحميل عضويات الوصول</p><p className="mt-1 text-sm leading-6 text-slate-500">تحقق من صلاحية إدارة الأدوار والسياق النشط للمؤسسة، ثم أعد المحاولة.</p></div><Button variant="outline" onClick={() => { membersQuery.refetch(); catalogQuery.refetch(); }}>إعادة المحاولة</Button></CardContent></Card>;
  }

  return <>
    <Card className="border-slate-200/80 bg-white shadow-[0_18px_52px_-42px_rgba(15,23,42,0.4)]">
      <CardHeader className="flex-row items-start justify-between gap-4 border-b border-slate-100 pb-5"><div><CardTitle className="text-lg text-slate-950">العضويات والاستثناءات</CardTitle><CardDescription className="mt-1.5 max-w-2xl leading-6">تعرض هذه الشاشة عضويات المؤسسة الحالية وتتيح تعيين الأدوار والاستثناءات الفردية. يمنع الخادم ترك المؤسسة بلا مسار لإدارة الصلاحيات.</CardDescription></div><div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><UserCog className="size-5" /></div></CardHeader>
      <CardContent className="grid gap-4 p-5 lg:grid-cols-2">
        {membersQuery.isLoading ? <div className="col-span-full py-10 text-center text-sm text-slate-500">جارٍ تحميل العضويات...</div> : null}
        {members.length === 0 && !membersQuery.isLoading ? <div className="col-span-full rounded-2xl border border-dashed border-slate-200 px-6 py-12 text-center"><p className="font-bold text-slate-800">لا توجد عضويات قابلة للإدارة</p><p className="mt-2 text-sm leading-6 text-slate-500">تظهر العضويات بعد تهيئة المؤسسة أو بعد إضافة مستخدم مصادق عليه إلى المؤسسة النشطة.</p></div> : null}
        {members.map(member => <article key={member.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-slate-900">{member.name || "مستخدم"}</p>{member.isOwner ? <Badge className="border-0 bg-violet-50 text-violet-700 hover:bg-violet-50">مالك</Badge> : null}</div><p className="mt-1 text-xs text-slate-500" dir="ltr">{member.email || "—"}</p></div><Badge variant="outline" className="border-slate-200 bg-white text-slate-600">مراجعة {member.permissionRevision}</Badge></div><div className="mt-4 flex flex-wrap gap-2">{member.roles.length ? member.roles.map(role => <Badge key={role.id} className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-100">{role.displayName}</Badge>) : <span className="text-xs text-slate-500">بلا أدوار مسندة</span>}</div><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" size="sm" className="border-slate-200" onClick={() => setEditor(member)}><ShieldCheck className="size-4" />الأدوار</Button><Button variant="outline" size="sm" className="border-slate-200" onClick={() => setEditor(member)}><KeyRound className="size-4" />استثناء</Button></div>{member.overrides.length ? <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 text-xs font-semibold text-slate-500">استثناءات نشطة أو مؤرشفة زمنيا</p><div className="space-y-2">{member.overrides.map(item => <div key={item.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs"><div className="flex items-center justify-between gap-2"><span className="font-mono text-slate-700" dir="ltr">{item.code}</span><Badge className={`border-0 ${item.effect === "deny" ? "bg-red-50 text-red-700" : "bg-teal-50 text-teal-700"}`}>{item.effect === "deny" ? "حجب" : "منح"}</Badge></div><p className="mt-1 text-slate-500">{item.reason}</p></div>)}</div></div> : null}</article>)}
      </CardContent>
    </Card>
    <Dialog open={Boolean(editor)} onOpenChange={open => !open && setEditor(null)}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader className="text-right"><DialogTitle>إدارة وصول {editor?.name || "المستخدم"}</DialogTitle><DialogDescription className="leading-6">تُطبق الأدوار على الفرع الافتراضي لهذه العضوية. أي تغيير يرفع مراجعة الصلاحيات ويُسجل في التدقيق.</DialogDescription></DialogHeader>
        <div className="grid gap-6 pt-2">
          <section><div className="mb-3 flex items-center gap-2"><ShieldCheck className="size-4 text-violet-700" /><h3 className="font-bold text-slate-900">تعيين الأدوار</h3></div><div className="grid gap-2 sm:grid-cols-2">{roles.map(role => <label key={role.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50"><Checkbox checked={roleIds.includes(role.id)} onCheckedChange={() => setRoleIds(current => current.includes(role.id) ? current.filter(id => id !== role.id) : [...current, role.id])} /><span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{role.displayName}</span><span className="mt-1 block text-xs text-slate-500">{role.permissionCodes.length} صلاحيات</span></span></label>)}</div><div className="mt-3 flex justify-end"><Button disabled={!editor || updateRoles.isPending} onClick={() => editor && updateRoles.mutate({ membershipId: editor.id, roleIds })} className="bg-violet-700 text-white hover:bg-violet-800"><Save className="size-4" />حفظ الأدوار</Button></div></section>
          <section className="border-t border-slate-100 pt-5"><div className="mb-3 flex items-center gap-2"><CalendarClock className="size-4 text-teal-700" /><h3 className="font-bold text-slate-900">استثناء فردي</h3></div><div className="grid gap-3 sm:grid-cols-2"><div className="grid gap-2"><Label>الصلاحية</Label><Select value={override.permissionCode} onValueChange={permissionCode => setOverride(current => ({ ...current, permissionCode }))}><SelectTrigger><SelectValue placeholder="اختر صلاحية" /></SelectTrigger><SelectContent>{permissions.map(permission => <SelectItem key={permission.code} value={permission.code}>{permission.displayName} — {permission.code}</SelectItem>)}</SelectContent></Select></div><div className="grid gap-2"><Label>الأثر</Label><Select value={override.effect} onValueChange={effect => setOverride(current => ({ ...current, effect: effect as "allow" | "deny" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="allow">منح استثناء</SelectItem><SelectItem value="deny">حجب استثناء</SelectItem></SelectContent></Select></div><div className="grid gap-2 sm:col-span-2"><Label>السبب</Label><Input value={override.reason} onChange={event => setOverride(current => ({ ...current, reason: event.target.value }))} placeholder="سبب تشغيلي أو قرار إداري قابل للتدقيق" /></div><div className="grid gap-2"><Label>تاريخ الانتهاء <span className="text-slate-400">اختياري</span></Label><Input type="date" value={override.expiresAt} onChange={event => setOverride(current => ({ ...current, expiresAt: event.target.value }))} /></div></div><div className="mt-3 flex justify-end"><Button disabled={!editor || !override.permissionCode || override.reason.trim().length < 5 || createOverride.isPending} onClick={() => editor && createOverride.mutate({ membershipId: editor.id, permissionCode: override.permissionCode, effect: override.effect, reason: override.reason, ...(override.expiresAt ? { expiresAt: new Date(`${override.expiresAt}T23:59:59.999Z`) } : {}) })} className="bg-teal-600 text-white hover:bg-teal-700"><Plus className="size-4" />حفظ الاستثناء</Button></div></section>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
