import { Link, useLocation } from "wouter";
import { LayoutDashboard, Search, Building2, TrendingUp, GitBranch, ChevronRight } from "lucide-react";

const NAV = [
  { href: "/", icon: LayoutDashboard, label: "Portfolio" },
  { href: "/analyse", icon: Search, label: "Analyse" },
  { href: "/properties", icon: Building2, label: "Properties" },
  { href: "/market", icon: TrendingUp, label: "Market" },
  { href: "/scenarios", icon: GitBranch, label: "Scenarios" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 flex w-56 flex-col bg-sidebar border-r border-sidebar-border">
        {/* Brand */}
        <div className="flex h-14 items-center gap-2.5 px-4 border-b border-sidebar-border">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sidebar-primary">
            <Building2 className="h-4 w-4 text-sidebar-primary-foreground" />
          </div>
          <div>
            <p className="text-xs font-semibold text-sidebar-foreground leading-tight">PropIntel</p>
            <p className="text-[10px] text-sidebar-foreground/50 leading-tight">UK Property Intelligence</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-2 space-y-0.5">
          {NAV.map(({ href, icon: Icon, label }) => {
            const active = href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link key={href} href={href}>
                <span
                  data-testid={`nav-${label.toLowerCase()}`}
                  className={`flex cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sidebar-primary/15 text-sidebar-primary"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                  {active && <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-60" />}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border px-4 py-3">
          <p className="text-[10px] text-sidebar-foreground/40 leading-snug">
            Data: Land Registry · ONS · EPC
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 ml-56 min-h-screen">{children}</main>
    </div>
  );
}
