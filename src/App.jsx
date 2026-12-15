import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { PlatformProvider } from './context/PlatformContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CompanyProvider } from './context/CompanyContext';
import { ModalProvider } from './context/ModalContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Layouts
import { CompanyLayout } from './components/layout/CompanyLayout';
import { BranchLayout } from './components/layout/BranchLayout';
import { CustomerLayout } from './components/layout/CustomerLayout';
import { RiderLayout } from './components/layout/RiderLayout';

// Helper for React.lazy with named exports so every portal page splits into its own chunk
const lazyNamed = (loader, exportName) =>
  React.lazy(() =>
    loader().then((mod) => ({
      default: mod[exportName] || mod.default,
    }))
  );

function RouteLoadingFallback() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '55vh',
        gap: '12px',
        padding: '32px 16px',
      }}
    >
      <div
        style={{
          width: '34px',
          height: '34px',
          borderRadius: '50%',
          border: '3px solid rgba(220, 38, 38, 0.16)',
          borderTopColor: 'var(--theme-color, #dc2626)',
          animation: 'spin 0.7s linear infinite',
        }}
      />
      <div style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>
        Loading workspace…
      </div>
    </div>
  );
}

// Portal (eager for instant initial paint on /login and /track)
import { LoginPage } from './pages/portal/LoginPage';
import { AutoLogoutManager } from './components/common/AutoLogoutManager';
const PublicHomePage = lazyNamed(() => import('./pages/portal/PublicHomePage'), 'PublicHomePage');

// Company (lazy-loaded per route)
const CompanyOverviewPage = lazyNamed(() => import('./pages/company/CompanyOverviewPage'), 'CompanyOverviewPage');
const CompanyCreateOrderPage = lazyNamed(() => import('./pages/company/CompanyCreateOrderPage'), 'CompanyCreateOrderPage');
const CompanyVerificationPage = lazyNamed(() => import('./pages/company/CompanyVerificationPage'), 'CompanyVerificationPage');
const CompanyShipmentsPage = lazyNamed(() => import('./pages/company/CompanyShipmentsPage'), 'CompanyShipmentsPage');
const AdminShipmentCommentsPage = lazyNamed(() => import('./pages/company/AdminShipmentCommentsPage'), 'AdminShipmentCommentsPage');
const AdminShipmentInspectionView = lazyNamed(() => import('./components/company/AdminShipmentInspectionView'), 'AdminShipmentInspectionView');
const CompanyVendorOrdersReportPage = lazyNamed(() => import('./pages/company/CompanyVendorOrdersReportPage'), 'CompanyVendorOrdersReportPage');
const CompanyShipmentReportPage = lazyNamed(() => import('./pages/company/CompanyShipmentReportPage'), 'CompanyShipmentReportPage');
const LocationOrderAnalysisReportPage = lazyNamed(() => import('./pages/common/LocationOrderAnalysisReportPage'), 'LocationOrderAnalysisReportPage');
const VendorWiseShipmentReportPage = lazyNamed(() => import('./pages/common/VendorWiseShipmentReportPage'), 'VendorWiseShipmentReportPage');
const InternationalCourierPage = lazyNamed(() => import('./pages/common/InternationalCourierPage'), 'InternationalCourierPage');
const CompanyCodSettlementPage = lazyNamed(() => import('./pages/company/CompanyCodSettlementPage'), 'CompanyCodSettlementPage');
const AdminWalletManagementPage = lazyNamed(() => import('./pages/company/AdminWalletManagementPage'), 'AdminWalletManagementPage');
const CompanyCouriersPage = lazyNamed(() => import('./pages/company/CompanyCouriersPage'), 'CompanyCouriersPage');
const CompanyCustomersPage = lazyNamed(() => import('./pages/company/CompanyCustomersPage'), 'CompanyCustomersPage');
const CompanyCustomerListPage = lazyNamed(() => import('./pages/company/CompanyCustomerListPage'), 'CompanyCustomerListPage');
const CompanyInvoicesPage = lazyNamed(() => import('./pages/company/CompanyInvoicesPage'), 'CompanyInvoicesPage');
const CompanyTrackPage = lazyNamed(() => import('./pages/company/CompanyTrackPage'), 'CompanyTrackPage');
const CompanyBranchesPage = lazyNamed(() => import('./pages/company/CompanyBranchesPage'), 'CompanyBranchesPage');
const CompanyBranchReportsPage = lazyNamed(() => import('./pages/company/CompanyBranchReportsPage'), 'CompanyBranchReportsPage');
const CompanyNoticesPage = lazyNamed(() => import('./pages/company/CompanyNoticesPage'), 'CompanyNoticesPage');
const AdminProfilePage = lazyNamed(() => import('./pages/company/AdminProfilePage'), 'AdminProfilePage');
const CompanyTrashPage = lazyNamed(() => import('./pages/company/CompanyTrashPage'), 'CompanyTrashPage');
const CompanyGpsLiveMapPage = lazyNamed(() => import('./pages/company/CompanyGpsLiveMapPage'), 'CompanyGpsLiveMapPage');
const CompanyGpsReportsPage = lazyNamed(() => import('./pages/company/CompanyGpsReportsPage'), 'CompanyGpsReportsPage');
const GpsSettingsPage = lazyNamed(() => import('./pages/company/settings/GpsSettingsPage'), 'GpsSettingsPage');

