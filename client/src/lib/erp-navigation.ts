import {
  BarChart3,
  BriefcaseBusiness,
  CreditCard,
  FileText,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Settings2,
  ShoppingCart,
  UsersRound,
  WalletCards,
} from "lucide-react";

export type ErpModule = {
  path: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof LayoutDashboard;
  stage: "core" | "next" | "planned";
};

export const erpModules: ErpModule[] = [
  {
    path: "/",
    label: "لوحة القيادة",
    shortLabel: "الرئيسية",
    description: "نظرة تشغيلية موحدة وقرارات سريعة.",
    icon: LayoutDashboard,
    stage: "core",
  },
  {
    path: "/sales",
    label: "المبيعات والفواتير",
    shortLabel: "المبيعات",
    description: "نقطة البيع، الفواتير، المدفوعات والاستردادات.",
    icon: ShoppingCart,
    stage: "core",
  },
  {
    path: "/catalog",
    label: "كتالوج الخدمات",
    shortLabel: "الكتالوج",
    description: "تصنيفات الخدمات والمنتجات والتسعير.",
    icon: BriefcaseBusiness,
    stage: "core",
  },
  {
    path: "/customers",
    label: "العملاء والحسابات",
    shortLabel: "العملاء",
    description: "بيانات العملاء وكشوف الحساب متعددة العملات.",
    icon: UsersRound,
    stage: "core",
  },
  {
    path: "/treasury",
    label: "الخزينة والورديات",
    shortLabel: "الخزينة",
    description: "الخزائن وسندات القبض والصرف وتسوية الورديات.",
    icon: WalletCards,
    stage: "next",
  },
  {
    path: "/payments",
    label: "البطاقات والتمويل",
    shortLabel: "البطاقات",
    description: "أرصدة البطاقات المؤسسية وتمويلها وتكلفتها.",
    icon: CreditCard,
    stage: "next",
  },
  {
    path: "/finance",
    label: "العملات والمحاسبة",
    shortLabel: "المالية",
    description: "أسعار الصرف والدفتر العام والقيود المحاسبية.",
    icon: Landmark,
    stage: "next",
  },
  {
    path: "/operations",
    label: "المصاريف والحملات",
    shortLabel: "العمليات",
    description: "المصاريف التشغيلية والحملات وحالاتها المالية.",
    icon: ReceiptText,
    stage: "planned",
  },
  {
    path: "/reports",
    label: "التقارير",
    shortLabel: "التقارير",
    description: "تقارير قابلة للتدقيق والتصدير بعد بناء النواة.",
    icon: BarChart3,
    stage: "planned",
  },
  {
    path: "/settings",
    label: "الإعدادات والرقابة",
    shortLabel: "الإعدادات",
    description: "سياسات الصلاحيات والإعدادات وسجل التدقيق.",
    icon: Settings2,
    stage: "planned",
  },
];

export function findErpModule(path: string): ErpModule | undefined {
  return erpModules.find(module => module.path === path);
}
