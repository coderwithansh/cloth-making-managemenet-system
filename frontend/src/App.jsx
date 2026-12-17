import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import CartDrawer from './components/cart/CartDrawer';
import { RequireAuth, RequireAdmin, RequireGuest } from './components/guards/RouteGuards';
import AppShell from './components/layout/AppShell';
import { PageLoader } from './components/ui';

// Lazy-loaded pages
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const CatalogPage = lazy(() => import('./pages/CatalogPage'));

// Customer pages
const CustomerDashboard = lazy(() => import('./pages/customer/DashboardPage'));
const MyOrdersPage = lazy(() => import('./pages/customer/MyOrdersPage'));
const MeasurementsPage = lazy(() => import('./pages/customer/MeasurementsPage'));
const CustomerPaymentsPage = lazy(() => import('./pages/customer/PaymentsPage'));

// Admin pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminDesignsPage = lazy(() => import('./pages/admin/AdminDesignsPage'));
const AdminInventoryPage = lazy(() => import('./pages/admin/AdminInventoryPage'));
const AdminInvoicesPage = lazy(() => import('./pages/admin/AdminInvoicesPage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage'));
const AdminDeliveryPage = lazy(() => import('./pages/admin/AdminDeliveryPage'));
const AdminStitchingPage = lazy(() => import('./pages/admin/AdminStitchingPage'));
const AdminExpensesPage = lazy(() => import('./pages/admin/AdminExpensesPage'));
const AdminMarketingPage = lazy(() => import('./pages/admin/AdminMarketingPage'));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage'));
const ProfilePage = lazy(() => import('./pages/shared/ProfilePage'));

function CustomerLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}

function AdminLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/catalog" element={<CatalogPage />} />
              <Route path="/login" element={<RequireGuest><LoginPage /></RequireGuest>} />
              <Route path="/register" element={<RequireGuest><RegisterPage /></RequireGuest>} />

              {/* Customer Portal */}
              <Route path="/dashboard" element={<RequireAuth><CustomerLayout><CustomerDashboard /></CustomerLayout></RequireAuth>} />
              <Route path="/orders" element={<RequireAuth><CustomerLayout><MyOrdersPage /></CustomerLayout></RequireAuth>} />
              <Route path="/measurements" element={<RequireAuth><CustomerLayout><MeasurementsPage /></CustomerLayout></RequireAuth>} />
              <Route path="/payments" element={<RequireAuth><CustomerLayout><CustomerPaymentsPage /></CustomerLayout></RequireAuth>} />
              <Route path="/profile" element={<RequireAuth><CustomerLayout><ProfilePage /></CustomerLayout></RequireAuth>} />

              {/* Admin Portal */}
              <Route path="/admin" element={<RequireAdmin><AdminLayout><AdminDashboard /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/orders" element={<RequireAdmin><AdminLayout><AdminOrdersPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/payments" element={<RequireAdmin><AdminLayout><AdminPaymentsPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/designs" element={<RequireAdmin><AdminLayout><AdminDesignsPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/inventory" element={<RequireAdmin><AdminLayout><AdminInventoryPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/invoices" element={<RequireAdmin><AdminLayout><AdminInvoicesPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/reports" element={<RequireAdmin><AdminLayout><AdminReportsPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/delivery" element={<RequireAdmin><AdminLayout><AdminDeliveryPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/stitching" element={<RequireAdmin><AdminLayout><AdminStitchingPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/expenses" element={<RequireAdmin><AdminLayout><AdminExpensesPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/marketing" element={<RequireAdmin><AdminLayout><AdminMarketingPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/customers" element={<RequireAdmin><AdminLayout><AdminCustomersPage /></AdminLayout></RequireAdmin>} />
              <Route path="/admin/profile" element={<RequireAdmin><AdminLayout><ProfilePage /></AdminLayout></RequireAdmin>} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>

          <CartDrawer />

          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: '#1E293B',
                color: '#F1F5F9',
                border: '1px solid #334155',
                borderRadius: '12px',
                fontSize: '14px',
              },
              success: { iconTheme: { primary: '#10B981', secondary: '#1E293B' } },
              error: { iconTheme: { primary: '#EF4444', secondary: '#1E293B' } },
            }}
          />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
