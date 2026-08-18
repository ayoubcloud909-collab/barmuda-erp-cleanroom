import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { erpModules, findErpModule } from "@/lib/erp-navigation";
import { cn } from "@/lib/utils";
import { LogOut, Menu, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();

  if (loading) return <DashboardLayoutSkeleton />;

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5" dir="rtl">
        <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-white/[0.06] p-8 text-center text-white shadow-2xl backdrop-blur-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-teal-400/15 text-teal-300">
            <ShieldCheck className="size-7" />
          </div>
          <h1 className="mt-6 text-2xl font-bold">منظومة برمودا المالية</h1>
          <p className="mt-3 text-sm leading-7 text-slate-300">يتطلب الوصول إلى بيئة إعادة البناء تسجيل الدخول أولا. لا يمنح الدخول أي وصول للنظام أو البيانات التشغيلية الحالية.</p>
          <Button onClick={() => startLogin()} size="lg" className="mt-7 w-full bg-teal-500 text-slate-950 hover:bg-teal-400">
            تسجيل الدخول الآمن
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen dir="rtl">
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { toggleSidebar } = useSidebar();
  const activeModule = findErpModule(location);

  return (
    <div className="flex min-h-screen w-full bg-[#f7f8fb] text-slate-950" dir="rtl">
      <Sidebar side="right" collapsible="icon" className="border-l border-slate-200/80 bg-white">
        <SidebarHeader className="h-[78px] border-b border-slate-100 px-3">
          <div className="flex h-full items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              aria-label="تبديل شريط التنقل"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-black tracking-tight text-slate-950">Barmuda</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">ERP Clean Room</p>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-2 py-4">
          <p className="mb-2 px-2 text-[10px] font-bold tracking-[0.15em] text-slate-400 group-data-[collapsible=icon]:sr-only">المساحات</p>
          <SidebarMenu className="gap-1">
            {erpModules.map(module => {
              const Icon = module.icon;
              const isActive = location === module.path;
              return (
                <SidebarMenuItem key={module.path}>
                  <SidebarMenuButton
                    isActive={isActive}
                    tooltip={module.label}
                    onClick={() => setLocation(module.path)}
                    className={cn(
                      "h-10 rounded-xl px-3 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950",
                      isActive && "bg-teal-50 font-bold text-teal-800 hover:bg-teal-50 hover:text-teal-800",
                    )}
                  >
                    <Icon className="size-4" strokeWidth={isActive ? 2.25 : 1.8} />
                    <span>{module.shortLabel}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter className="border-t border-slate-100 p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-right transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 group-data-[collapsible=icon]:justify-center">
                <Avatar className="size-9 shrink-0 border border-slate-200 bg-slate-50">
                  <AvatarFallback className="bg-slate-100 text-xs font-bold text-slate-700">{user?.name?.slice(0, 1).toUpperCase() || "م"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <p className="truncate text-sm font-bold text-slate-800">{user?.name || "مستخدم"}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{user?.email || "جلسة محمية"}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuItem onClick={logout} className="cursor-pointer text-red-600 focus:text-red-700">
                <LogOut className="size-4" />
                تسجيل الخروج
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-[#f7f8fb]">
        <header className="sticky top-0 z-30 flex h-[78px] items-center justify-between border-b border-slate-200/80 bg-[#f7f8fb]/90 px-4 backdrop-blur-xl sm:px-7">
          <div className="flex items-center gap-3">
            <SidebarTrigger className="size-9 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 md:hidden" />
            <div>
              <p className="text-xs font-medium text-slate-500">بيئة مستقلة</p>
              <h2 className="mt-0.5 text-sm font-bold text-slate-900">{activeModule?.label || "منظومة برمودا"}</h2>
            </div>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="size-2 rounded-full bg-teal-500" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-500">البنية الأساسية قيد التأسيس</span>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-7">{children}</main>
      </div>
    </div>
  );
}