// Company Settings (lazy-loaded per route)
const CompanyThemeSettingsPage = lazyNamed(() => import('./pages/company/settings/CompanyThemeSettingsPage'), 'CompanyThemeSettingsPage');
const FrontendSettingsPage = lazyNamed(() => import('./pages/company/settings/FrontendSettingsPage'), 'FrontendSettingsPage');
const CompanySecuritySettingsPage = lazyNamed(() => import('./pages/company/settings/CompanySecuritySettingsPage'), 'CompanySecuritySettingsPage');
const OrderTypesSettingsPage = lazyNamed(() => import('./pages/company/settings/OrderTypesSettingsPage'), 'OrderTypesSettingsPage');
const ExchangeReasonsSettingsPage = lazyNamed(() => import('./pages/company/settings/ExchangeReasonsSettingsPage'), 'ExchangeReasonsSettingsPage');
const ReturnReasonsSettingsPage = lazyNamed(() => import('./pages/company/settings/ReturnReasonsSettingsPage'), 'ReturnReasonsSettingsPage');
const DeliveryServiceTypesSettingsPage = lazyNamed(() => import('./pages/company/settings/DeliveryServiceTypesSettingsPage'), 'DeliveryServiceTypesSettingsPage');
const ProductCategoriesSettingsPage = lazyNamed(() => import('./pages/company/settings/ProductCategoriesSettingsPage'), 'ProductCategoriesSettingsPage');
const LandmarksSettingsPage = lazyNamed(() => import('./pages/company/settings/LandmarksSettingsPage'), 'LandmarksSettingsPage');
const DeliveryChargesSettingsPage = lazyNamed(() => import('./pages/company/settings/DeliveryChargesSettingsPage'), 'DeliveryChargesSettingsPage');
const ShipmentStatusesSettingsPage = lazyNamed(() => import('./pages/company/settings/ShipmentStatusesSettingsPage'), 'ShipmentStatusesSettingsPage');
const PortalMenuSettingsPage = lazyNamed(() => import('./pages/company/settings/PortalMenuSettingsPage'), 'PortalMenuSettingsPage');
const VendorTypesCategoriesSettingsPage = lazyNamed(() => import('./pages/company/settings/VendorTypesCategoriesSettingsPage'), 'VendorTypesCategoriesSettingsPage');
const UserManagementSettingsPage = lazyNamed(() => import('./pages/company/settings/UserManagementSettingsPage'), 'UserManagementSettingsPage');
const SmsSettingsPage = lazyNamed(() => import('./pages/company/settings/SmsSettingsPage'), 'SmsSettingsPage');
const NcmSettingsPage = lazyNamed(() => import('./pages/company/settings/NcmSettingsPage'), 'NcmSettingsPage');
const UpayaSettingsPage = lazyNamed(() => import('./pages/company/settings/UpayaSettingsPage'), 'UpayaSettingsPage');
const DhlSettingsPage = lazyNamed(() => import('./pages/company/settings/DhlSettingsPage'), 'DhlSettingsPage');
const CommissionDistributionSettingsPage = lazyNamed(() => import('./pages/company/settings/CommissionDistributionSettingsPage'), 'CommissionDistributionSettingsPage');
const CommissionWalletsPage = lazyNamed(() => import('./pages/company/CommissionWalletsPage'), 'CommissionWalletsPage');
const CompanyChatPage = lazyNamed(() => import('./pages/company/CompanyChatPage'), 'CompanyChatPage');
const ChatSettingsPage = lazyNamed(() => import('./pages/company/settings/ChatSettingsPage'), 'ChatSettingsPage');

