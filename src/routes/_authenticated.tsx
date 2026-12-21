import {
  createFileRoute,
  Outlet,
  redirect,
  Link,
  useRouterState,
  useNavigate,
} from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import logoAsset from "@/assets/ndl-logo.png.asset.json";
import {
  LayoutDashboard,
  Users,
  Package,
  Ship,
  Truck,
  Receipt,
  ShoppingBag,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  Headphones,
  Tags,
  Radar,
  MoreVertical,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { GlobalSearch } from "@/components/ops/GlobalSearch";
import { BackupButton } from "@/components/ops/BackupButton";

const STAFF_ROLES = [
  "admin",
  "ops_warehouse",
  "sales_accountant",
  "sales",
  "accountant",
  "customer_service",
  "sourcing_agent",
  "driver",
] as const;

// Per-route role gate. Any route path whose prefix matches an entry here
// requires at least one of the listed roles. Direct URL access by users
// without a matching role is redirected to /dashboard (always allowed for
// any staff role). Keep in sync with NAV_GROUPS below.
const ROUTE_ROLES: Array<{ prefix: string; roles: readonly string[] }> = [
  { prefix: "/admin", roles: ["admin"] },
  { prefix: "/crm", roles: ["admin", "sales", "sales_accountant", "customer_service", "sourcing_agent"] },
  { prefix: "/counter", roles: ["admin", "customer_service", "accountant", "sales_accountant", "ops_warehouse"] },
  { prefix: "/support", roles: ["admin", "customer_service"] },
  { prefix: "/sourcing", roles: ["admin", "sourcing_agent"] },
  { prefix: "/treasury", roles: ["admin", "accountant", "sales_accountant"] },
  { prefix: "/arrivals", roles: ["admin", "ops_warehouse", "customer_service"] },
  { prefix: "/packages", roles: ["admin", "ops_warehouse", "customer_service", "accountant", "sales_accountant"] },
  { prefix: "/shipments", roles: ["admin", "ops_warehouse", "sales", "sales_accountant", "customer_service"] },
  { prefix: "/eta-board", roles: ["admin", "ops_warehouse", "customer_service", "sourcing_agent"] },
  { prefix: "/deliveries", roles: ["admin", "ops_warehouse", "driver", "customer_service"] },
  { prefix: "/invoices", roles: ["admin", "accountant", "sales", "sales_accountant"] },
  { prefix: "/rates", roles: ["admin", "accountant", "sales", "sales_accountant"] },
  { prefix: "/sales-commission", roles: ["admin", "sales", "sales_accountant"] },
  { prefix: "/lcl-orders", roles: ["admin", "ops_warehouse", "customer_service", "accountant", "sales", "sales_accountant"] },
  { prefix: "/stock", roles: ["admin", "ops_warehouse", "customer_service", "accountant", "sales", "sales_accountant"] },
  { prefix: "/goods-names", roles: ["admin", "ops_warehouse", "customer_service"] },
  { prefix: "/reports", roles: ["admin", "accountant", "sales_accountant"] },
];

export const Route = createFileRoute("/_authenticated")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { mode: "signin" } });
    const { data: prof } = await supabase
      .from("profiles")
      .select("must_change_password")
      .eq("id", data.user.id)
      .maybeSingle();
    if (prof?.must_change_password) throw redirect({ to: "/change-password" });
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    const userRoles = (roles ?? []).map((r) => r.role);
    const isStaff = userRoles.some((r) => (STAFF_ROLES as readonly string[]).includes(r));
    if (!isStaff) {
      if (userRoles.includes("customer")) throw redirect({ to: "/portal" });
      throw redirect({ to: "/pending-activation" });
    }
    const gate = ROUTE_ROLES.find((r) => location.pathname.startsWith(r.prefix));
    if (gate && !gate.roles.some((r) => (userRoles as readonly string[]).includes(r))) {
      throw redirect({ to: "/dashboard" });
    }
    return { user: data.user, roles: userRoles };
  },
  component: StaffLayout,
});

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: readonly string[];
};

const ALL: readonly string[] = STAFF_ROLES;
const OPS = ["admin", "ops_warehouse", "customer_service"];
const MONEY = ["admin", "accountant", "sales", "sales_accountant"];

