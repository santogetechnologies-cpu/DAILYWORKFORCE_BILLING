import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users2,
  Plus,
  Search,
  Building,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  CreditCard,
  FileQuestion,
  Compass,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  TrendingUp,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { worksService } from '../../services/worksService';
import { Customer, CustomerEnquiry, SiteSurvey, EnquirySource } from '../../types/works';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const CustomersView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { branchId, branchName, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [activeTab, setActiveTab] = useState<'customers' | 'enquiries' | 'surveys'>('customers');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [surveys, setSurveys] = useState<SiteSurvey[]>([]);
  const [search, setSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('action') === 'register_customer' ||
      params.get('action') === 'new_customer' ||
      params.get('new') === 'true'
    );
  });
  const [isAddEnquiryOpen, setIsAddEnquiryOpen] = useState(false);
  const [isAddSurveyOpen, setIsAddSurveyOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [isDeleteCustomerOpen, setIsDeleteCustomerOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Auto-open modal when triggered via Sidebar action or URL param
  useEffect(() => {
    const action = searchParams.get('action') || (location.state as any)?.action;
    const shouldOpen =
      Boolean((location.state as any)?.openNew) ||
      action === 'register_customer' ||
      action === 'new_customer' ||
      searchParams.get('new') === 'true';

    if (shouldOpen) {
      setActiveTab('customers');
      setIsAddCustomerOpen(true);
    }
  }, [location.state, location.search, searchParams]);

  const handleCloseCustomerModal = () => {
    setIsAddCustomerOpen(false);
    setCreditLimitError(null);
    if (searchParams.get('action') || (location.state as any)?.openNew) {
      navigate('/customers', { replace: true, state: {} });
    }
  };

  const getInitialCustomerForm = (code = '') => ({
    name: '',
    company_name: '',
    customer_code: code,
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    billing_address: '',
    city: 'Chennai',
    state: 'Tamil Nadu',
    credit_limit: '',
    primary_site_name: '',
    primary_site_address: '',
  });

  // Form states
  const [customerForm, setCustomerForm] = useState(() => getInitialCustomerForm());
  const [creditLimitError, setCreditLimitError] = useState<string | null>(null);

  const [enquiryForm, setEnquiryForm] = useState({
    customer_name: '',
    company_name: '',
    phone: '',
    email: '',
    source: 'whatsapp' as EnquirySource,
    estimated_budget: '500000',
    project_location: '',
    requirements_summary: '',
    assigned_to_name: 'Ramesh Sundaram (Senior PM)',
    follow_up_date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
  });

  const [surveyForm, setSurveyForm] = useState({
    enquiry_id: '',
    customer_name: '',
    phone: '',
    site_address: '',
    scheduled_date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    assigned_staff: 'S. Murugan (Site Engineer)',
    visit_charges: '1500',
    is_waived: true,
    waiver_reason: 'Waived upon contract execution (PDF Section 2.3)',
    measurements_summary: '',
    notes: '',
  });

  const loadData = () => {
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);
    setCustomers(worksService.getCustomers());
    setEnquiries(worksService.getEnquiries(activeBranchId));
    setSurveys(worksService.getSurveys(activeBranchId));
  };

  useEffect(() => {
    loadData();
    const unsubscribe = worksService.subscribe(loadData);
    return () => unsubscribe();
  }, [branchId, profile?.branch_id]);

  const showNotification = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // 2.1 Customer creation
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const rawCreditLimit = customerForm.credit_limit.trim();
    let parsedCreditLimit = 0;
    if (rawCreditLimit !== '') {
      parsedCreditLimit = Number(rawCreditLimit);
      if (!Number.isFinite(parsedCreditLimit) || parsedCreditLimit < 0) {
        setCreditLimitError('Credit limit must be 0 or greater.');
        return;
      }
    }
    setCreditLimitError(null);

    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const newCust = worksService.createCustomer({
      branch_id: activeBranchId,
      customer_code: customerForm.customer_code || `CUST-00${customers.length + 1}`,
      name: customerForm.name,
      company_name: customerForm.company_name,
      phone: customerForm.phone,
      email: customerForm.email,
      gstin: customerForm.gstin,
      pan: customerForm.pan,
      billing_address: customerForm.billing_address,
      city: customerForm.city,
      state: customerForm.state,
      credit_limit: parsedCreditLimit,
      outstanding_balance: 0,
      is_active: true,
      sites: customerForm.primary_site_name
        ? [
            {
              id: 'site-' + Date.now(),
              customer_id: '',
              site_name: customerForm.primary_site_name,
              site_address: customerForm.primary_site_address || customerForm.billing_address,
              city: customerForm.city,
              is_primary: true,
            },
          ]
        : [],
    });

    showNotification(`Customer ${newCust.name} (${newCust.customer_code}) created successfully!`);
    setCustomerForm(getInitialCustomerForm());
    handleCloseCustomerModal();
  };

  // Admin-only Customer Deletion handlers
  const handleOpenDeleteCustomer = (cust: Customer) => {
    if (!isSuperAdmin) return;
    setCustomerToDelete(cust);
    setDeleteError(null);
    setIsDeleteCustomerOpen(true);
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!customerToDelete || !isSuperAdmin) return;
    setDeleteLoading(true);
    setDeleteError(null);

    const res = await worksService.deleteCustomer(
      customerToDelete.id,
      profile?.full_name || 'Owner / Superadmin'
    );

    setDeleteLoading(false);
    if (!res.success) {
      setDeleteError(res.error || 'Failed to delete customer.');
      return;
    }

    const deletedLabel = `${customerToDelete.name} (${customerToDelete.customer_code})`;
    setIsDeleteCustomerOpen(false);
    setCustomerToDelete(null);
    showNotification(`Customer ${deletedLabel} deleted permanently.`);
  };

  // 2.2 Enquiry creation
  const handleCreateEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const num = `ENQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newEnq = worksService.createEnquiry({
      branch_id: activeBranchId,
      enquiry_number: num,
      customer_name: enquiryForm.customer_name,
      company_name: enquiryForm.company_name,
      phone: enquiryForm.phone,
      email: enquiryForm.email,
      source: enquiryForm.source,
      estimated_budget: parseFloat(enquiryForm.estimated_budget) || 0,
      project_location: enquiryForm.project_location,
      requirements_summary: enquiryForm.requirements_summary,
      assigned_to_name: enquiryForm.assigned_to_name,
      status: 'new',
      follow_up_date: enquiryForm.follow_up_date,
    });

    showNotification(`Enquiry ${newEnq.enquiry_number} logged successfully!`);
    setIsAddEnquiryOpen(false);
  };

  // 2.3 Site Survey creation
  const handleCreateSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const srvNum = `SRV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newSrv = worksService.createSurvey({
      branch_id: activeBranchId,
      survey_number: srvNum,
      enquiry_id: surveyForm.enquiry_id || undefined,
      customer_name: surveyForm.customer_name,
      phone: surveyForm.phone,
      site_address: surveyForm.site_address,
      scheduled_date: surveyForm.scheduled_date,
      assigned_staff: surveyForm.assigned_staff,
      visit_charges: parseFloat(surveyForm.visit_charges) || 0,
      is_waived: surveyForm.is_waived,
      waiver_reason: surveyForm.is_waived ? surveyForm.waiver_reason : undefined,
      measurements_summary: surveyForm.measurements_summary,
      photos_count: 0,
      notes: surveyForm.notes,
      status: 'scheduled',
    });

    if (surveyForm.enquiry_id) {
      worksService.updateEnquiryStatus(surveyForm.enquiry_id, 'survey_scheduled');
    }

    showNotification(`Site Survey ${newSrv.survey_number} scheduled for ${newSrv.scheduled_date}!`);
    setIsAddSurveyOpen(false);
  };

  // Convert Enquiry to Work Order (PDF Section 2.2 / 2.3)
  const handleConvertEnquiry = (enq: CustomerEnquiry) => {
    const work = worksService.convertEnquiryToWork(enq.id, enq.requirements_summary.slice(0, 50), enq.estimated_budget);
    showNotification(`Enquiry converted to Work Order ${work.work_number}! Client account created.`);
  };

  // Filtered queries
  const filteredCustomers = customers.filter(c => {
    const term = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.company_name && c.company_name.toLowerCase().includes(term)) ||
      c.phone.includes(term) ||
      (c.gstin && c.gstin.toLowerCase().includes(term))
    );
  });

  const filteredEnquiries = enquiries.filter(e => {
    const term = search.toLowerCase();
    return (
      e.customer_name.toLowerCase().includes(term) ||
      (e.company_name && e.company_name.toLowerCase().includes(term)) ||
      e.enquiry_number.toLowerCase().includes(term) ||
      e.project_location.toLowerCase().includes(term)
    );
  });

  const filteredSurveys = surveys.filter(s => {
    const term = search.toLowerCase();
    return (
      s.customer_name.toLowerCase().includes(term) ||
      s.survey_number.toLowerCase().includes(term) ||
      s.site_address.toLowerCase().includes(term) ||
      s.assigned_staff.toLowerCase().includes(term)
    );
  });

  const totalOutstanding = customers.reduce((sum, c) => sum + (c.outstanding_balance || 0), 0);
  const totalCreditLimit = customers.reduce((sum, c) => sum + (c.credit_limit || 0), 0);
  const totalEnquiryPipeline = enquiries.reduce((sum, e) => sum + (e.estimated_budget || 0), 0);
  const convertedEnquiries = enquiries.filter(e => e.status === 'converted').length;
  const conversionRate = enquiries.length > 0 ? Math.round((convertedEnquiries / enquiries.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Customers, Enquiries & Surveys
            </h1>
            <Badge variant="info">Module 02</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Complete lifecycle from initial customer enquiries (2.2), site surveys & measurements (2.3), to KYC customer accounts (2.1).
          </p>
        </div>

        {/* Action Button depending on Active Tab */}
        <div>
          {activeTab === 'customers' && (
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setCustomerForm(getInitialCustomerForm(`CUST-00${customers.length + 1}`));
                setCreditLimitError(null);
                setIsAddCustomerOpen(true);
              }}
            >
              Add Customer
            </Button>
          )}

          {activeTab === 'enquiries' && (
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEnquiryForm({
                  customer_name: '',
                  company_name: '',
                  phone: '',
                  email: '',
                  source: 'whatsapp',
                  estimated_budget: '500000',
                  project_location: '',
                  requirements_summary: '',
                  assigned_to_name: 'Ramesh Sundaram (Senior PM)',
                  follow_up_date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
                });
                setIsAddEnquiryOpen(true);
              }}
            >
              Log New Enquiry
            </Button>
          )}

          {activeTab === 'surveys' && (
            <Button
              variant="primary"
              icon={<Compass className="w-4 h-4" />}
              onClick={() => {
                setSurveyForm({
                  enquiry_id: '',
                  customer_name: '',
                  phone: '',
                  site_address: '',
                  scheduled_date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
                  assigned_staff: 'S. Murugan (Site Engineer)',
                  visit_charges: '1500',
                  is_waived: true,
                  waiver_reason: 'Waived upon contract execution (PDF Section 2.3)',
                  measurements_summary: '',
                  notes: '',
                });
                setIsAddSurveyOpen(true);
              }}
            >
              Schedule Site Survey
            </Button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('customers')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'customers'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users2 className="w-4 h-4" />
          <span>Customer Master & Portfolios (2.1)</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700">
            {customers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('enquiries')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'enquiries'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileQuestion className="w-4 h-4" />
          <span>Enquiries & Leads (2.2)</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-700">
            {enquiries.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('surveys')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'surveys'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Site Surveys & Visits (2.3)</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-700">
            {surveys.length}
          </span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Stats per Module Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {activeTab === 'customers' && (
          <>
            <StatCard
              title="Active Accounts"
              value={customers.length}
              subtitle="Enterprise & Individual Clients"
              icon={<Users2 className="w-5 h-5 text-brand-600" />}
            />
            <StatCard
              title="Outstanding Receivables"
              value={`₹${totalOutstanding.toLocaleString('en-IN')}`}
              subtitle="Pending customer collections"
              icon={<CreditCard className="w-5 h-5 text-amber-600" />}
            />
            <StatCard
              title="Approved Credit Limits"
              value={`₹${(totalCreditLimit / 100000).toFixed(1)}L`}
              subtitle="Cumulative exposure cap"
              icon={<Building className="w-5 h-5 text-blue-600" />}
            />
            <StatCard
              title="GST Compliance"
              value="100%"
              subtitle="Verified GSTIN rate cards"
              icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
            />
          </>
        )}

        {activeTab === 'enquiries' && (
          <>
            <StatCard
              title="Total Enquiries"
              value={enquiries.length}
              subtitle="Logged across all channels"
              icon={<FileQuestion className="w-5 h-5 text-blue-600" />}
            />
            <StatCard
              title="Pipeline Value"
              value={`₹${(totalEnquiryPipeline / 100000).toFixed(1)}L`}
              subtitle="Estimated budget of leads"
              icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
            />
            <StatCard
              title="Conversion Rate"
              value={`${conversionRate}%`}
              subtitle={`${convertedEnquiries} converted to work`}
              icon={<CheckCircle2 className="w-5 h-5 text-brand-600" />}
            />
            <StatCard
              title="Pending Surveys"
              value={enquiries.filter(e => e.status === 'survey_scheduled').length}
              subtitle="Awaiting site survey visit"
              icon={<Compass className="w-5 h-5 text-purple-600" />}
            />
          </>
        )}

        {activeTab === 'surveys' && (
          <>
            <StatCard
              title="Total Site Surveys"
              value={surveys.length}
              subtitle="Technical site inspections"
              icon={<Compass className="w-5 h-5 text-purple-600" />}
            />
            <StatCard
              title="Completed Surveys"
              value={surveys.filter(s => s.status === 'completed' || s.status === 'approved').length}
              subtitle="Measurements & photos captured"
              icon={<Check className="w-5 h-5 text-emerald-600" />}
            />
            <StatCard
              title="Scheduled / Pending"
              value={surveys.filter(s => s.status === 'scheduled').length}
              subtitle="Upcoming supervisor visits"
              icon={<Calendar className="w-5 h-5 text-amber-600" />}
            />
            <StatCard
              title="Visit Charges Policy"
              value="Waivable"
              subtitle="Refunded upon contract signing"
              icon={<CreditCard className="w-5 h-5 text-blue-600" />}
            />
          </>
        )}
      </div>

      {/* TAB 1: CUSTOMERS DIRECTORY (PDF 2.1) */}
      {activeTab === 'customers' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <CardTitle>Customer Master Records & Verified GST Profiles</CardTitle>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search customer, GST, company..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Customer Name & Code</th>
                    <th className="py-3 px-4">Company & GSTIN</th>
                    <th className="py-3 px-4">Contact Details</th>
                    <th className="py-3 px-4">Site Locations</th>
                    <th className="py-3 px-4 text-right">Credit Limit</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    {isSuperAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCustomers.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{c.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{c.customer_code}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{c.company_name || 'Individual'}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{c.gstin || 'Unregistered'}</div>
                      </td>

                      <td className="py-3.5 px-4 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{c.phone}</span>
                        </div>
                        {c.email && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{c.email}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {c.sites && c.sites.length > 0 ? (
                          <div className="space-y-0.5">
                            <span className="font-medium text-slate-800 block text-xs">
                              {c.sites[0].site_name}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate max-w-xs">
                              {c.sites[0].site_address}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No site registered</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        ₹{c.credit_limit.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-700">
                        ₹{c.outstanding_balance.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Badge variant="success" dot>Active</Badge>
                      </td>

                      {isSuperAdmin && (
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenDeleteCustomer(c)}
                            title="Delete Customer (Admin)"
                            aria-label={`Delete ${c.name}`}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={isSuperAdmin ? 8 : 7} className="text-center py-12 text-slate-400">
                        <Users2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600 text-sm">No customers registered</p>
                        <p className="text-xs text-slate-400 mt-0.5">Click "Add Customer" to create your first customer profile.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: ENQUIRIES & LEAD MANAGEMENT (PDF 2.2) */}
      {activeTab === 'enquiries' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <CardTitle>Enquiry Pipeline, Lead Assignment & Conversion (PDF 2.2)</CardTitle>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search enquiry, customer, location..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Enquiry # & Source</th>
                    <th className="py-3 px-4">Customer & Phone</th>
                    <th className="py-3 px-4">Requirements & Location</th>
                    <th className="py-3 px-4">Assigned Lead</th>
                    <th className="py-3 px-4 text-right">Budget</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredEnquiries.map(enq => (
                    <tr key={enq.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 font-mono">{enq.enquiry_number}</div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 uppercase">
                          {enq.source}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{enq.customer_name}</div>
                        <div className="text-[11px] text-slate-500">{enq.company_name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          <span>{enq.phone}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-medium text-slate-800 line-clamp-1">{enq.requirements_summary}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{enq.project_location}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700">
                        <div className="font-medium">{enq.assigned_to_name || 'Unassigned'}</div>
                        {enq.follow_up_date && (
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3" />
                            <span>Follow-up: {enq.follow_up_date}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-800">
                        ₹{enq.estimated_budget.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Badge
                          variant={
                            enq.status === 'converted'
                              ? 'success'
                              : enq.status === 'survey_scheduled'
                              ? 'info'
                              : enq.status === 'quoted'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {enq.status.replace('_', ' ')}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {enq.status !== 'converted' ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setSurveyForm({
                                  ...surveyForm,
                                  enquiry_id: enq.id,
                                  customer_name: enq.customer_name,
                                  phone: enq.phone,
                                  site_address: enq.project_location,
                                });
                                setIsAddSurveyOpen(true);
                              }}
                              title="Schedule Survey"
                              className="px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
                            >
                              Survey
                            </button>
                            <button
                              onClick={() => handleConvertEnquiry(enq)}
                              title="Convert to Work Order"
                              className="px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 flex items-center gap-1"
                            >
                              <span>Convert</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-emerald-600 font-semibold flex items-center justify-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>Converted</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredEnquiries.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <Compass className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600 text-sm">No enquiries found</p>
                        <p className="text-xs text-slate-400 mt-0.5">Click "Log New Enquiry" to register a client enquiry.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: SITE SURVEYS & VISITS (PDF 2.3) */}
      {activeTab === 'surveys' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <CardTitle>Technical Site Surveys, Dimension Capture & Visit Fee Tracking (PDF 2.3)</CardTitle>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search survey, site, engineer..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Survey # & Date</th>
                    <th className="py-3 px-4">Client & Site Address</th>
                    <th className="py-3 px-4">Assigned Engineer</th>
                    <th className="py-3 px-4">Measurements & Photos</th>
                    <th className="py-3 px-4 text-right">Visit Charges</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredSurveys.map(srv => (
                    <tr key={srv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 font-mono">{srv.survey_number}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{srv.scheduled_date}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{srv.customer_name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 max-w-xs">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{srv.site_address}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700">
                        <div className="font-medium">{srv.assigned_staff}</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        {srv.measurements_summary ? (
                          <div>
                            <div className="text-slate-800 line-clamp-1 font-mono text-[11px]">
                              {srv.measurements_summary}
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <Camera className="w-3 h-3 text-brand-600" />
                              <span>{srv.photos_count} Site photos attached</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Pending inspection</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="font-mono font-semibold text-slate-800">
                          ₹{srv.visit_charges.toLocaleString('en-IN')}
                        </div>
                        {srv.is_waived ? (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 font-medium">
                            Waived (Contract)
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600">
                            Chargeable
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Badge
                          variant={
                            srv.status === 'completed' || srv.status === 'approved'
                              ? 'success'
                              : srv.status === 'in_progress'
                              ? 'warning'
                              : 'info'
                          }
                        >
                          {srv.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {filteredSurveys.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-slate-400">
                        <Camera className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600 text-sm">No site surveys found</p>
                        <p className="text-xs text-slate-400 mt-0.5">Click "Schedule Site Survey" to schedule a site inspection.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* MODAL 1: ADD CUSTOMER (2.1) */}
      <Modal
        isOpen={isAddCustomerOpen}
        onClose={handleCloseCustomerModal}
        title="Register New Customer"
        description="Add customer KYC, tax registration and initial site project address."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] rounded-xl text-xs">
            <span className="text-[var(--erp-text-secondary)] font-medium flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[var(--erp-emerald)] shrink-0" />
              <span>Operating Branch Assignment:</span>
            </span>
            <span className="font-semibold text-[var(--erp-emerald)] bg-[var(--erp-bg-card)] px-2.5 py-0.5 rounded-lg border border-[var(--erp-border)]">
              {branchName} {!isSuperAdmin && <span className="text-[10px] text-[var(--erp-text-secondary)] font-normal">(Manager Locked)</span>}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Contact Person Name"
              required
              placeholder="Enter customer name"
              value={customerForm.name}
              onChange={e => setCustomerForm({ ...customerForm, name: e.target.value })}
            />
            <Input
              label="Company / Entity Name"
              placeholder="e.g. Metro Developers Ltd"
              value={customerForm.company_name}
              onChange={e => setCustomerForm({ ...customerForm, company_name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Number"
              required
              placeholder="+91 98400 11223"
              value={customerForm.phone}
              onChange={e => setCustomerForm({ ...customerForm, phone: e.target.value })}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="accounts@company.com"
              value={customerForm.email}
              onChange={e => setCustomerForm({ ...customerForm, email: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="GSTIN"
              placeholder="e.g. 33AABCM1234F1Z1"
              value={customerForm.gstin}
              onChange={e => setCustomerForm({ ...customerForm, gstin: e.target.value })}
            />
            <Input
              label="PAN"
              placeholder="e.g. AABCM1234F"
              value={customerForm.pan}
              onChange={e => setCustomerForm({ ...customerForm, pan: e.target.value })}
            />
            <Input
              label="Credit Limit (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter credit limit"
              error={creditLimitError || undefined}
              value={customerForm.credit_limit}
              onChange={e => {
                const value = e.target.value;
                setCustomerForm({ ...customerForm, credit_limit: value });
                if (value.trim() !== '' && (Number.isNaN(Number(value)) || Number(value) < 0)) {
                  setCreditLimitError('Credit limit must be 0 or greater.');
                } else {
                  setCreditLimitError(null);
                }
              }}
            />
          </div>

          <Input
            label="Registered Billing Address"
            placeholder="Official billing address..."
            value={customerForm.billing_address}
            onChange={e => setCustomerForm({ ...customerForm, billing_address: e.target.value })}
          />

          <div className="p-4 bg-[var(--erp-bg-elevated)] rounded-xl border border-[var(--erp-border)] space-y-3">
            <h4 className="text-xs font-semibold text-[var(--erp-text-primary)] uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--erp-emerald)] shrink-0" />
              <span>Primary Project Site Location</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Site Name / Building Block"
                placeholder="e.g. Metro Plaza Commercial Tower A"
                value={customerForm.primary_site_name}
                onChange={e => setCustomerForm({ ...customerForm, primary_site_name: e.target.value })}
              />
              <Input
                label="Site Execution Address"
                placeholder="Physical site address..."
                value={customerForm.primary_site_address}
                onChange={e => setCustomerForm({ ...customerForm, primary_site_address: e.target.value })}
              />
            </div>
          </div>

          <div className="sticky -bottom-5 -mx-6 px-6 py-4 mt-2 bg-[var(--erp-bg-card)] border-t border-[var(--erp-border)] flex items-center justify-end gap-2.5 z-10">
            <Button type="button" variant="secondary" onClick={handleCloseCustomerModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Register Customer
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: LOG ENQUIRY (2.2) */}
      <Modal
        isOpen={isAddEnquiryOpen}
        onClose={() => setIsAddEnquiryOpen(false)}
        title="Log New Customer Enquiry (PDF 2.2)"
        description="Record prospective client lead, budget, site location and assign project manager."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateEnquiry} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Contact Person Name"
              required
              placeholder="e.g. Rajiv Menon"
              value={enquiryForm.customer_name}
              onChange={e => setEnquiryForm({ ...enquiryForm, customer_name: e.target.value })}
            />
            <Input
              label="Company / Firm Name (Optional)"
              placeholder="e.g. Menon Architects"
              value={enquiryForm.company_name}
              onChange={e => setEnquiryForm({ ...enquiryForm, company_name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Phone Number"
              required
              placeholder="+91 98400 99887"
              value={enquiryForm.phone}
              onChange={e => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="client@domain.com"
              value={enquiryForm.email}
              onChange={e => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
            />
            <Select
              label="Enquiry Source"
              value={enquiryForm.source}
              onChange={e => setEnquiryForm({ ...enquiryForm, source: e.target.value as EnquirySource })}
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="call">Phone Call</option>
              <option value="website">Website Form</option>
              <option value="referral">Referral / Architect</option>
              <option value="walk_in">Walk-in</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Estimated Budget (₹)"
              type="number"
              required
              value={enquiryForm.estimated_budget}
              onChange={e => setEnquiryForm({ ...enquiryForm, estimated_budget: e.target.value })}
            />
            <Input
              label="Follow-up Date"
              type="date"
              value={enquiryForm.follow_up_date}
              onChange={e => setEnquiryForm({ ...enquiryForm, follow_up_date: e.target.value })}
            />
          </div>

          <Input
            label="Project Site Location"
            required
            placeholder="e.g. Plot 14, OMR IT Corridor, Sholinganallur, Chennai"
            value={enquiryForm.project_location}
            onChange={e => setEnquiryForm({ ...enquiryForm, project_location: e.target.value })}
          />

          <Textarea
            label="Requirements Summary"
            rows={3}
            required
            placeholder="Describe work scope, material preferences, architectural requirements..."
            value={enquiryForm.requirements_summary}
            onChange={e => setEnquiryForm({ ...enquiryForm, requirements_summary: e.target.value })}
          />

          <div className="sticky -bottom-5 -mx-6 px-6 py-4 mt-2 bg-[var(--erp-bg-card)] border-t border-[var(--erp-border)] flex items-center justify-end gap-2.5 z-10">
            <Button type="button" variant="secondary" onClick={() => setIsAddEnquiryOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save &amp; Log Enquiry
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: SCHEDULE SITE SURVEY (2.3) */}
      <Modal
        isOpen={isAddSurveyOpen}
        onClose={() => setIsAddSurveyOpen(false)}
        title="Schedule Technical Site Survey (PDF 2.3)"
        description="Assign site engineer for laser measurements, access verification and site photos."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateSurvey} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Contact Name"
              required
              placeholder="Enter customer name"
              value={surveyForm.customer_name}
              onChange={e => setSurveyForm({ ...surveyForm, customer_name: e.target.value })}
            />
            <Input
              label="Phone Number"
              required
              placeholder="+91 98400 11223"
              value={surveyForm.phone}
              onChange={e => setSurveyForm({ ...surveyForm, phone: e.target.value })}
            />
          </div>

          <Input
            label="Physical Site Address"
            required
            placeholder="Complete address for site inspection..."
            value={surveyForm.site_address}
            onChange={e => setSurveyForm({ ...surveyForm, site_address: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Survey Date"
              type="date"
              required
              value={surveyForm.scheduled_date}
              onChange={e => setSurveyForm({ ...surveyForm, scheduled_date: e.target.value })}
            />
            <Input
              label="Assigned Site Engineer / Supervisor"
              required
              placeholder="e.g. S. Murugan (Site Engineer)"
              value={surveyForm.assigned_staff}
              onChange={e => setSurveyForm({ ...surveyForm, assigned_staff: e.target.value })}
            />
          </div>

          <div className="p-4 bg-[var(--erp-bg-elevated)] rounded-xl border border-[var(--erp-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[var(--erp-text-primary)] uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[var(--erp-emerald)] shrink-0" />
                <span>Visit Charges &amp; Waiver Policy (PDF 2.3)</span>
              </h4>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[var(--erp-text-primary)]">
                <input
                  type="checkbox"
                  checked={surveyForm.is_waived}
                  onChange={e => setSurveyForm({ ...surveyForm, is_waived: e.target.checked })}
                  className="rounded border-[var(--erp-border)] text-[var(--erp-emerald)] focus:ring-[#126F62]/25"
                />
                <span>Waive Fee (Credited on Contract)</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Standard Visit Charge (₹)"
                type="number"
                value={surveyForm.visit_charges}
                onChange={e => setSurveyForm({ ...surveyForm, visit_charges: e.target.value })}
              />
              <Input
                label="Waiver Reason / Policy Terms"
                placeholder="e.g. Waived upon contract execution"
                disabled={!surveyForm.is_waived}
                value={surveyForm.waiver_reason}
                onChange={e => setSurveyForm({ ...surveyForm, waiver_reason: e.target.value })}
              />
            </div>
          </div>

          <Textarea
            label="Initial Measurement Notes / Site Access Notes"
            rows={2}
            placeholder="e.g. Check power supply, vehicle approach road, crane access..."
            value={surveyForm.notes}
            onChange={e => setSurveyForm({ ...surveyForm, notes: e.target.value })}
          />

          <div className="sticky -bottom-5 -mx-6 px-6 py-4 mt-2 bg-[var(--erp-bg-card)] border-t border-[var(--erp-border)] flex items-center justify-end gap-2.5 z-10">
            <Button type="button" variant="secondary" onClick={() => setIsAddSurveyOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm &amp; Schedule Survey
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 4: ADMIN CONFIRM CUSTOMER DELETION */}
      <Modal
        isOpen={isDeleteCustomerOpen}
        onClose={() => !deleteLoading && setIsDeleteCustomerOpen(false)}
        title="Confirm Customer Deletion"
        description="Permanently remove this customer profile from the ERP."
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h4 className="text-sm font-bold text-rose-900">
                Delete customer permanently?
              </h4>
              <p className="text-xs text-rose-700 leading-relaxed">
                You are about to remove{' '}
                <strong className="font-semibold">{customerToDelete?.name}</strong>{' '}
                (<span className="font-mono">{customerToDelete?.customer_code}</span>)
                {customerToDelete?.company_name ? ` — ${customerToDelete.company_name}` : ''}.
              </p>
            </div>
          </div>

          {deleteError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{deleteError}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-secondary)] text-[11px] leading-relaxed">
            <strong>Notice:</strong> This removes the customer from Supabase and local cache, cascades registered customer sites, and logs an immutable audit entry. This cannot be undone.
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--erp-border)]">
            <Button
              type="button"
              variant="outline"
              disabled={deleteLoading}
              onClick={() => setIsDeleteCustomerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleteLoading}
              isLoading={deleteLoading}
              onClick={handleConfirmDeleteCustomer}
              icon={!deleteLoading ? <Trash2 className="w-3.5 h-3.5" /> : undefined}
            >
              {deleteLoading ? 'Deleting...' : 'Delete Customer'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
