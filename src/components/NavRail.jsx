import { Link } from "@tanstack/react-router";
import { Activity, Gauge, GitBranch, Layers, ScrollText, SlidersHorizontal } from "lucide-react";

const NAV = [
  { to: "/", label: "Overview", icon: Gauge },
  { to: "/proxy", label: "Proxy", icon: SlidersHorizontal },
  { to: "/logs", label: "Log analysis", icon: ScrollText },
  { to: "/runs", label: "Runs", icon: Activity },
  { to: "/skills", label: "Micro-skills", icon: Layers },
  { to: "/evaluations", label: "Evaluations", icon: GitBranch },
];

function Brand() {
  return (
    <Link to="/" className="group flex items-center gap-2.5">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-primary/40 bg-primary/10">
        <span className="h-2 w-2 rounded-full bg-primary" />
        <span className="absolute inset-0 rounded-lg ring-1 ring-inset ring-white/5" />
      </span>
      <span className="leading-none">
        <span className="block text-[13px] font-semibold tracking-tight text-foreground">TokenEconomizer</span>
        <span className="label-mono mt-1 block text-[9px] tracking-[0.22em]">cost control plane</span>
      </span>
    </Link>
  );
}

export default function NavRail() {
  return (
    <>
      <aside className="hidden border-r border-sidebar-border bg-sidebar lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[236px] lg:flex-col">
        <div className="px-5 pb-5 pt-6">
          <Brand />
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-muted-foreground transition-colors duration-200 hover:bg-sidebar-accent hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground" }}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[15px] w-[15px] transition-colors ${isActive ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"}`}
                    strokeWidth={1.7}
                  />
                  <span>{label}</span>
                  {isActive && <span className="ml-auto h-1 w-1 rounded-full bg-primary" />}
                </>
              )}
            </Link>
          ))}
        </nav>
        <div className="m-3 rounded-xl border border-sidebar-border bg-black/30 p-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
            </span>
            <span className="label-mono text-[9px]">proxy listening</span>
          </div>
          <p className="mt-2 truncate font-mono text-[10px] text-muted-foreground/80">/api/proxy/v1</p>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-sidebar-border bg-background/85 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between px-5 py-3">
          <Brand />
          <span className="label-mono text-[9px] text-primary">live</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="whitespace-nowrap rounded-full border border-transparent px-3 py-1.5 text-[12px] text-muted-foreground"
              activeProps={{ className: "border-primary/30 bg-primary/10 text-primary" }}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}