// Four workspaces, ordered the way cargo and money flow through NDL.
const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  { title: "", items: [{ to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL }] },
  {
    title: "Warehouse",
    items: [
      { to: "/v2-loading", label: "Container loading", icon: Package, roles: ["admin", "ops_warehouse"] },
      { to: "/arrivals", label: "Arrival list", icon: FileText, roles: OPS },
      { to: "/packages", label: "Cargo inventory", icon: Package, roles: OPS },
      { to: "/stock", label: "Stock statistics", icon: BarChart3, roles: [...OPS, "accountant", "sales", "sales_accountant"] },
      { to: "/goods-names", label: "Goods name list", icon: FileText, roles: OPS },
    ],
  },
  {
    title: "Freight",
    items: [
      { to: "/shipments", label: "Containers & voyages", icon: Ship, roles: ["admin", "ops_warehouse", "sales", "sales_accountant", "customer_service"] },
      { to: "/lcl-orders", label: "LCL orders", icon: FileText, roles: [...OPS, "accountant", "sales", "sales_accountant"] },
      { to: "/containers", label: "FCL bookings", icon: Ship, roles: ALL },
      { to: "/eta-board", label: "ETA tracking", icon: Radar, roles: ["admin", "ops_warehouse", "customer_service", "sourcing_agent"] },
      { to: "/counter", label: "Release & gate pass", icon: Wallet, roles: ["admin", "customer_service", "accountant", "sales_accountant", "ops_warehouse"] },
      { to: "/deliveries", label: "Deliveries", icon: Truck, roles: ["admin", "ops_warehouse", "driver", "customer_service"] },
    ],
  },
  {
    title: "Finance",
    items: [
      { to: "/invoices", label: "Invoices", icon: Receipt, roles: MONEY },
      { to: "/rates", label: "Rates", icon: Tags, roles: MONEY },
      { to: "/treasury/accounts", label: "Treasury", icon: Wallet, roles: ["admin", "accountant", "sales_accountant"] },
      { to: "/reports", label: "Reports", icon: BarChart3, roles: ["admin", "accountant", "sales_accountant"] },
    ],
  },
  {
    title: "Customers",
    items: [
      { to: "/crm/contacts", label: "CRM", icon: Users, roles: ["admin", "sales", "sales_accountant", "customer_service", "sourcing_agent"] },
      { to: "/support", label: "Customer Service", icon: Headphones, roles: ["admin", "customer_service"] },
      { to: "/sales-commission", label: "My customers & commission", icon: BarChart3, roles: ["admin", "sales", "sales_accountant"] },
      { to: "/service-requests", label: "China requests", icon: ShoppingBag, roles: ["admin", "sourcing_agent", "sales", "customer_service", "sales_accountant"] },
      { to: "/sourcing/pos", label: "Sourcing", icon: ShoppingBag, roles: ["admin", "sourcing_agent"] },
    ],
  },
  {
    title: "Admin",
    items: [
      { to: "/admin/users", label: "Users", icon: Settings, roles: ["admin"] },
      { to: "/admin/messages", label: "Message log", icon: Settings, roles: ["admin"] },
      { to: "/admin/gallery", label: "Gallery", icon: Settings, roles: ["admin"] },
      { to: "/admin/guides", label: "Guides CMS", icon: FileText, roles: ["admin"] },
      { to: "/admin/audit", label: "Invite log", icon: Settings, roles: ["admin"] },
    ],
  },
];

function StaffLayout() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const navigate = useNavigate();
  const ctx = Route.useRouteContext();
  const roles = ctx.roles ?? [];

  const { data: profile } = useQuery({
    queryKey: ["me-profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("full_name, shipping_mark")
        .eq("id", u.user.id)
        .maybeSingle();
      return { email: u.user.email, ...data };
    },
  });

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((n) => n.roles.some((r) => (roles as readonly string[]).includes(r))),
  })).filter((g) => g.items.length);
  const primaryRole = roles.includes("admin")
    ? "Admin"
    : roles.includes("accountant")
      ? "Accountant"
      : roles.includes("sales") || roles.includes("sales_accountant")
        ? "Sales"
        : roles.includes("customer_service")
          ? "Customer Service"
          : roles.includes("sourcing_agent")
            ? "Sourcing Agent"
            : roles.includes("ops_warehouse")
              ? "Warehouse"
              : roles.includes("driver")
                ? "Driver"
                : "Staff";

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { mode: "signin" }, replace: true });
  }

  const [mobileOpen, setMobileOpen] = useState(false);

  const SidebarBody = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      <div className="border-b border-sidebar-border p-5">
        <Link to="/dashboard" className="flex items-center gap-3" onClick={onNavigate}>
          <div className="rounded-lg bg-white p-1.5">
            <img src={logoAsset.url} alt="NDL" className="h-7 w-7" />
          </div>
          <div>
            <div className="font-display text-base font-extrabold">
              NDL <span className="text-brand-orange">GHANA</span>
            </div>
            <div className="text-[10px] uppercase tracking-wider text-white/60">Ops Console</div>
          </div>
        </Link>
      </div>
      <div className="px-3 pt-3">
        <GlobalSearch />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {groups.map((g) => (
          <div key={g.title || "home"} className={g.title ? "pt-3" : ""}>
            {g.title && (
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                {g.title}
              </div>
            )}
            {g.items.map((item) => {
              const active = pathname === item.to || pathname.startsWith(item.to + "/");
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4">
        {roles.includes("admin") && <BackupButton />}
        <div className="mb-3 text-xs">
          <div className="font-semibold text-white">
            {profile?.full_name ?? profile?.email ?? "Staff"}
          </div>
          <div className="text-white/60">{primaryRole}</div>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="w-full border-white/20 bg-transparent text-white hover:bg-white/10"
          onClick={signOut}
        >
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <SidebarBody />
      </aside>

      <main className="flex-1 overflow-x-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-3 py-2 backdrop-blur md:hidden">
          <Link to="/dashboard" className="flex items-center gap-2">
            <img src={logoAsset.url} alt="NDL" className="h-7 w-7" />
            <span className="font-display text-sm font-extrabold">
              NDL <span className="text-brand-orange">GHANA</span>
            </span>
          </Link>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <MoreVertical className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-72 flex-col bg-sidebar p-0 text-sidebar-foreground [&>button]:text-white"
            >
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarBody onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
