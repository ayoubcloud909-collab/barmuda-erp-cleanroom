import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ErpModule } from "@/lib/erp-navigation";
import { ArrowLeft, Clock3, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";

const stageLabel: Record<ErpModule["stage"], string> = {
  core: "ضمن النواة",
  next: "المرحلة التالية",
  planned: "مخططة",
};

export default function ErpModulePlaceholder({ module }: { module: ErpModule }) {
  const [, setLocation] = useLocation();
  const Icon = module.icon;

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6" dir="rtl">
      <header className="flex flex-col justify-between gap-5 rounded-[1.75rem] border border-slate-200/80 bg-white px-6 py-7 shadow-[0_18px_60px_-42px_rgba(15,23,42,0.42)] sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Icon className="size-6" strokeWidth={1.8} />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.12em] text-slate-500">وحدة تشغيلية</p>
              <Badge className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-100">{stageLabel[module.stage]}</Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">{module.label}</h1>
            <p className="max-w-2xl text-sm leading-6 text-slate-600">{module.description}</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setLocation("/")} className="h-10 border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
          <ArrowLeft className="size-4" />
          العودة للقيادة
        </Button>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-slate-200/80 bg-white shadow-[0_14px_42px_-34px_rgba(15,23,42,0.48)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-slate-900">حدود التنفيذ</CardTitle>
            <CardDescription className="leading-6">يجري بناء هذه الوحدة على عقود خادم واختبارات مالية قبل تفعيل أي إجراء تشغيلي.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
              <Clock3 className="mx-auto mb-3 size-6 text-slate-400" />
              <p className="font-semibold text-slate-800">لا توجد بيانات تشغيلية معروضة حاليا</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">ستظهر البيانات بعد اعتماد مخطط الوحدة، وتنفيذ عقود القراءة والكتابة، ثم مراجعة الصلاحيات وسجل التدقيق.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-teal-100 bg-teal-50/50 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white text-teal-700 shadow-sm">
              <ShieldCheck className="size-5" />
            </div>
            <CardTitle className="text-base text-slate-900">ضوابط النواة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-6 text-slate-700">
            <p>التحقق من الصلاحيات والحالات المالية يتم في الخادم، لا في الواجهة.</p>
            <p>تسجل الأحداث النهائية بسجل تدقيق ولا تعدّل الحركات المالية المباشرة.</p>
            <p>لا يرتبط هذا المشروع حاليا بقاعدة بيانات أو أسرار النسخة التشغيلية.</p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
