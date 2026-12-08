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
import PortalNotFound from './pages/portal/PortalNotFound';
import { Spinner } from './components/ui';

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
                <Route path="listings" element={<ListingsPage />} />
                <Route path="listings/new" element={<ListingFormPage />} />
                <Route path="listings/:id/edit" element={<ListingFormPage />} />
                <Route path="approvals" element={<ApprovalsPage />} />
                <Route path="enquiries" element={<EnquiriesPage />} />
                <Route path="clients" element={<ClientsPage />} />
                <Route path="clients/:id" element={<ClientDetailPage />} />
                <Route path="viewings" element={<ViewingsPage />} />
                <Route path="reservations" element={<ReservationsPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="alerts" element={<AlertsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="team" element={<TeamPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="audit" element={<AuditPage />} />
                <Route path="*" element={<PortalNotFound />} />
              </Route>
            </Routes>
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
