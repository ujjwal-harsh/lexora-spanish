import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/vocabulary")({
  beforeLoad: ({ location }) => {
    if (location.pathname === "/vocabulary") {
      throw redirect({ to: "/vocabulary/", replace: true });
    }
  },
  component: () => <Outlet />,
});
