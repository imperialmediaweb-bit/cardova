import { Navigate, Routes, Route } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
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
const NotFound = lazy(() => import('./pages/NotFound'));
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminRoute from './components/layout/AdminRoute';
import { useAuthStore } from './stores/authStore';
import { authApi } from './api/auth';
import { Directory, Landing, Login, Privacy, PublicCard, Register, Terms } from './publicPages';

interface AppProps {
  /** Set when the page is opened on a customer's own domain, which shows only their card. */
  customDomain: string | null;
}

function App({ customDomain }: AppProps) {
  const { setAuth } = useAuthStore();

  // Hooks stay unconditional; the custom-host branch only affects what is rendered.
  useEffect(() => {
    if (customDomain || !useAuthStore.getState().signedIn) return;
    authApi
      .getMe()
      .then((res) => setAuth(res.data.data))
      .catch(() => {}); // An ended session is handled in api/client.ts.
  }, [setAuth, customDomain]);

  if (customDomain) {
    return (
      <Suspense fallback={<PageFallback />}>
        <PublicCard domain={customDomain} />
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