// Branch (lazy-loaded per route)
const BranchOverviewPage = lazyNamed(() => import('./pages/branch/BranchOverviewPage'), 'BranchOverviewPage');
const BranchCreateOrderPage = lazyNamed(() => import('./pages/branch/BranchCreateOrderPage'), 'BranchCreateOrderPage');
const BranchShipmentsPage = lazyNamed(() => import('./pages/branch/BranchShipmentsPage'), 'BranchShipmentsPage');
const BranchReceivedShipmentsPage = lazyNamed(() => import('./pages/branch/BranchReceivedShipmentsPage'), 'BranchReceivedShipmentsPage');
const BranchCommissionWalletPage = lazyNamed(() => import('./pages/branch/BranchCommissionWalletPage'), 'BranchCommissionWalletPage');
const BranchTrackReceivePage = lazyNamed(() => import('./pages/branch/BranchTrackReceivePage'), 'BranchTrackReceivePage');
const BranchShipmentReportPage = lazyNamed(() => import('./pages/branch/BranchShipmentReportPage'), 'BranchShipmentReportPage');
const BranchCodSettlementPage = lazyNamed(() => import('./pages/branch/BranchCodSettlementPage'), 'BranchCodSettlementPage');
const BranchRidersPage = lazyNamed(() => import('./pages/branch/BranchRidersPage'), 'BranchRidersPage');
const BranchVendorsPage = lazyNamed(() => import('./pages/branch/BranchVendorsPage'), 'BranchVendorsPage');
const BranchProfilePage = lazyNamed(() => import('./pages/branch/BranchProfilePage'), 'BranchProfilePage');
const BranchDocumentsPage = lazyNamed(() => import('./pages/branch/BranchDocumentsPage'), 'BranchDocumentsPage');
const BranchUserManagementPage = lazyNamed(() => import('./pages/branch/BranchUserManagementPage'), 'BranchUserManagementPage');
const BranchNoticesPage = lazyNamed(() => import('./pages/branch/BranchNoticesPage'), 'BranchNoticesPage');
const BranchChatPage = lazyNamed(() => import('./pages/branch/BranchChatPage'), 'BranchChatPage');

