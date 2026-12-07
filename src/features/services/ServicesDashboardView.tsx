import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  DollarSign, 
  Building2, 
  Package
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { servicesEngine } from '../../services/servicesEngine';
import { worksService } from '../../services/worksService';
import { workforceService } from '../../services/workforceService';
import { 
  ServiceTicket, 
  AMCContract, 
  WarrantyClaim, 
  TicketPriority,
  AMCFrequency,
  WarrantyRootCause
} from '../../types/services';
import { Customer, Work } from '../../types/works';
import { Worker } from '../../types/workforce';

export const ServicesDashboardView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tickets' | 'amc' | 'warranty'>('tickets');
  const [tickets, setTickets] = useState<ServiceTicket[]>([]);
  const [amcContracts, setAMCContracts] = useState<AMCContract[]>([]);
  const [warrantyClaims, setWarrantyClaims] = useState<WarrantyClaim[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);
  const [isNewAMCOpen, setIsNewAMCOpen] = useState(false);
  const [isNewWarrantyOpen, setIsNewWarrantyOpen] = useState(false);
  const [resolvingTicket, setResolvingTicket] = useState<ServiceTicket | null>(null);
  const [addingSparesTicket, setAddingSparesTicket] = useState<ServiceTicket | null>(null);

  // New Ticket State
  const [ticketCustomerId, setTicketCustomerId] = useState('');
  const [ticketWorkId, setTicketWorkId] = useState('');
  const [ticketTitle, setTicketTitle] = useState('');
  const [serviceType, setServiceType] = useState('plumbing_leak');
  const [ticketPriority, setTicketPriority] = useState<TicketPriority>('high');
  const [ticketIssue, setTicketIssue] = useState('');
  const [ticketAddress, setTicketAddress] = useState('');
  const [ticketContact, setTicketContact] = useState('');
  const [ticketTechId, setTicketTechId] = useState('');
  const [ticketDate, setTicketDate] = useState('');
  const [isWarrantyTicket, setIsWarrantyTicket] = useState(false);

  // Resolve Ticket State
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [laborHours, setLaborHours] = useState('');
  const [rating, setRating] = useState(5);

  // Spare Part State
  const [spareName, setSpareName] = useState('');
  const [spareQty, setSpareQty] = useState('');
  const [spareRate, setSpareRate] = useState('');

  // New AMC State
  const [amcCustomerId, setAMCCustomerId] = useState('');
  const [amcTitle, setAMCTitle] = useState('');
  const [amcScope, setAMCScope] = useState('');
  const [amcStartDate, setAMCStartDate] = useState('');
  const [amcEndDate, setAMCEndDate] = useState('');
  const [amcFrequency, setAMCFrequency] = useState<AMCFrequency>('quarterly');
  const [amcValue, setAMCValue] = useState('');
  const [amcVisitsCount, setAMCVisitsCount] = useState('');

  // New Warranty Claim State
  const [warWorkId, setWarWorkId] = useState('');
  const [warCustomerId, setWarCustomerId] = useState('');
  const [warTitle, setWarTitle] = useState('');
  const [warDescription, setWarDescription] = useState('');
  const [warRootCause, setWarRootCause] = useState<WarrantyRootCause>('material_defect');
  const [warLabourCost, setWarLabourCost] = useState('');
  const [warMaterialCost, setWarMaterialCost] = useState('');
  const [warVendorRecoverable, setWarVendorRecoverable] = useState(false);

  const loadData = () => {
    setTickets(servicesEngine.getServiceTickets());
    setAMCContracts(servicesEngine.getAMCContracts());
    setWarrantyClaims(servicesEngine.getWarrantyClaims());
    setCustomers(worksService.getCustomers());
    setWorks(worksService.getWorks());
    setWorkers(workforceService.getWorkers());
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    servicesEngine.createServiceTicket({
      customer_id: ticketCustomerId,
      work_id: ticketWorkId || undefined,
      service_type: serviceType,
      priority: ticketPriority,
      title: ticketTitle,
      issue_description: ticketIssue,
      site_location_address: ticketAddress,
      contact_person: ticketContact,
      assigned_technician_id: ticketTechId,
      scheduled_date: ticketDate,
      is_under_warranty: isWarrantyTicket,
    });
    setTicketCustomerId('');
    setTicketWorkId('');
    setTicketTitle('');
    setTicketIssue('');
    setTicketAddress('');
    setTicketContact('');
    setTicketTechId('');
    setTicketDate('');
    setIsWarrantyTicket(false);
    setIsNewTicketOpen(false);
    loadData();
  };

  const handleResolveTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingTicket) return;
    servicesEngine.resolveServiceTicket(resolvingTicket.id, {
      resolution_summary: resolutionSummary,
      technician_labor_hours: Number(laborHours) || 0,
      customer_rating: Number(rating),
      is_under_warranty: resolvingTicket.is_under_warranty,
    });
    setResolutionSummary('');
    setLaborHours('');
    setResolvingTicket(null);
    loadData();
  };

  const handleAddSpare = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingSparesTicket) return;
    servicesEngine.addSpareToTicket(addingSparesTicket.id, {
      item_name: spareName,
      quantity: Number(spareQty) || 0,
      unit_price: Number(spareRate) || 0,
    });
    setSpareName('');
    setSpareQty('');
    setSpareRate('');
    setAddingSparesTicket(null);
    loadData();
  };

  const handleCreateAMC = (e: React.FormEvent) => {
    e.preventDefault();
    servicesEngine.createAMCContract({
      customer_id: amcCustomerId,
      title: amcTitle,
      equipment_or_site_scope: amcScope,
      start_date: amcStartDate,
      end_date: amcEndDate,
      billing_frequency: amcFrequency,
      contract_value: Number(amcValue) || 0,
      total_visits_included: Number(amcVisitsCount) || 0,
    });
    setAMCCustomerId('');
    setAMCTitle('');
    setAMCScope('');
    setAMCStartDate('');
    setAMCEndDate('');
    setAMCValue('');
    setAMCVisitsCount('');
    setIsNewAMCOpen(false);
    loadData();
  };

  const handleCompleteVisit = (visitId: string) => {
    servicesEngine.completeAMCVisit(visitId, 'Routine quarterly inspection, valve greasing and pressure calibration certified.');
    loadData();
  };

  const handleCreateWarranty = (e: React.FormEvent) => {
    e.preventDefault();
    servicesEngine.createWarrantyClaim({
      work_id: warWorkId,
      customer_id: warCustomerId,
      defect_title: warTitle,
      defect_description: warDescription,
      root_cause: warRootCause,
      rectification_cost_labour: Number(warLabourCost) || 0,
      rectification_cost_material: Number(warMaterialCost) || 0,
      is_recoverable_from_vendor: warVendorRecoverable,
      vendor_recovery_amount: warVendorRecoverable ? (Number(warMaterialCost) || 0) : 0,
      assigned_technician_id: ticketTechId,
    });
    setWarWorkId('');
    setWarCustomerId('');
    setWarTitle('');
    setWarDescription('');
    setWarLabourCost('');
    setWarMaterialCost('');
    setWarVendorRecoverable(false);
    setIsNewWarrantyOpen(false);
    loadData();
  };

  // KPIs
  const totalTicketRevenue = tickets.reduce((acc, t) => acc + t.total_service_charge, 0);
  const activeAMCValue = amcContracts.filter(a => a.status === 'active').reduce((acc, a) => acc + a.contract_value, 0);
  const totalWarrantyCost = warrantyClaims.reduce((acc, w) => acc + w.total_rectification_cost, 0);
  const activeTicketCount = tickets.filter(t => t.status !== 'closed' && t.status !== 'resolved').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Services, AMC & Warranty Management
            </h1>
            <Badge variant="outline" className="border-teal-300 text-teal-800 bg-teal-50 text-xs">
              Module 11
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Service call tickets, technician dispatch, spare parts, Annual Maintenance Contracts (AMC) & warranty claims
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'tickets' && (
            <Button
              onClick={() => setIsNewTicketOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Log Service Ticket</span>
            </Button>
          )}

          {activeTab === 'amc' && (
            <Button
              onClick={() => setIsNewAMCOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create AMC Contract</span>
            </Button>
          )}

          {activeTab === 'warranty' && (
            <Button
              onClick={() => setIsNewWarrantyOpen(true)}
              className="bg-red-600 hover:bg-red-700 text-white flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Register Warranty Claim</span>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Tickets Queue</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">
            {activeTicketCount} Tickets
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Logged or Dispatched in field</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Invoiced Service Value</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalTicketRevenue.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Inspection fees + labor + spares</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active AMC Contract Value</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-indigo-700 mt-2">
            ₹{activeAMCValue.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Recurring maintenance agreements</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Warranty Rectification Cost</span>
            <div className="p-2 bg-red-50 text-red-600 rounded-lg">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-red-600 mt-2">
            ₹{totalWarrantyCost.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Covered defects & manufacturer RMA</span>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-6">
        <button
          onClick={() => setActiveTab('tickets')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'tickets'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Service Tickets & Field Dispatch ({tickets.length})
        </button>
        <button
          onClick={() => setActiveTab('amc')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'amc'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Annual Maintenance Contracts (AMC) ({amcContracts.length})
        </button>
        <button
          onClick={() => setActiveTab('warranty')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 ${
            activeTab === 'warranty'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Warranty Claims & Defect Liability ({warrantyClaims.length})
        </button>
      </div>

      {/* TAB 1: SERVICE TICKETS */}
      {activeTab === 'tickets' && (
        <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search ticket number, customer or issue..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 bg-slate-50 border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 font-semibold">Ticket #</th>
                  <th className="py-3 px-3 font-semibold">Customer & Location</th>
                  <th className="py-3 px-3 font-semibold">Issue Title & Scope</th>
                  <th className="py-3 px-3 font-semibold text-center">Priority</th>
                  <th className="py-3 px-3 font-semibold">Technician & Visit</th>
                  <th className="py-3 px-3 font-semibold text-right">Spares Used</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Charge</th>
                  <th className="py-3 px-3 font-semibold text-center">Status</th>
                  <th className="py-3 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map(ticket => (
                  <tr key={ticket.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-slate-900">
                      {ticket.ticket_number}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{ticket.customer?.name}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">{ticket.site_location_address}</div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{ticket.title}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">{ticket.issue_description}</div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge
                        variant={
                          ticket.priority === 'emergency'
                            ? 'danger'
                            : ticket.priority === 'high'
                            ? 'warning'
                            : 'outline'
                        }
                        className="uppercase text-[10px]"
                      >
                        {ticket.priority}
                      </Badge>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800">{ticket.technician?.full_name || 'Unassigned'}</div>
                      <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>{ticket.scheduled_date}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      {ticket.spares_cost > 0 ? (
                        <div>₹{ticket.spares_cost.toLocaleString('en-IN')}</div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-sm">
                      {ticket.is_under_warranty ? (
                        <span className="text-emerald-600 font-medium text-xs">Under Warranty (₹0)</span>
                      ) : (
                        `₹${ticket.total_service_charge.toLocaleString('en-IN')}`
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge variant={ticket.status === 'resolved' ? 'success' : 'info'}>
                        {ticket.status.toUpperCase()}
                      </Badge>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {ticket.status !== 'resolved' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setAddingSparesTicket(ticket)}
                              className="h-7 text-xs"
                            >
                              <Package className="w-3.5 h-3.5 mr-1" />
                              <span>+ Spare</span>
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                setResolvingTicket(ticket);
                                setResolutionSummary('');
                              }}
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              <span>Resolve</span>
                            </Button>
                          </>
                        )}
                        {ticket.status === 'resolved' && (
                          <span className="text-xs text-slate-500 font-mono">★ {ticket.customer_rating}/5 Rated</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 2: AMC CONTRACTS */}
      {activeTab === 'amc' && (
        <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 font-semibold">Contract #</th>
                  <th className="py-3 px-3 font-semibold">Customer & Scope</th>
                  <th className="py-3 px-3 font-semibold">Period & Frequency</th>
                  <th className="py-3 px-3 font-semibold text-right">Contract Value</th>
                  <th className="py-3 px-3 font-semibold text-center">Preventive Visits Progress</th>
                  <th className="py-3 px-3 font-semibold text-center">SLA Response</th>
                  <th className="py-3 px-3 font-semibold text-center">Status</th>
                  <th className="py-3 px-3 font-semibold text-right">Scheduled Visits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {amcContracts.map(amc => (
                  <tr key={amc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-slate-900">
                      {amc.contract_number}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{amc.title}</div>
                      <div className="text-[11px] text-slate-600 font-medium">{amc.customer?.name}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-xs">{amc.equipment_or_site_scope}</div>
                    </td>

                    <td className="py-3 px-3 font-mono text-[11px]">
                      <div>{amc.start_date} to {amc.end_date}</div>
                      <div className="capitalize text-slate-500">{amc.billing_frequency} Billing</div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-sm">
                      ₹{amc.contract_value.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <div className="font-semibold text-slate-900 font-mono">
                        {amc.completed_visits_count} / {amc.total_visits_included} Done
                      </div>
                      <div className="w-24 bg-slate-200 rounded-full h-1.5 mx-auto mt-1 overflow-hidden">
                        <div 
                          className="bg-emerald-600 h-1.5 rounded-full" 
                          style={{ width: `${Math.min(100, (amc.completed_visits_count / amc.total_visits_included) * 100)}%` }}
                        />
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {amc.sla_response_hours} hrs SLA
                      </Badge>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge variant={amc.status === 'active' ? 'success' : 'warning'}>
                        {amc.status.toUpperCase()}
                      </Badge>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="space-y-1">
                        {amc.visits?.slice(0, 2).map(visit => (
                          <div key={visit.id} className="text-[11px] flex items-center justify-end gap-2 font-mono">
                            <span>#{visit.visit_number} ({visit.scheduled_date})</span>
                            {visit.checklist_status === 'completed' ? (
                              <span className="text-emerald-600 font-bold">✓</span>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleCompleteVisit(visit.id)}
                                className="h-5 px-1 text-[10px] text-blue-600 hover:text-blue-800"
                              >
                                Certify
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: WARRANTY CLAIMS */}
      {activeTab === 'warranty' && (
        <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 font-semibold">Claim #</th>
                  <th className="py-3 px-3 font-semibold">Linked Work & Customer</th>
                  <th className="py-3 px-3 font-semibold">Defect Description</th>
                  <th className="py-3 px-3 font-semibold text-center">Root Cause</th>
                  <th className="py-3 px-3 font-semibold text-right">Rectification Cost</th>
                  <th className="py-3 px-3 font-semibold text-right">Vendor Recoverable</th>
                  <th className="py-3 px-3 font-semibold text-center">Status</th>
                  <th className="py-3 px-3 font-semibold text-right">Resolution Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warrantyClaims.map(claim => (
                  <tr key={claim.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-slate-900">
                      {claim.claim_number}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{claim.work?.work_number}</div>
                      <div className="text-[11px] text-slate-500">{claim.customer?.name}</div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{claim.defect_title}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">{claim.defect_description}</div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {claim.root_cause.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-medium text-red-600">
                      ₹{claim.total_rectification_cost.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-emerald-600">
                      {claim.is_recoverable_from_vendor ? (
                        <span>+₹{claim.vendor_recovery_amount.toLocaleString('en-IN')}</span>
                      ) : (
                        <span className="text-slate-400">Non-recov</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <Badge variant={claim.status === 'rectified' ? 'success' : 'warning'}>
                        {claim.status.toUpperCase()}
                      </Badge>
                    </td>

                    <td className="py-3 px-3 text-right text-[11px] text-slate-600 truncate max-w-xs">
                      {claim.resolution_notes || 'Rectification under inspection'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal: New Service Ticket */}
      <Modal
        isOpen={isNewTicketOpen}
        onClose={() => setIsNewTicketOpen(false)}
        title="Dispatch Field Service Call Ticket"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Customer
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={ticketCustomerId}
                onChange={e => setTicketCustomerId(e.target.value)}
                required
              >
                <option value="">Select customer...</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Linked Work / Site (Optional)
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={ticketWorkId}
                onChange={e => setTicketWorkId(e.target.value)}
              >
                <option value="">Standalone Service Call</option>
                {works.map(w => (
                  <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Issue Title
            </label>
            <Input
              required
              value={ticketTitle}
              onChange={e => setTicketTitle(e.target.value)}
              placeholder="e.g. Hydro-pneumatic pump seal blowout"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Service Trade Type
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={serviceType}
                onChange={e => setServiceType(e.target.value)}
              >
                <option value="plumbing_leak">Plumbing & Valves</option>
                <option value="hvac_repair">HVAC & Chillers</option>
                <option value="electrical_short">Electrical & Panels</option>
                <option value="carpentry_hinge">Joinery & Hardware</option>
                <option value="routine_check">Preventive Audit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Priority
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={ticketPriority}
                onChange={e => setTicketPriority(e.target.value as TicketPriority)}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="emergency">Emergency (2 hr SLA)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Issue Detailed Description
            </label>
            <textarea
              className="w-full h-20 p-2.5 bg-white border border-slate-300 rounded-md text-sm"
              required
              value={ticketIssue}
              onChange={e => setTicketIssue(e.target.value)}
              placeholder="Provide symptoms, noise, pressure readings, leaks..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Site Location & Plant Room
              </label>
              <Input
                required
                placeholder="Enter site location"
                value={ticketAddress}
                onChange={e => setTicketAddress(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                On-Site Contact Person
              </label>
              <Input
                required
                placeholder="Enter contact person & phone"
                value={ticketContact}
                onChange={e => setTicketContact(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Assigned Technician / Lead
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={ticketTechId}
                onChange={e => setTicketTechId(e.target.value)}
                required
              >
                <option value="">Select technician...</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>{w.full_name} ({w.trade})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Scheduled Visit Date
              </label>
              <Input
                type="date"
                required
                value={ticketDate}
                onChange={e => setTicketDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
            <input
              type="checkbox"
              checked={isWarrantyTicket}
              onChange={e => setIsWarrantyTicket(e.target.checked)}
              className="w-4 h-4 rounded text-slate-900"
            />
            <span className="text-xs font-medium text-slate-700">
              Zero-Charge Callout (Covered under Defect Liability / AMC)
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewTicketOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-slate-900 text-white">
              Dispatch Technician
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Resolve Service Ticket */}
      {resolvingTicket && (
        <Modal
          isOpen={true}
          onClose={() => setResolvingTicket(null)}
          title={`Resolve Service Ticket: ${resolvingTicket.ticket_number}`}
        >
          <form onSubmit={handleResolveTicket} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Technician Hours Spent
              </label>
              <Input
                type="number"
                step="0.5"
                min="0.5"
                placeholder="Enter labor hours"
                required
                value={laborHours}
                onChange={e => setLaborHours(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Resolution & Technical Root Cause
              </label>
              <textarea
                className="w-full h-24 p-2.5 bg-white border border-slate-300 rounded-md text-sm"
                required
                value={resolutionSummary}
                onChange={e => setResolutionSummary(e.target.value)}
                placeholder="Explain the work executed, components tightened, pressure calibrated..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Customer Rating
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={rating}
                onChange={e => setRating(Number(e.target.value))}
              >
                <option value="5">★★★★★ (5/5 Excellent)</option>
                <option value="4">★★★★☆ (4/5 Satisfactory)</option>
                <option value="3">★★★☆☆ (3/5 Average)</option>
              </select>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setResolvingTicket(null)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Finalize & Close Ticket
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Add Spares to Ticket */}
      {addingSparesTicket && (
        <Modal
          isOpen={true}
          onClose={() => setAddingSparesTicket(null)}
          title={`Consume Spare Part: ${addingSparesTicket.ticket_number}`}
        >
          <form onSubmit={handleAddSpare} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Spare Part Name / Specification
              </label>
              <Input
                required
                value={spareName}
                onChange={e => setSpareName(e.target.value)}
                placeholder="e.g. Danfoss Pressure Transducer"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Quantity
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  required
                  value={spareQty}
                  onChange={e => setSpareQty(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Unit Price (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="Enter unit price"
                  required
                  value={spareRate}
                  onChange={e => setSpareRate(e.target.value)}
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg text-xs flex justify-between font-mono">
              <span className="text-slate-600">Total Material Addition:</span>
              <strong className="text-slate-900">₹{((Number(spareQty) || 0) * (Number(spareRate) || 0)).toLocaleString('en-IN')}</strong>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setAddingSparesTicket(null)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-slate-900 text-white">
                Add to Ticket Billing
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: New AMC Contract */}
      <Modal
        isOpen={isNewAMCOpen}
        onClose={() => setIsNewAMCOpen(false)}
        title="Establish Annual Maintenance Contract (AMC)"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateAMC} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Select Customer
            </label>
            <select
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
              value={amcCustomerId}
              onChange={e => setAMCCustomerId(e.target.value)}
              required
            >
              <option value="">Select customer...</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              AMC Contract Title
            </label>
            <Input
              required
              placeholder="Enter AMC contract title"
              value={amcTitle}
              onChange={e => setAMCTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Equipment / Site Coverage Scope
            </label>
            <textarea
              className="w-full h-20 p-2.5 bg-white border border-slate-300 rounded-md text-sm"
              required
              placeholder="Describe covered equipment and maintenance scope..."
              value={amcScope}
              onChange={e => setAMCScope(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Start Date
              </label>
              <Input
                type="date"
                required
                value={amcStartDate}
                onChange={e => setAMCStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                End Date
              </label>
              <Input
                type="date"
                required
                value={amcEndDate}
                onChange={e => setAMCEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Billing Frequency
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={amcFrequency}
                onChange={e => setAMCFrequency(e.target.value as AMCFrequency)}
              >
                <option value="quarterly">Quarterly</option>
                <option value="monthly">Monthly</option>
                <option value="half_yearly">Half Yearly</option>
                <option value="annual">Annual Lumpsum</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Total Visits Included
              </label>
              <Input
                type="number"
                min="1"
                placeholder="Visits"
                value={amcVisitsCount}
                onChange={e => setAMCVisitsCount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Contract Value (₹)
              </label>
              <Input
                type="number"
                min="1000"
                placeholder="Enter value"
                value={amcValue}
                onChange={e => setAMCValue(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewAMCOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white">
              Activate AMC Contract
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: New Warranty Claim */}
      <Modal
        isOpen={isNewWarrantyOpen}
        onClose={() => setIsNewWarrantyOpen(false)}
        title="Register Defect Liability Warranty Claim"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateWarranty} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Linked Work / Project
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={warWorkId}
                onChange={e => setWarWorkId(e.target.value)}
                required
              >
                <option value="">Select work project...</option>
                {works.map(w => (
                  <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Customer
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={warCustomerId}
                onChange={e => setWarCustomerId(e.target.value)}
                required
              >
                <option value="">Select customer...</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Defect Title
            </label>
            <Input
              required
              placeholder="Enter defect title"
              value={warTitle}
              onChange={e => setWarTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Defect Description
            </label>
            <textarea
              className="w-full h-20 p-2.5 bg-white border border-slate-300 rounded-md text-sm"
              required
              placeholder="Describe the defect..."
              value={warDescription}
              onChange={e => setWarDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Root Cause
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={warRootCause}
                onChange={e => setWarRootCause(e.target.value as WarrantyRootCause)}
              >
                <option value="material_defect">Vendor / Material Defect</option>
                <option value="installation_fault">Workmanship / Installation</option>
                <option value="site_condition">Building Site Condition</option>
                <option value="customer_misuse">Customer Misuse</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Labour Rework Cost (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter labour cost"
                value={warLabourCost}
                onChange={e => setWarLabourCost(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Material Replacement (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter material cost"
                value={warMaterialCost}
                onChange={e => setWarMaterialCost(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
            <input
              type="checkbox"
              checked={warVendorRecoverable}
              onChange={e => setWarVendorRecoverable(e.target.checked)}
              className="w-4 h-4 rounded text-red-600"
            />
            <span className="text-xs font-medium text-slate-700">
              Recoverable from Vendor / Subcontractor (Auto-debit from Vendor Retention / Ledger)
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewWarrantyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-red-600 hover:bg-red-700 text-white">
              Log Warranty Claim
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
