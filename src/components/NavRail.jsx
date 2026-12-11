import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/AuthContext";

const GROUPS = [
  {
    label: "Observe",
    items: [
      { to: "/", label: "Overview" },
      { to: "/runs", label: "Runs" },
      { to: "/logs", label: "Log analysis" },
    ],
  },
  {
    label: "Control",
    items: [
      { to: "/proxy", label: "Proxy" },
      { to: "/skills", label: "Micro-skills" },
      { to: "/evaluations", label: "Evaluations" },
    ],
  },
];

function Brand({ onClick }) {
  return (
    <Link to="/" onClick={onClick} className="font-heading text-base font-semibold tracking-tight text-foreground">
      TokenEconomizer
    </Link>
  );
}

function GroupedNavigation({ onNavigate }) {
  return (
    <nav className="space-y-6" aria-label="Main navigation">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <h2 className="mb-2 px-3 text-xs font-medium text-muted-foreground">{group.label}</h2>
          <div className="space-y-1">
            {group.items.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: to === "/" }}
                onClick={onNavigate}
                className="block rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                activeProps={{ className: "bg-sidebar-accent font-medium text-foreground" }}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function AccountBlock({ user, logout, onNavigate }) {
  const signOut = async () => {
    try {
      await logout();
    } catch (error) {
      toast.error(error?.message || "Could not sign out.");
    }
  };

  return (
    <div className="border-t border-sidebar-border px-4 py-4">
      <p className="truncate text-sm text-foreground" title={user?.email || ""}>{user?.email || "Signed-in account"}</p>
      <Link
        to="/mfa"
        onClick={onNavigate}
        className="mt-3 block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Two-factor authentication
      </Link>
      <Button variant="ghost" size="sm" className="mt-2 px-0 text-muted-foreground hover:text-foreground" onClick={signOut}>
        Sign out
      </Button>
    </div>
  );
}

export default function NavRail() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-[224px] flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="px-5 py-5">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <GroupedNavigation />
        </div>
        <AccountBlock user={user} logout={logout} />
      </aside>

      <header className="sticky top-0 z-30 border-b border-sidebar-border bg-background lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Brand />
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">Menu</Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-[min(84vw,320px)] flex-col p-0">
              <div className="border-b border-sidebar-border px-5 py-5">
                <SheetTitle className="text-left"><Brand onClick={() => setMenuOpen(false)} /></SheetTitle>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-5">
                <GroupedNavigation onNavigate={() => setMenuOpen(false)} />
              </div>
              <AccountBlock user={user} logout={logout} onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
        </div>
      </header>
    </>
  );
}
