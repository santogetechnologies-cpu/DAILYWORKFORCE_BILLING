import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Plus, 
  Building2, 
  Calendar, 
  Briefcase, 
  Search
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { vendorService } from '../../services/vendorService';
import { worksService } from '../../services/worksService';
import { SubcontractOrder, Vendor } from '../../types/vendors';
import { Work } from '../../types/works';

export const SubcontractOrdersView: React.FC = () => {
  const [orders, setOrders] = useState<SubcontractOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Form State
  const [workId, setWorkId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [title, setTitle] = useState('');
  const [scopeOfWork, setScopeOfWork] = useState('');
  const [orderValue, setOrderValue] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [retentionPct, setRetentionPct] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setOrders(vendorService.getSubcontractOrders());
    const allVendors = vendorService.getVendors().filter(v => v.vendor_type === 'subcontractor');
    setVendors(allVendors);
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const nextNumber = `SC-2026-${(orders.length + 1).toString().padStart(3, '0')}`;
    vendorService.createSubcontractOrder({
      order_number: nextNumber,
      work_id: workId,
      vendor_id: vendorId,
      title,
      scope_of_work: scopeOfWork,
      order_value: Number(orderValue) || 0,
      advance_amount: Number(advanceAmount) || 0,
      retention_pct: Number(retentionPct) || 0,
      start_date: startDate,
      target_completion_date: targetCompletionDate,
      notes
    });

    loadData();
    setIsNewModalOpen(false);
    setWorkId('');
    setVendorId('');
    setTitle('');
    setScopeOfWork('');
    setOrderValue('');
    setAdvanceAmount('');
    setRetentionPct('');
    setStartDate('');
    setTargetCompletionDate('');
    setNotes('');
  };

  const filteredOrders = orders.filter(o => {
    const matchesWork = selectedWorkId === 'all' || o.work_id === selectedWorkId;
    const matchesSearch = o.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          o.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (o.vendor_name && o.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesWork && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <FileText className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Subcontract Work Orders</h1>
              <p className="text-sm text-slate-500">Project-specific sub-agreements, scope allocations, stage milestones & retention tracking</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewModalOpen(true)}
        >
          Issue Subcontract Order
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-2">Filter Work:</span>
          <select
            value={selectedWorkId}
            onChange={e => setSelectedWorkId(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
          >
            <option value="all">All Projects</option>
            {works.map(w => (
              <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search order number or vendor..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </div>
      </div>

      {/* Subcontract Orders List */}
      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No subcontract work orders issued yet.
          </Card>
        ) : (
          filteredOrders.map((order) => (
            <Card key={order.id} className="p-5 border-l-4 border-l-navy-800">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center space-x-3">
                    <span className="font-mono text-sm font-bold text-slate-900">{order.order_number}</span>
                    <Badge variant="success" className="capitalize text-xs font-semibold">
                      {order.status}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base mt-1">{order.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 max-w-2xl">{order.scope_of_work}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                      <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                      Subcontractor: {order.vendor_name}
                    </span>
                    <span className="flex items-center gap-1 font-medium text-slate-700">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {order.work_title || 'Metro Plaza Commercial Fitout'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Duration: {order.start_date} to {order.target_completion_date}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400">Subcontract Order Value</div>
                  <div className="text-xl font-bold text-slate-900">₹{order.order_value.toLocaleString('en-IN')}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Advance: <strong className="text-slate-800">₹{order.advance_amount.toLocaleString('en-IN')}</strong> | Retention: <strong className="text-slate-800">{order.retention_pct}%</strong>
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Modal: New Order */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Issue Subcontract Work Order"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Target Project</label>
              <select
                value={workId}
                onChange={e => setWorkId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
                required
              >
                <option value="">Select work project...</option>
                {works.map(w => (
                  <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Assigned Subcontractor</label>
              <select
                value={vendorId}
                onChange={e => setVendorId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
                required
              >
                <option value="">Select subcontractor...</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>{v.name} ({v.vendor_code})</option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Work Order Title"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Core Drilling & Penetration Waterproofing"
            required
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Scope of Subcontract Work</label>
            <textarea
              value={scopeOfWork}
              onChange={e => setScopeOfWork(e.target.value)}
              rows={3}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600"
              placeholder="Detailed technical specifications, equipment required and site responsibilities..."
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Order Value (₹)"
              type="number"
              min="0"
              placeholder="Enter order value"
              value={orderValue}
              onChange={e => setOrderValue(e.target.value)}
              required
            />
            <Input
              label="Agreed Advance (₹)"
              type="number"
              min="0"
              placeholder="Enter advance"
              value={advanceAmount}
              onChange={e => setAdvanceAmount(e.target.value)}
              required
            />
            <Input
              label="Retention Withholding (%)"
              type="number"
              min="0"
              max="100"
              step="0.1"
              placeholder="Enter %"
              value={retentionPct}
              onChange={e => setRetentionPct(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Commencement Date"
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              required
            />
            <Input
              label="Target Completion Date"
              type="date"
              value={targetCompletionDate}
              onChange={e => setTargetCompletionDate(e.target.value)}
              required
            />
          </div>

          <Input
            label="Special Contract Notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Subcontractor must furnish daily measurement slips"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm & Issue Work Order
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
