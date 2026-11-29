import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import Navbar from "../components/Navbar";
import HomePage from "../pages/HomePage";
import AuthPage from "../pages/AuthPage";
import DashboardPage from "../pages/DashboardPage";
import { fetchCurrentUser } from "../api/authApi";
import { setSession, clearSession } from "../store/authSlice";

const rootRoute = createRootRoute({
  component: () => (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main>
        <Outlet />
      </main>
    </div>
  ),
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth",
  component: AuthPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  beforeLoad: async ({ context }) => {
    const { store, queryClient } = context;
    if (store.getState().auth.isAuthenticated) {
      return;
    }
    try {
      const data = await queryClient.ensureQueryData({
        queryKey: ["currentUser"],
        queryFn: fetchCurrentUser,
        retry: false,
      });
      if (!data?.user) {
        throw redirect({ to: "/auth" });
      }
      store.dispatch(setSession(data.user));
    } catch {
      store.dispatch(clearSession());
      throw redirect({ to: "/auth" });
    }
  },
  component: DashboardPage,
});

const routeTree = rootRoute.addChildren([homeRoute, authRoute, dashboardRoute]);

export const router = createRouter({
  routeTree,
  context: {
    store: undefined,
    queryClient: undefined,
  },
});
