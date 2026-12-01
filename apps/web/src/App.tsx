// src/App.tsx · 路由根 + 守卫 + 404
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, type Location } from "react-router-dom";
import { useAuth } from "@vibe-purchase/hooks-business";
import { AppProvider } from "./AppProvider.js";
import { AppShell } from "./AppShell.js";
import { ErrorBoundary } from "./components/ErrorBoundary.js";

const Login = lazy(() => import("./pages/Login.js").then((m) => ({ default: m.Login })));
const Register = lazy(() => import("./pages/Register.js").then((m) => ({ default: m.Register })));
const Dashboard = lazy(() => import("./pages/Dashboard.js").then((m) => ({ default: m.Dashboard })));
const Suppliers = lazy(() => import("./pages/Suppliers.js").then((m) => ({ default: m.Suppliers })));
const MaterialCategories = lazy(() => import("./pages/MaterialCategories.js").then((m) => ({ default: m.MaterialCategories })));
const Materials = lazy(() => import("./pages/Materials.js").then((m) => ({ default: m.Materials })));
const Pricing = lazy(() => import("./pages/Pricing.js").then((m) => ({ default: m.Pricing })));
const Contracts = lazy(() => import("./pages/Contracts.js").then((m) => ({ default: m.Contracts })));

// ─── 路由守卫：四态 ──────────────────────────────────────────
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === "checking") {
    return <div style={{ padding: 48, textAlign: "center", color: "#999" }}>加载中…</div>;
  }
  if (status === "anonymous") {
    const from = encodeURIComponent(loc.pathname + loc.search);
    return <Navigate to={`/login?from=${from}`} replace />;
  }
  if (status === "unavailable") {
    return (
      <div style={{ padding: 48, textAlign: "center", color: "#ff4d4f" }}>
        认证服务不可用，请稍后重试。
      </div>
    );
  }
  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === "authenticated") {
    const from = new URLSearchParams(loc.search).get("from") ?? "/dashboard";
    return <Navigate to={from} replace />;
  }
  return <>{children}</>;
}

// ─── 404 ────────────────────────────────────────────────────
function NotFound() {
  return (
    <AppShell>
      <div style={{ padding: 64, textAlign: "center" }}>
        <h2 style={{ color: "#999" }}>404 · 页面不存在</h2>
      </div>
    </AppShell>
  );
}

function Lazy({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div style={{ padding: 48, textAlign: "center", color: "#999" }}>加载中…</div>}>
      {children}
    </Suspense>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <Routes>
            {/* 公开 */}
            <Route path="/login" element={
              <Lazy>
                <PublicOnly>
                  <Login />
                </PublicOnly>
              </Lazy>
            } />
            <Route path="/register" element={
              <Lazy>
                <PublicOnly>
                  <Register />
                </PublicOnly>
              </Lazy>
            } />

            {/* 私有（RequireAuth） + AppShell */}
            <Route element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Lazy><Dashboard /></Lazy>} />
              <Route path="/suppliers" element={<Lazy><Suppliers /></Lazy>} />
              <Route path="/material-categories" element={<Lazy><MaterialCategories /></Lazy>} />
              <Route path="/materials" element={<Lazy><Materials /></Lazy>} />
              <Route path="/pricing" element={<Lazy><Pricing /></Lazy>} />
              <Route path="/contracts" element={<Lazy><Contracts /></Lazy>} />
            </Route>

            {/* 404 套 AppShell */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </AppProvider>
  );
}
