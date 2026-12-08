import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import PublicLayout from './components/public/PublicLayout';
import Home from './pages/public/Home';
import Land from './pages/public/Land';
import ModulePage from './pages/public/ModulePage';
import ListingDetail from './pages/public/ListingDetail';
import Projects from './pages/public/Projects';
import Portfolio from './pages/public/Portfolio';
import Services from './pages/public/Services';
import About from './pages/public/About';
import Contact from './pages/public/Contact';
import NotFound from './pages/public/NotFound';
import PortalLayout from './components/portal/PortalLayout';
import LoginPage from './pages/portal/LoginPage';
import OverviewPage from './pages/portal/OverviewPage';
import ListingsPage from './pages/portal/ListingsPage';
import ListingFormPage from './pages/portal/ListingFormPage';
import ApprovalsPage from './pages/portal/ApprovalsPage';
import EnquiriesPage from './pages/portal/EnquiriesPage';
import ClientsPage from './pages/portal/ClientsPage';
import ClientDetailPage from './pages/portal/ClientDetailPage';
import ViewingsPage from './pages/portal/ViewingsPage';
import ReservationsPage from './pages/portal/ReservationsPage';
import PaymentsPage from './pages/portal/PaymentsPage';
import AlertsPage from './pages/portal/AlertsPage';
import ReportsPage from './pages/portal/ReportsPage';
import TeamPage from './pages/portal/TeamPage';
import SettingsPage from './pages/portal/SettingsPage';
import AuditPage from './pages/portal/AuditPage';
import SystemHealthPage from './pages/portal/SystemHealthPage';
import PortalNotFound from './pages/portal/PortalNotFound';
import { Spinner } from './components/ui';

import type { Role } from './lib/types';

function Protected({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, profileError } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist">
        <Spinner label="Checking your session…" />
      </div>
    );
  }
  if (!user || !profile) {
    return <Navigate to="/portal/login" replace state={{ reason: profileError }} />;
  }
  return <>{children}</>;
}

function RoleRoute({ allow, children }: { allow: Role[]; children: React.ReactNode }) {
  const { role } = useAuth();
  if (!role || !allow.includes(role)) {
    return <Navigate to="/portal" replace />;
  }
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist">
        <Spinner label="Checking your session…" />
      </div>
    );
  }
  if (user && profile) return <Navigate to="/portal" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ErrorBoundary>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/land" element={<Land />} />
                <Route path="/houses" element={<ModulePage type="house" />} />
                <Route path="/short-stays" element={<ModulePage type="stay" />} />
                <Route path="/shortstays" element={<Navigate to="/short-stays" replace />} />
                <Route path="/car-hire" element={<ModulePage type="car" />} />
                <Route path="/carhire" element={<Navigate to="/car-hire" replace />} />
                <Route path="/listing/:id" element={<ListingDetail />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/portfolio" element={<Portfolio />} />
                <Route path="/services" element={<Services />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="*" element={<NotFound />} />
              </Route>

              <Route path="/staff/login" element={<Navigate to="/portal/login" replace />} />
              <Route path="/staff/*" element={<Navigate to="/portal" replace />} />
              <Route path="/staff" element={<Navigate to="/portal" replace />} />

              <Route
                path="/portal/login"
                element={
                  <GuestOnly>
                    <LoginPage />
                  </GuestOnly>
                }
              />
              <Route
                path="/portal"
                element={
                  <Protected>
                    <PortalLayout />
                  </Protected>
                }
              >
                <Route index element={<OverviewPage />} />
                <Route path="system" element={<RoleRoute allow={['dev']}><SystemHealthPage /></RoleRoute>} />
                <Route path="listings" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'caretaker', 'viewer']}><ListingsPage /></RoleRoute>} />
                <Route path="listings/new" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent']}><ListingFormPage /></RoleRoute>} />
                <Route path="listings/:id/edit" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'caretaker']}><ListingFormPage /></RoleRoute>} />
                <Route path="approvals" element={<RoleRoute allow={['dev', 'admin', 'manager']}><ApprovalsPage /></RoleRoute>} />
                <Route path="enquiries" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent']}><EnquiriesPage /></RoleRoute>} />
                <Route path="clients" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer']}><ClientsPage /></RoleRoute>} />
                <Route path="clients/:id" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer']}><ClientDetailPage /></RoleRoute>} />
                <Route path="viewings" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'caretaker']}><ViewingsPage /></RoleRoute>} />
                <Route path="reservations" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer']}><ReservationsPage /></RoleRoute>} />
                <Route path="payments" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer']}><PaymentsPage /></RoleRoute>} />
                <Route path="alerts" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'caretaker']}><AlertsPage /></RoleRoute>} />
                <Route path="reports" element={<RoleRoute allow={['dev', 'admin', 'manager', 'agent', 'accountant', 'viewer']}><ReportsPage /></RoleRoute>} />
                <Route path="team" element={<RoleRoute allow={['dev', 'admin']}><TeamPage /></RoleRoute>} />
                <Route path="settings" element={<RoleRoute allow={['dev', 'admin', 'manager']}><SettingsPage /></RoleRoute>} />
                <Route path="audit" element={<RoleRoute allow={['dev', 'admin', 'manager']}><AuditPage /></RoleRoute>} />
                <Route path="*" element={<PortalNotFound />} />
              </Route>
            </Routes>
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
