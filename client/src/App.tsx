import { Toaster } from "@/components/ui/sonner";
import { findErpModule } from "@/lib/erp-navigation";
import DashboardLayout from "./components/DashboardLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardHome from "./pages/DashboardHome";
import CustomersWorkspace from "./pages/CustomersWorkspace";
import CatalogWorkspace from "./pages/CatalogWorkspace";
import PosWorkspace from "./pages/PosWorkspace";
import TreasuryWorkspace from "./pages/TreasuryWorkspace";
import CompanySettingsWorkspace from "./pages/CompanySettingsWorkspace";
import FxRatesWorkspace from "./pages/FxRatesWorkspace";
import ErpModulePlaceholder from "./pages/ErpModulePlaceholder";
import NotFound from "./pages/NotFound";
import { Route, Switch } from "wouter";

function ModuleRoute({ path }: { path: string }) {
  const module = findErpModule(path);
  return module ? <ErpModulePlaceholder module={module} /> : <NotFound />;
}

function Router() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path="/" component={DashboardHome} />
        <Route path="/sales" component={PosWorkspace} />
        <Route path="/catalog" component={CatalogWorkspace} />
        <Route path="/customers" component={CustomersWorkspace} />
        <Route path="/treasury" component={TreasuryWorkspace} />
        <Route path="/payments">{() => <ModuleRoute path="/payments" />}</Route>
        <Route path="/finance" component={FxRatesWorkspace} />
        <Route path="/operations">{() => <ModuleRoute path="/operations" />}</Route>
        <Route path="/reports">{() => <ModuleRoute path="/reports" />}</Route>
        <Route path="/settings" component={CompanySettingsWorkspace} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <Router />
        <Toaster richColors position="top-center" dir="rtl" />
      </ThemeProvider>
    </ErrorBoundary>
  );
}