// Customer / Vendor (lazy-loaded per route)
const CustomerDashboardPage = lazyNamed(() => import('./pages/customer/CustomerDashboardPage'), 'CustomerDashboardPage');
const CustomerOrdersPage = lazyNamed(() => import('./pages/customer/CustomerOrdersPage'), 'CustomerOrdersPage');
const CustomerCreateOrderPage = lazyNamed(() => import('./pages/customer/CustomerCreateOrderPage'), 'CustomerCreateOrderPage');
const CustomerBulkImportPage = lazyNamed(() => import('./pages/customer/CustomerBulkImportPage'), 'CustomerBulkImportPage');
const CustomerBulkHistoryPage = lazyNamed(() => import('./pages/customer/CustomerBulkHistoryPage'), 'CustomerBulkHistoryPage');
const CustomerCreatePickupPage = lazyNamed(() => import('./pages/customer/CustomerCreatePickupPage'), 'CustomerCreatePickupPage');
const CustomerPickupReportPage = lazyNamed(() => import('./pages/customer/CustomerPickupReportPage'), 'CustomerPickupReportPage');
const CustomerInvoicesPage = lazyNamed(() => import('./pages/customer/CustomerInvoicesPage'), 'CustomerInvoicesPage');
const CustomerCodSettlementPage = lazyNamed(() => import('./pages/customer/CustomerCodSettlementPage'), 'CustomerCodSettlementPage');
const CustomerWalletLedgerPage = lazyNamed(() => import('./pages/customer/CustomerWalletLedgerPage'), 'CustomerWalletLedgerPage');
const CustomerNoticesPage = lazyNamed(() => import('./pages/customer/CustomerNoticesPage'), 'CustomerNoticesPage');
const CustomerTicketsPage = lazyNamed(() => import('./pages/customer/CustomerTicketsPage'), 'CustomerTicketsPage');
const CustomerCheckRatePage = lazyNamed(() => import('./pages/customer/CustomerCheckRatePage'), 'CustomerCheckRatePage');
const CustomerProfilePage = lazyNamed(() => import('./pages/customer/CustomerProfilePage'), 'CustomerProfilePage');
const CustomerAddressBookPage = lazyNamed(() => import('./pages/customer/CustomerAddressBookPage'), 'CustomerAddressBookPage');
const CustomerDetailsPage = lazyNamed(() => import('./pages/customer/CustomerDetailsPage'), 'CustomerDetailsPage');
const CustomerStaffPage = lazyNamed(() => import('./pages/customer/CustomerStaffPage'), 'CustomerStaffPage');
const CustomerSmsServicePage = lazyNamed(() => import('./pages/customer/CustomerSmsServicePage'), 'CustomerSmsServicePage');
const CustomerDocumentsPage = lazyNamed(() => import('./pages/customer/CustomerDocumentsPage'), 'CustomerDocumentsPage');
const CustomerTermsPage = lazyNamed(() => import('./pages/customer/CustomerTermsPage'), 'CustomerTermsPage');
const CustomerPlaceholderPage = lazyNamed(() => import('./pages/customer/CustomerPlaceholderPage'), 'CustomerPlaceholderPage');

// Rider (lazy-loaded per route)
const RiderDeliveriesPage = lazyNamed(() => import('./pages/rider/RiderDeliveriesPage'), 'RiderDeliveriesPage');
const RiderNoticesPage = lazyNamed(() => import('./pages/rider/RiderNoticesPage'), 'RiderNoticesPage');
const RiderProfilePage = lazyNamed(() => import('./pages/rider/RiderProfilePage'), 'RiderProfilePage');
const RiderCommissionWalletPage = lazyNamed(() => import('./pages/rider/RiderCommissionWalletPage'), 'RiderCommissionWalletPage');

