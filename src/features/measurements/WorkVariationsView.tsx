import React, { useState, useEffect } from 'react';
import { 
  GitPullRequest, 
  Plus, 
  CheckCircle2, 
  Building2, 
  TrendingUp, 
  ShieldCheck, 
  Calendar 
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { measurementsService } from '../../services/measurementsService';
import { worksService } from '../../services/worksService';
import { WorkVariation, VariationType } from '../../types/measurements';
import { Work } from '../../types/works';

export const WorkVariationsView: React.FC = () => {
  const [variations, setVariations] = useState<WorkVariation[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isCustomerApprovalModalOpen, setIsCustomerApprovalModalOpen] = useState(false);
  const [selectedVarId, setSelectedVarId] = useState<string>('');

  // Form State: New Variation
  const [workId, setWorkId] = useState('');
  const [title, setTitle] = useState('');
  const [variationType, setVariationType] = useState<VariationType>('additional_work');
  const [scopeDescription, setScopeDescription] = useState('');
  const [requestedBy, setRequestedBy] = useState('customer');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [quotedAmount, setQuotedAmount] = useState('');

  // Form State: Customer Approval
  const [approvedAmount, setApprovedAmount] = useState('');
  const [docUrl, setDocUrl] = useState('');

  const loadData = () => {
    setVariations(measurementsService.getVariations());
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateVariation = (e: React.FormEvent) => {
    e.preventDefault();
    const nextNumber = `VAR-2026-${(variations.length + 1).toString().padStart(3, '0')}`;
    measurementsService.createVariation({
      variation_number: nextNumber,
      work_id: workId,
      title,
      variation_type: variationType,
      scope_description: scopeDescription,
      requested_by: requestedBy,
      submission_date: new Date().toISOString().split('T')[0],
      estimated_cost: Number(estimatedCost) || 0,
      quoted_amount: Number(quotedAmount) || 0
    });

    loadData();
    setIsNewModalOpen(false);
    setWorkId('');
    setTitle('');
    setScopeDescription('');
    setEstimatedCost('');
    setQuotedAmount('');
  };

  const handleManagerApprove = (varId: string) => {
    measurementsService.managerApproveVariation(varId, 'Aswin Superadmin');
    loadData();
  };

  const handleCustomerApproveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVarId) return;

    measurementsService.customerApproveVariation(
      selectedVarId,
      Number(approvedAmount) || 0,
      docUrl
    );

    loadData();
    setIsCustomerApprovalModalOpen(false);
    setSelectedVarId('');
    setApprovedAmount('');
    setDocUrl('');
  };

  const filteredVariations = variations.filter(v => 
    selectedWorkId === 'all' || v.work_id === selectedWorkId
  );

  // Compute total approved variations
  const totalApproved = variations
    .filter(v => v.status === 'customer_approved')
    .reduce((sum, v) => sum + v.approved_amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <GitPullRequest className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Work Variations & Scope Amendments</h1>
              <p className="text-sm text-slate-500">Additional work orders, scope reductions, multi-tier approvals & automatic contract cap adjustment</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewModalOpen(true)}
        >
          Submit Variation Order
        </Button>
      </div>

      {/* Contract Cap Enhancement Banner */}
      <Card className="p-5 bg-gradient-to-r from-navy-900 to-slate-900 text-white border-none shadow-md">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-white/10 rounded-lg">
              <TrendingUp className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-teal-300">
                Dynamic RA Billing Cap Synchronization
              </h3>
              <p className="text-xs text-slate-300">
                Customer-approved variations automatically expand the allowable billing limit: Contract Cap = Base Value + Approved Variations.
              </p>
            </div>
          </div>
          <div className="bg-black/30 px-5 py-2.5 rounded-lg border border-white/10 font-mono text-xs sm:text-sm font-semibold tracking-wide text-teal-200">
            Total Approved Variations: ₹{totalApproved.toLocaleString('en-IN')}
          </div>
        </div>
      </Card>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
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
      </div>

      {/* Variations List */}
      <div className="space-y-4">
        {filteredVariations.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No work variations or scope amendments recorded.
          </Card>
        ) : (
          filteredVariations.map((v) => {
            const isCustApproved = v.status === 'customer_approved';
            const isMgrApproved = v.status === 'manager_approved';
            const isSubmitted = v.status === 'submitted';

            return (
              <Card key={v.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{v.variation_number}</span>
                      <Badge variant="outline" className="capitalize text-xs font-semibold">
                        {v.variation_type.replace('_', ' ')}
                      </Badge>
                      <Badge 
                        variant={
                          isCustApproved ? 'success' :
                          isMgrApproved ? 'info' : 'warning'
                        }
                        className="capitalize text-xs font-semibold"
                      >
                        {v.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base mt-1">{v.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{v.scope_description}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {v.work_title || 'Metro Plaza Commercial Fitout'}
                      </span>
                      <span>Requested By: <strong className="capitalize text-slate-700">{v.requested_by}</strong></span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Submitted: {v.submission_date}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Quoted Value</div>
                      <div className="text-base font-bold text-slate-700">₹{v.quoted_amount.toLocaleString('en-IN')}</div>
                      {isCustApproved && (
                        <div className="text-xs text-emerald-700 font-bold mt-0.5">
                          Approved: ₹{v.approved_amount.toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>

                    {isSubmitted && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleManagerApprove(v.id)}
                      >
                        Manager Sign-Off
                      </Button>
                    )}

                    {isMgrApproved && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ShieldCheck className="w-4 h-4" />}
                        onClick={() => {
                          setSelectedVarId(v.id);
                          setApprovedAmount('');
                          setDocUrl('');
                          setIsCustomerApprovalModalOpen(true);
                        }}
                      >
                        Customer Approval
                      </Button>
                    )}

                    {isCustApproved && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4" /> Added to Billing Cap
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal: New Variation */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Submit Work Variation Order"
      >
        <form onSubmit={handleCreateVariation} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Work Project</label>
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Variation Category</label>
              <select
                value={variationType}
                onChange={e => setVariationType(e.target.value as any)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="additional_work">Additional Work (Scope Expansion)</option>
                <option value="reduced_scope">Reduced Scope (Credit Omission)</option>
                <option value="revised_quantity">Revised Quantity Variance</option>
                <option value="rate_adjustment">Agreed Rate Adjustment</option>
              </select>
            </div>
          </div>

          <Input
            label="Variation Title / Scope Summary"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Addition of High-Pressure Grease Trap for Ground Floor Cafeteria"
            required
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Detailed Technical Scope Description</label>
            <textarea
              value={scopeDescription}
              onChange={e => setScopeDescription(e.target.value)}
              rows={3}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600"
              placeholder="Specify rationale, technical drawings, material changes and reasons..."
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Requested By</label>
              <select
                value={requestedBy}
                onChange={e => setRequestedBy(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="customer">Customer / Client</option>
                <option value="consultant">Project Consultant / Architect</option>
                <option value="contractor">Contractor (Site Conditions)</option>
                <option value="site_engineer">Site Engineer</option>
              </select>
            </div>
            <Input
              label="Estimated Direct Cost (₹)"
              type="number"
              min="0"
              placeholder="Enter estimated cost"
              value={estimatedCost}
              onChange={e => setEstimatedCost(e.target.value)}
              required
            />
            <Input
              label="Quoted Amount to Client (₹)"
              type="number"
              min="0"
              placeholder="Enter quoted amount"
              value={quotedAmount}
              onChange={e => setQuotedAmount(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Submit Variation Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Customer Approval */}
      <Modal
        isOpen={isCustomerApprovalModalOpen}
        onClose={() => setIsCustomerApprovalModalOpen(false)}
        title="Record Formal Customer Approval"
      >
        <form onSubmit={handleCustomerApproveSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Formal customer sign-off expands the project's approved variations cap, enabling immediate billing on the next RA Bill.
          </p>

          <Input
            label="Final Agreed & Approved Amount (₹)"
            type="number"
            min="0"
            placeholder="Enter approved amount"
            value={approvedAmount}
            onChange={e => setApprovedAmount(e.target.value)}
            required
          />

          <Input
            label="Customer Written Approval Document / Work Order URL"
            value={docUrl}
            onChange={e => setDocUrl(e.target.value)}
            placeholder="https://storage.supabase.co/approvals/signed-variation.pdf"
            required
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsCustomerApprovalModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm & Expand Billing Cap
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
