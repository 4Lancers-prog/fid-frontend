import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { HomePage } from '../pages/public/HomePage';
import { RegisterPage } from '../pages/public/RegisterPage';
import { ResubmitRegistrationPage } from '../pages/public/ResubmitRegistrationPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { AdminLoginPage } from '../pages/auth/AdminLoginPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { MobileUploadPage } from '../pages/upload/MobileUploadPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { FidCardMakerPage } from '../pages/fid/FidCardMakerPage';
import { WalletPage } from '../pages/placeholder/WalletPage';
import { VehiclePage } from '../pages/vehicle/VehiclePage';
import { TrailerPage } from '../pages/trailer/TrailerPage';
import { LoanPage } from '../pages/loan/LoanPage';
import { PaymentsPage } from '../pages/payments/PaymentsPage';
import { AdminPage } from '../pages/admin/AdminPage';
import { ApplicationsPage } from '../pages/applications/ApplicationsPage';
import { LookupPage } from '../pages/lookup/LookupPage';
import { DynamicApplicationPage } from '../pages/apply/DynamicApplicationPage';
import { ServiceHubPage } from '../pages/apply/ServiceHubPage';
import { ServicesPage } from '../pages/apply/ServicesPage';
import { MyApplicationsPage } from '../pages/apply/MyApplicationsPage';
import { AdminServiceReviewPage } from '../pages/admin/AdminServiceReviewPage';
import { AdminServiceApplicationsPage } from '../pages/admin/AdminServiceApplicationsPage';
import { AdminApplicationDetailPage } from '../pages/admin/AdminApplicationDetailPage';
import { DocumentScannerPage } from '../pages/documents/DocumentScannerPage';
import { ReportsPage } from '../pages/reports/ReportsPage';

export function AppRouter() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<HomePage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/resubmit" element={<ResubmitRegistrationPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/upload" element={<MobileUploadPage />} />

      {/* Authenticated app */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/fid" element={<ProtectedRoute roles={['admin', 'operator']}><FidCardMakerPage /></ProtectedRoute>} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/lookup" element={<ProtectedRoute roles={['admin', 'operator']}><LookupPage /></ProtectedRoute>} />
        <Route path="/vehicle-insurance" element={<ProtectedRoute roles={['admin', 'operator']}><VehiclePage /></ProtectedRoute>} />
        <Route path="/trailer-certificate" element={<ProtectedRoute roles={['admin', 'operator']}><TrailerPage /></ProtectedRoute>} />
        <Route path="/loan-leads" element={<ProtectedRoute roles={['admin', 'operator']}><LoanPage /></ProtectedRoute>} />
        <Route path="/documents" element={<ProtectedRoute roles={['admin', 'operator']}><DocumentScannerPage /></ProtectedRoute>} />
        <Route path="/admin/services/:category" element={<ProtectedRoute roles={['super_admin', 'admin']}><AdminServiceReviewPage /></ProtectedRoute>} />
        <Route path="/admin/services/:category/:slug" element={<ProtectedRoute roles={['super_admin', 'admin']}><AdminServiceApplicationsPage /></ProtectedRoute>} />
        <Route path="/admin/applications/:id" element={<ProtectedRoute roles={['super_admin', 'admin']}><AdminApplicationDetailPage /></ProtectedRoute>} />
        <Route path="/services" element={<ProtectedRoute roles={['operator']}><ServicesPage /></ProtectedRoute>} />
        <Route path="/my-applications" element={<ProtectedRoute roles={['operator']}><MyApplicationsPage /></ProtectedRoute>} />
        <Route path="/services/:category" element={<ProtectedRoute roles={['operator']}><ServiceHubPage /></ProtectedRoute>} />
        <Route path="/apply/:id" element={<ProtectedRoute roles={['operator']}><DynamicApplicationPage /></ProtectedRoute>} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/applications" element={<ProtectedRoute roles={['admin']}><ApplicationsPage /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={['super_admin', 'admin']}><AdminPage /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute roles={['super_admin', 'admin']}><ReportsPage /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
