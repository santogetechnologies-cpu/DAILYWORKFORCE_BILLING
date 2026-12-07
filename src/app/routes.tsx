import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardView } from '../features/dashboard/DashboardView';
import { WorkerMaster } from '../features/workforce/WorkerMaster';
import { WorkforceAllotmentView } from '../features/workforce/WorkforceAllotmentView';
import { AttendanceManager } from '../features/attendance/AttendanceManager';
import { LabourCostAllocationView } from '../features/workforce/LabourCostAllocationView';
import { WorkerAdvancesView } from '../features/workforce/WorkerAdvancesView';
import { WorksListView } from '../features/works/WorksListView';
import { WorkDetailView } from '../features/works/WorkDetailView';
import { CustomersView } from '../features/customers/CustomersView';
import { SiteExpensesView } from '../features/expenses/SiteExpensesView';
import { ImprestFloatView } from '../features/expenses/ImprestFloatView';
import { SiteProfitabilityView } from '../features/finance/SiteProfitabilityView';
import { QuotationsListView } from '../features/quotations/QuotationsListView';
import { QuotationBuilderView } from '../features/quotations/QuotationBuilderView';
import { ContractsListView } from '../features/contracts/ContractsListView';
import { InvoicesListView } from '../features/billing/InvoicesListView';
import { RABillCreatorView } from '../features/billing/RABillCreatorView';
import { RetentionLedgerView } from '../features/billing/RetentionLedgerView';
import { InventoryDashboardView } from '../features/inventory/InventoryDashboardView';
import { ItemMasterView } from '../features/inventory/ItemMasterView';
import { StockAvailabilityView } from '../features/inventory/StockAvailabilityView';
import { LowOutStockView } from '../features/inventory/LowOutStockView';
import { StockInwardAndPurchaseView } from '../features/inventory/StockInwardAndPurchaseView';
import { StockOutwardView } from '../features/inventory/StockOutwardView';
import { StockLedgerView } from '../features/inventory/StockLedgerView';
import { StockAdjustmentsView } from '../features/inventory/StockAdjustmentsView';
import { StockReportsView } from '../features/inventory/StockReportsView';
import { MaterialRequisitionsView } from '../features/inventory/MaterialRequisitionsView';
import { StockTransfersView } from '../features/inventory/StockTransfersView';
import { MaterialReconciliationView } from '../features/inventory/MaterialReconciliationView';
import { ToolsRegisterView } from '../features/inventory/ToolsRegisterView';
import { MeasurementSheetsView } from '../features/measurements/MeasurementSheetsView';
import { WorkVariationsView } from '../features/measurements/WorkVariationsView';
import { HandoverCertificatesView } from '../features/measurements/HandoverCertificatesView';
import { VendorsDirectoryView } from '../features/vendors/VendorsDirectoryView';
import { SubcontractOrdersView } from '../features/vendors/SubcontractOrdersView';
import { SubcontractBillsView } from '../features/vendors/SubcontractBillsView';
import { VendorDisbursementsView } from '../features/vendors/VendorDisbursementsView';
import { PayrollRunsListView } from '../features/payroll/PayrollRunsListView';
import { PayrollProcessingWizard } from '../features/payroll/PayrollProcessingWizard';
import { WorkerLoansView } from '../features/payroll/WorkerLoansView';
import { PayslipViewer } from '../features/payroll/PayslipViewer';
import { IndustryWorkflowsHub } from '../features/industry/IndustryWorkflowsHub';
import { ServicesDashboardView } from '../features/services/ServicesDashboardView';
import { AdministrationView } from '../features/administration/AdministrationView';
import { LoginView } from '../features/auth/LoginView';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Authentication Route */}
      <Route path="/login" element={<LoginView />} />

      {/* Default Redirect to Dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <DashboardView />
          </ProtectedRoute>
        } 
      />

      {/* Module 02: Customers & Enquiries */}
      <Route 
        path="/customers" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer']}>
            <CustomersView />
          </ProtectedRoute>
        } 
      />

      {/* Module 03: Works & Projects */}
      <Route 
        path="/works" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper', 'worker', 'customer']}>
            <WorksListView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/works/:id" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper', 'worker', 'customer']}>
            <WorkDetailView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/industry" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'storekeeper']}>
            <IndustryWorkflowsHub />
          </ProtectedRoute>
        } 
      />

      {/* Module 04: Quotations & Contracts */}
      <Route 
        path="/quotations" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'customer']}>
            <QuotationsListView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/quotations/new" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <QuotationBuilderView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/contracts" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'customer']}>
            <ContractsListView />
          </ProtectedRoute>
        } 
      />

      {/* Module 05: Workforce & Attendance */}
      <Route path="/workforce" element={<Navigate to="/workforce/workers" replace />} />
      <Route 
        path="/workforce/workers" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant']}>
            <WorkerMaster />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workforce/allotment" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor']}>
            <WorkforceAllotmentView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workforce/attendance" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant', 'worker']}>
            <AttendanceManager />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workforce/cost-allocation" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <LabourCostAllocationView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workforce/advances" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'worker']}>
            <WorkerAdvancesView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workforce/loans" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'worker']}>
            <WorkerLoansView />
          </ProtectedRoute>
        } 
      />

      {/* Module 06: Payroll, Salary & Exit Clearances */}
      <Route 
        path="/payroll" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'worker']}>
            <PayrollRunsListView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/payroll/:id" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <PayrollProcessingWizard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/payroll/:runId/payslip/:workerId" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'worker']}>
            <PayslipViewer />
          </ProtectedRoute>
        } 
      />

      {/* Phase 5 Active: Measurements, Variations & Handover */}
      <Route 
        path="/measurements" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant', 'customer']}>
            <MeasurementSheetsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/variations" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant', 'customer']}>
            <WorkVariationsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/handover" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'customer']}>
            <HandoverCertificatesView />
          </ProtectedRoute>
        } 
      />

      {/* Module 07: Materials, Enterprise Stock Management & Tool Registers */}
      <Route 
        path="/inventory" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker']}>
            <InventoryDashboardView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/items" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker']}>
            <ItemMasterView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/availability" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker']}>
            <StockAvailabilityView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/low-stock" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor']}>
            <LowOutStockView mode="low" />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/out-of-stock" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor']}>
            <LowOutStockView mode="out" />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/inward" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'accountant']}>
            <StockInwardAndPurchaseView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/outward" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor']}>
            <StockOutwardView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/ledger" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'accountant', 'site_supervisor']}>
            <StockLedgerView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/adjustments" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'accountant']}>
            <StockAdjustmentsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/reports" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'accountant']}>
            <StockReportsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/requisitions" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor']}>
            <MaterialRequisitionsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/transfers" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper']}>
            <StockTransfersView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/reconciliation" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'accountant']}>
            <MaterialReconciliationView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/inventory/tools" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker']}>
            <ToolsRegisterView />
          </ProtectedRoute>
        } 
      />

      {/* Module 08: Billing & RA Bills */}
      <Route 
        path="/billing" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer']}>
            <InvoicesListView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/billing/new" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <RABillCreatorView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/billing/retention" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <RetentionLedgerView />
          </ProtectedRoute>
        } 
      />

      {/* Module 09: Vendors & Subcontractors */}
      <Route 
        path="/vendors" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper']}>
            <VendorsDirectoryView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/vendors/orders" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <SubcontractOrdersView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/vendors/bills" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <SubcontractBillsView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/vendors/payments" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <VendorDisbursementsView />
          </ProtectedRoute>
        } 
      />

      {/* Module 10: Expenses, Imprest Float & Site P&L */}
      <Route 
        path="/expenses" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor']}>
            <SiteExpensesView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/expenses/imprest" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor']}>
            <ImprestFloatView />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/finance/profitability" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant']}>
            <SiteProfitabilityView />
          </ProtectedRoute>
        } 
      />

      {/* Module 11: Services, AMC & Warranty */}
      <Route 
        path="/services" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper', 'worker', 'customer']}>
            <ServicesDashboardView />
          </ProtectedRoute>
        } 
      />

      {/* Module 12: Administration, Numbering & Audit Controls */}
      <Route 
        path="/admin" 
        element={
          <ProtectedRoute allowedRoles={['owner_superadmin', 'superadmin', 'owner']}>
            <AdministrationView />
          </ProtectedRoute>
        } 
      />

      {/* Fallback to dashboard */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
