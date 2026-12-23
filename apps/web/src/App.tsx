import { Navigate, Routes, Route } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const CancelEmailChange = lazy(() => import('./pages/CancelEmailChange'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Settings = lazy(() => import('./pages/Settings'));
const Billing = lazy(() => import('./pages/Billing'));
const Admin = lazy(() => import('./pages/Admin'));
const Leads = lazy(() => import('./pages/Leads'));
const Company = lazy(() => import('./pages/Company'));
const CompanyCard = lazy(() => import('./pages/CompanyCard'));
const Join = lazy(() => import('./pages/Join'));
const Terms = lazy(() => import('./pages/Terms'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Directory = lazy(() => import('./pages/Directory'));
const PublicCard = lazy(() => import('./pages/PublicCard'));
const NotFound = lazy(() => import('./pages/NotFound'));
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminRoute from './components/layout/AdminRoute';
import { useAuthStore } from './stores/authStore';
import { authApi } from './api/auth';
import { PUBLIC_HOST } from './config/site';

/**
 * Hosts the app itself lives on. Any other hostname is a customer's verified
 * custom domain (CNAME → PUBLIC_HOST) and renders that customer's card only.
 */
function isAppHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
  if (h === PUBLIC_HOST || h.endsWith(`.${PUBLIC_HOST}`)) return true;
  if (h.endsWith('.railway.app')) return true;
  const extra =
    (import.meta.env.VITE_APP_HOSTS as string | undefined)
      ?.split(',')
      .map((s) => s.trim().toLowerCase()) ?? [];
  return extra.includes(h);
}

function App() {
  const { setAuth, logout } = useAuthStore();
  const host = window.location.hostname;
  const customHost = !isAppHost(host);

  // Hooks stay unconditional; the custom-host branch only affects what is rendered.
  useEffect(() => {
    if (customHost) return;
    const token = useAuthStore.getState().accessToken;
    if (token) {
      authApi
        .getMe()
        .then((res) => {
          setAuth(res.data.data, token);
        })
        .catch(() => {
          logout();
        });
    }
  }, [setAuth, logout, customHost]);

  if (customHost) {
    return (
      <Suspense fallback={<PageFallback />}>
        <PublicCard domain={host} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/cancel-email-change" element={<CancelEmailChange />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/billing"
          element={
            <ProtectedRoute>
              <Billing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/leads"
          element={
            <ProtectedRoute>
              <Leads />
            </ProtectedRoute>
          }
        />
        <Route
          path="/company"
          element={
            <ProtectedRoute>
              <Company />
            </ProtectedRoute>
          }
        />
        <Route
          path="/company/cards/:cardId"
          element={
            <ProtectedRoute>
              <CompanyCard />
            </ProtectedRoute>
          }
        />
        {/* Earlier address of the company page. */}
        <Route path="/team" element={<Navigate to="/company" replace />} />
        <Route path="/join/:token" element={<Join />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <Admin />
            </AdminRoute>
          }
        />
        <Route path="/directory" element={<Directory />} />
        <Route path="/:username" element={<PublicCard />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default App;

// Shown for a split second while a page's code downloads.
function PageFallback() {
  return <div className="min-h-screen bg-zinc-950" aria-busy="true" />;
}
