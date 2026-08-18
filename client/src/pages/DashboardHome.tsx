import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, ArrowLeft, FilePlus2, Landmark, ScanLine, ShieldCheck, UsersRound, WalletCards } from "lucide-react";
import { useLocation } from "wouter";

const foundations = [
  { title: "الهوية والصلاحيات", description: "نقطة دخول موحدة وسياسة صلاحيات خادمية.", icon: ShieldCheck, tone: "text-indigo-700 bg-indigo-50" },
  { title: "التنقل العربي", description: "تجربة RTL ومسارات منفصلة للوحدات التشغيلية.", icon: ScanLine, tone: "text-teal-700 bg-teal-50" },
  { title: "النواة المحاسبية", description: "قيود مزدوجة وسجل مصدر قبل تفعيل الحركات.", icon: Landmark, tone: "text-amber-700 bg-amber-50" },
];

const quickActions = [
  { label: "بدء مسار المبيعات", description: "تحديد عقد الفاتورة والمدفوعات.", path: "/sales", icon: FilePlus2 },
  { label: "بناء نموذج العميل", description: "تعريف الحسابات وكشف الحركة.", path: "/customers", icon: UsersRound },
  { label: "تخطيط الخزينة", description: "دورة الوردية والسندات والتسوية.", path: "/treasury", icon: WalletCards },
];

export default function DashboardHome() {
  const [, setLocation] = useLocation();

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6" dir="rtl">
      <header className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-8 text-white shadow-[0_24px_70px_-34px_rgba(15,23,42,0.72)] sm:px-9 sm:py-10">
        <div className="absolute -left-20 -top-20 size-64 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute -bottom-24 right-1/3 size-64 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border border-white/15 bg-white/10 px-2.5 py-1 text-white hover:bg-white/10">بيئة إعادة بناء معزولة</Badge>
              <span className="text-xs font-medium text-slate-300">Barmuda ERP Clean Room</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-teal-300">لوحة القيادة</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">نبني نواة مالية موثوقة قبل تفعيل العمليات.</h1>
            </div>
            <p className="max-w-xl text-sm leading-7 text-slate-300">هذه النسخة مستقلة عن النظام التشغيلي. يظهر هنا تقدم البناء والقرارات المعمارية، لا أرقام مالية مصطنعة أو بيانات حية.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:w-[390px]">
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-semibold text-slate-300">مصدر البيانات</p>
              <p className="mt-1 text-sm font-bold text-white">غير متصل</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-semibold text-slate-300">العمليات المالية</p>
              <p className="mt-1 text-sm font-bold text-white">غير مفعّلة</p>
            </div>
            <div className="col-span-2 rounded-2xl border border-teal-300/15 bg-teal-300/10 px-4 py-3 sm:col-span-1">
              <p className="text-[11px] font-semibold text-teal-100">حالة النواة</p>
              <p className="mt-1 text-sm font-bold text-white">قيد التأسيس</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-slate-200/80 bg-white shadow-[0_18px_52px_-38px_rgba(15,23,42,0.42)]">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 pb-4">
            <div>
              <CardTitle className="text-lg text-slate-950">مسار بناء النسخة الجديدة</CardTitle>
              <CardDescription className="mt-1.5 leading-6">تبدأ الوحدات بعقود ونماذج بيانات، ثم واجهات آمنة وواضحة.</CardDescription>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Activity className="size-5" />
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {foundations.map(item => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-slate-100 p-4 transition-colors hover:border-slate-200 hover:bg-slate-50/60">
                  <div className={`mb-4 flex size-10 items-center justify-center rounded-xl ${item.tone}`}>
                    <Icon className="size-5" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">{item.description}</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-amber-100 bg-amber-50/60 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-slate-900">قرار العمل التالي</CardTitle>
            <CardDescription className="leading-6 text-slate-600">يجب اعتماد قواعد الدفتر العام وحالات الفاتورة قبل قبول أي حركة بيع أو نقدية.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation("/finance")} className="w-full bg-slate-900 text-white hover:bg-slate-800">
              مراجعة نطاق النواة المالية
              <ArrowLeft className="size-4" />
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/80 bg-white shadow-[0_18px_52px_-42px_rgba(15,23,42,0.4)]">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-slate-950">مسارات البناء ذات الأولوية</CardTitle>
          <CardDescription className="leading-6">تشير هذه البطاقات إلى نطاقات العمل القادمة، وليست أزرارا لتنفيذ عملية على بيانات حية.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 lg:grid-cols-3">
          {quickActions.map(action => {
            const Icon = action.icon;
            return (
              <button
                key={action.path}
                type="button"
                onClick={() => setLocation(action.path)}
                className="group flex min-h-28 items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-right transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-[0_15px_30px_-24px_rgba(13,148,136,0.7)] focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div>
                  <p className="font-bold text-slate-900">{action.label}</p>
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">{action.description}</p>
                </div>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-colors group-hover:bg-teal-50 group-hover:text-teal-700">
                  <Icon className="size-5" />
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}
