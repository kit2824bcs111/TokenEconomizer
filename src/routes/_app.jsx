import { createFileRoute, Outlet } from "@tanstack/react-router";
import Shell from "@/components/Shell";
import { requireSignedIn } from "@/components/auth/AuthGate";

export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: requireSignedIn,
  component: AppLayout,
});

function AppLayout() {
  return (
    <Shell>
      <Outlet />
    </Shell>
  );
}