function ProtectedRoute({ allowedTypes, children }) {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (allowedTypes && !allowedTypes.includes(session.type)) {
    // Redirect to the session's natural landing page
    if (session.type === 'company') return <Navigate to="/company/overview" replace />;
    if (session.type === 'branch') return <Navigate to="/branch/overview" replace />;
    if (session.type === 'customer') return <Navigate to="/customer/dashboard" replace />;
    if (session.type === 'rider') return <Navigate to="/rider/deliveries" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}

export function App() {
  return (
    <ThemeProvider>
      <PlatformProvider>
        <AuthProvider>
          <CompanyProvider>
            <BrowserRouter>
              <ModalProvider>
                <AutoLogoutManager />
                <ErrorBoundary title="Application Error">
                  <React.Suspense fallback={<RouteLoadingFallback />}>
                    <Routes>
                {/* Public Website, Tracking & Login Routes */}
                <Route path="/" element={<PublicHomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/track" element={<LoginPage defaultTab="track" />} />
                <Route path="/tracking" element={<LoginPage defaultTab="track" />} />

                {/* Company Routes */}
                <Route
                  path="/company"
                  element={
                    <ProtectedRoute allowedTypes={['company']}>
                      <CompanyLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="overview" replace />} />
                  <Route path="overview" element={<CompanyOverviewPage />} />
                  <Route path="orders/create" element={<CompanyCreateOrderPage />} />
                  <Route path="shipments/create" element={<CompanyCreateOrderPage />} />
                  <Route path="create-order" element={<CompanyCreateOrderPage />} />
                  <Route path="verification" element={<CompanyVerificationPage />} />
                  <Route path="shipments" element={<CompanyShipmentsPage view="shipments" />} />
                  <Route path="orders" element={<CompanyShipmentsPage view="shipments" />} />
                  <Route path="order-list" element={<CompanyShipmentsPage view="shipments" />} />
                  <Route path="international" element={<InternationalCourierPage portalType="admin" />} />
                  <Route path="international-courier" element={<Navigate to="../international" replace />} />
                  <Route path="pickup-requests" element={<CompanyShipmentsPage view="pickup_requests" />} />
                  <Route path="exchange-orders" element={<CompanyShipmentsPage view="exchange" />} />
                  <Route path="returns" element={<CompanyShipmentsPage view="returns" />} />
                  <Route path="status-comments" element={<AdminShipmentCommentsPage />} />
                  <Route path="shipments/comments" element={<AdminShipmentCommentsPage />} />
                  <Route path="shipments/:shipmentId/details" element={<AdminShipmentInspectionView standalone initialTab="details" />} />
                  <Route path="shipments/:shipmentId/tracking" element={<AdminShipmentInspectionView standalone initialTab="tracking" />} />
                  <Route path="vendor-orders" element={<CompanyVendorOrdersReportPage />} />
                  <Route path="vendor-orders-report" element={<CompanyVendorOrdersReportPage />} />
                  <Route path="vendor-wise-report" element={<VendorWiseShipmentReportPage portalType="admin" />} />
                  <Route path="vendor-wise-shipment-report" element={<Navigate to="../vendor-wise-report" replace />} />
                  <Route path="shipment-reports" element={<CompanyShipmentReportPage view="all" />} />
                  <Route path="sales-report" element={<CompanyShipmentReportPage view="sales" />} />
                  <Route path="location-report" element={<LocationOrderAnalysisReportPage portalType="admin" />} />
                  <Route path="cod-settlement" element={<CompanyCodSettlementPage />} />
                  <Route path="wallet" element={<AdminWalletManagementPage />} />
                  <Route path="wallet-management" element={<AdminWalletManagementPage />} />
                  <Route path="wallet-transactions" element={<AdminWalletManagementPage />} />
                  <Route path="couriers" element={<CompanyCouriersPage />} />
                  <Route path="customers" element={<CompanyCustomersPage />} />
                  <Route path="customer-list" element={<CompanyCustomerListPage />} />
                  <Route path="vendor-customers" element={<CompanyCustomerListPage />} />
                  <Route path="customers-list" element={<CompanyCustomerListPage />} />
                  <Route path="invoices" element={<CompanyInvoicesPage view="invoices" />} />
                  <Route path="revenue-report" element={<CompanyInvoicesPage view="sales_register" />} />
                  <Route path="track" element={<CompanyTrackPage />} />
                  <Route path="branches" element={<CompanyBranchesPage />} />
                  <Route path="branch-reports" element={<CompanyBranchReportsPage />} />
                  <Route path="notices" element={<CompanyNoticesPage />} />
                  <Route path="chat" element={<CompanyChatPage />} />
                  <Route path="branch-chat" element={<CompanyChatPage />} />
                  <Route path="gps/live" element={<CompanyGpsLiveMapPage />} />
                  <Route path="gps/reports" element={<CompanyGpsReportsPage />} />
                  <Route path="commission-wallets" element={<CommissionWalletsPage />} />
                  <Route path="wallets" element={<CommissionWalletsPage />} />
                  <Route path="trash" element={<CompanyTrashPage />} />
                  <Route path="recycle-bin" element={<CompanyTrashPage />} />
                  <Route path="backup-restore" element={<CompanyTrashPage />} />

                  {/* Settings sub-routes */}
                  <Route path="settings/company" element={<CompanyThemeSettingsPage />} />
                  <Route path="settings/frontend" element={<FrontendSettingsPage />} />
                  <Route path="settings/website" element={<FrontendSettingsPage />} />
                  <Route path="settings/gps" element={<GpsSettingsPage />} />
                  <Route path="settings/ncm" element={<NcmSettingsPage />} />
                  <Route path="settings/upaya" element={<UpayaSettingsPage />} />
                  <Route path="settings/dhl" element={<DhlSettingsPage />} />
                  <Route path="settings/commission" element={<CommissionDistributionSettingsPage />} />
                  <Route path="settings/commission-distribution" element={<CommissionDistributionSettingsPage />} />
                  <Route path="settings/theme" element={<CompanyThemeSettingsPage />} />
                  <Route path="settings/order-types" element={<OrderTypesSettingsPage />} />
                  <Route path="settings/exchange-reasons" element={<ExchangeReasonsSettingsPage />} />
                  <Route path="settings/return-reasons" element={<ReturnReasonsSettingsPage />} />
                  <Route path="settings/delivery-service-types" element={<DeliveryServiceTypesSettingsPage />} />
                  <Route path="settings/product-categories" element={<ProductCategoriesSettingsPage />} />
                  <Route path="settings/landmarks" element={<LandmarksSettingsPage />} />
                  <Route path="settings/delivery-charges" element={<DeliveryChargesSettingsPage />} />
                  <Route path="settings/shipment-statuses" element={<ShipmentStatusesSettingsPage />} />
                  <Route path="settings/portal-menus" element={<PortalMenuSettingsPage />} />
                  <Route path="settings/vendor-types-categories" element={<VendorTypesCategoriesSettingsPage />} />
                  <Route path="settings/users" element={<UserManagementSettingsPage />} />
                  <Route path="settings/sms" element={<SmsSettingsPage />} />
                  <Route path="settings/sms-gateway" element={<SmsSettingsPage />} />
                  <Route path="settings/chat" element={<ChatSettingsPage />} />
                  <Route path="settings/communication" element={<ChatSettingsPage />} />
                  <Route path="settings/security" element={<CompanySecuritySettingsPage />} />
                  <Route path="settings/auto-logout" element={<CompanySecuritySettingsPage />} />
                  <Route path="settings/profile" element={<AdminProfilePage />} />
                  <Route path="profile" element={<AdminProfilePage />} />
                </Route>

                {/* Branch Routes */}
                <Route
                  path="/branch"
                  element={
                    <ProtectedRoute allowedTypes={['branch']}>
                      <BranchLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="overview" replace />} />
                  <Route path="overview" element={<BranchOverviewPage />} />
                  <Route path="orders/create" element={<BranchCreateOrderPage />} />
                  <Route path="shipments/create" element={<BranchCreateOrderPage />} />
                  <Route path="create-order" element={<BranchCreateOrderPage />} />
                  <Route path="shipments" element={<BranchShipmentsPage />} />
                  <Route path="received-shipments" element={<BranchReceivedShipmentsPage />} />
                  <Route path="international" element={<InternationalCourierPage portalType="branch" />} />
                  <Route path="international-courier" element={<Navigate to="../international" replace />} />
                  <Route path="track" element={<BranchTrackReceivePage />} />
                  <Route path="track-receive" element={<Navigate to="../track" replace />} />
                  <Route path="reports" element={<BranchShipmentReportPage />} />
                  <Route path="vendor-wise-report" element={<VendorWiseShipmentReportPage portalType="branch" />} />
                  <Route path="vendor-wise-shipment-report" element={<Navigate to="../vendor-wise-report" replace />} />
                  <Route path="location-report" element={<LocationOrderAnalysisReportPage portalType="branch" />} />
                  <Route path="cod-settlement" element={<BranchCodSettlementPage />} />
                  <Route path="riders" element={<BranchRidersPage />} />
                  <Route path="vendors" element={<BranchVendorsPage />} />
                  <Route path="gps/live" element={<CompanyGpsLiveMapPage />} />
                  <Route path="gps/reports" element={<CompanyGpsReportsPage />} />
                  <Route path="profile" element={<BranchProfilePage />} />
                  <Route path="documents" element={<BranchDocumentsPage />} />
                  <Route path="my-documents" element={<Navigate to="../documents" replace />} />
                  <Route path="terms" element={<CustomerTermsPage />} />
                  <Route path="terms-and-conditions" element={<Navigate to="../terms" replace />} />
                  <Route path="commission-wallet" element={<BranchCommissionWalletPage />} />
                  <Route path="wallet" element={<BranchCommissionWalletPage />} />
                  <Route path="users" element={<BranchUserManagementPage />} />
                  <Route path="notices" element={<BranchNoticesPage />} />
                  <Route path="chat" element={<BranchChatPage />} />
                </Route>

                {/* Customer / Vendor Routes */}
                <Route
                  path="/customer"
                  element={
                    <ProtectedRoute allowedTypes={['customer']}>
                      <CustomerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<CustomerDashboardPage />} />
                  <Route path="tickets" element={<CustomerTicketsPage />} />
                  <Route path="notices" element={<CustomerNoticesPage />} />
                  <Route path="orders" element={<CustomerOrdersPage />} />
                  <Route path="international" element={<InternationalCourierPage portalType="vendor" />} />
                  <Route path="international-courier" element={<Navigate to="../international" replace />} />
                  <Route path="orders/create" element={<CustomerCreateOrderPage />} />
                  <Route path="orders/edit/:orderId" element={<CustomerCreateOrderPage />} />
                  <Route path="orders/edit" element={<Navigate to="../orders" replace />} />
                  <Route path="orders/import" element={<CustomerBulkImportPage />} />
                  <Route path="orders/bulk-import" element={<CustomerBulkImportPage />} />
                  <Route path="orders/bulk-history" element={<CustomerBulkHistoryPage />} />
                  <Route path="orders/import-history" element={<CustomerBulkHistoryPage />} />
                  <Route path="orders/pickup-request" element={<CustomerPickupReportPage />} />
                  <Route path="orders/pickup-create" element={<CustomerCreatePickupPage />} />
                  <Route path="orders/pickup-report" element={<CustomerPickupReportPage />} />
                  <Route path="orders/pickup-requests" element={<CustomerPickupReportPage />} />
                  <Route path="invoices" element={<CustomerInvoicesPage />} />
                  <Route path="cod-settlement" element={<CustomerCodSettlementPage />} />
                  <Route path="wallet-ledger" element={<CustomerWalletLedgerPage />} />
                  <Route path="accounts/wallet-ledger" element={<Navigate to="../wallet-ledger" replace />} />
                  <Route path="profile" element={<CustomerProfilePage />} />
                  <Route path="customers" element={<CustomerAddressBookPage />} />
                  <Route path="address-book" element={<CustomerAddressBookPage />} />
                  <Route path="customer-details" element={<CustomerDetailsPage />} />
                  <Route path="sms" element={<CustomerSmsServicePage />} />
                  <Route path="sms-service" element={<Navigate to="../sms" replace />} />
                  <Route path="documents" element={<CustomerDocumentsPage />} />
                  <Route path="my-documents" element={<Navigate to="../documents" replace />} />
                  <Route path="terms" element={<CustomerTermsPage />} />
                  <Route path="terms-and-conditions" element={<Navigate to="../terms" replace />} />
                  <Route path="staff" element={<CustomerStaffPage />} />
                  <Route path="check-rate" element={<CustomerCheckRatePage />} />
                  <Route path="reports" element={<Navigate to="reports/location-report" replace />} />
                  <Route path="reports/location-report" element={<LocationOrderAnalysisReportPage portalType="vendor" />} />
                  <Route path="location-report" element={<LocationOrderAnalysisReportPage portalType="vendor" />} />
                  <Route path="reports/sales-report" element={<CustomerPlaceholderPage title="Sales Report" />} />
                  <Route path="reports/pending-report" element={<CustomerPlaceholderPage title="Pending Orders Report" />} />
                  <Route path="reports/rto-analysis" element={<CustomerPlaceholderPage title="RTO Analysis" />} />
                  <Route path="placeholder/Customer Details" element={<Navigate to="../customer-details" replace />} />
                  <Route path="placeholder/:title" element={<CustomerPlaceholderPage />} />
                </Route>

                {/* Rider Routes */}
                <Route
                  path="/rider"
                  element={
                    <ProtectedRoute allowedTypes={['rider']}>
                      <RiderLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="deliveries" replace />} />
                  <Route path="deliveries" element={<RiderDeliveriesPage />} />
                  <Route path="wallet" element={<RiderCommissionWalletPage />} />
                  <Route path="earnings" element={<RiderCommissionWalletPage />} />
                  <Route path="notices" element={<RiderNoticesPage />} />
                  <Route path="profile" element={<RiderProfilePage />} />
                </Route>

                  {/* Default Fallback */}
                  <Route path="*" element={<Navigate to="/login" replace />} />
                    </Routes>
                  </React.Suspense>
              </ErrorBoundary>
            </ModalProvider>
          </BrowserRouter>
        </CompanyProvider>
      </AuthProvider>
    </PlatformProvider>
    </ThemeProvider>
  );
}

export default App;
