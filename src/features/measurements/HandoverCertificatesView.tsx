import React, { useState, useEffect } from 'react';
import { 
  Award, 
  Plus, 
  CheckCircle2, 
  Building2, 
  AlertTriangle, 
  Calendar,
  PenTool,
  CheckSquare
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { measurementsService } from '../../services/measurementsService';
import { worksService } from '../../services/worksService';
import { HandoverCertificate } from '../../types/measurements';
import { Work } from '../../types/works';

export const HandoverCertificatesView: React.FC = () => {
  const [handovers, setHandovers] = useState<HandoverCertificate[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSignModalOpen, setIsSignModalOpen] = useState(false);
  const [selectedHndId, setSelectedHndId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State: New Handover
  const [workId, setWorkId] = useState('');
  const [handoverDate, setHandoverDate] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [notes, setNotes] = useState('');

  // Form State: Sign-off
  const [customerSignoff, setCustomerSignoff] = useState('');
  const [contractorSignoff, setContractorSignoff] = useState('');

  const loadData = () => {
    setHandovers(measurementsService.getHandovers());
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateHandover = (e: React.FormEvent) => {
    e.preventDefault();
    const work = works.find(w => w.id === workId);
    if (!work) return;

    const nextNumber = `HND-2026-${(handovers.length + 1).toString().padStart(3, '0')}`;
    const startDate = handoverDate;
    const end = new Date(handoverDate);
    end.setMonth(end.getMonth() + (Number(warrantyMonths) || 0));
    const endDate = end.toISOString().split('T')[0];

    const snags = work.snags || [];
    const allSnagsResolved = snags.length === 0 || snags.every(s => s.status === 'resolved' || s.status === 'closed');

    measurementsService.createHandoverCertificate({
      certificate_number: nextNumber,
      work_id: work.id,
      contract_id: 'e0000000-0000-0000-0000-000000000001',
      customer_id: work.customer_id || 'b0000000-0000-0000-0000-000000000001',
      handover_date: startDate,
      warranty_start_date: startDate,
      warranty_end_date: endDate,
      all_snags_resolved: allSnagsResolved,
      material_reconciliation_closed: true,
      tools_returned_verified: true,
      notes
    });

    loadData();
    setIsNewModalOpen(false);
    setWorkId('');
    setHandoverDate('');
    setWarrantyMonths('');
    setNotes('');
  };

  const handleSignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!selectedHndId) return;

    try {
      measurementsService.signAndCompleteHandover(
        selectedHndId,
        customerSignoff,
        contractorSignoff
      );
      loadData();
      setIsSignModalOpen(false);
      setSelectedHndId('');
      setCustomerSignoff('');
      setContractorSignoff('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to sign handover certificate');
    }
  };

  const filteredHandovers = handovers.filter(h => 
    selectedWorkId === 'all' || h.work_id === selectedWorkId
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Award className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Project Handover & Snag Close-Out Certificates</h1>
              <p className="text-sm text-slate-500">Defect snag clearance, tool return verification, warranty periods & final customer sign-off</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewModalOpen(true)}
        >
          Draft Handover Certificate
        </Button>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <p className="text-sm font-semibold text-red-800">{errorMessage}</p>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-red-500 text-xs font-bold uppercase">Dismiss</button>
        </div>
      )}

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

      {/* Handover Certificates List */}
      <div className="space-y-4">
        {filteredHandovers.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No handover certificates drafted yet.
          </Card>
        ) : (
          filteredHandovers.map((h) => {
            const isCompleted = h.status === 'signed_and_completed';

            return (
              <Card key={h.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{h.certificate_number}</span>
                      <Badge 
                        variant={isCompleted ? 'success' : 'warning'}
                        className="capitalize text-xs font-semibold"
                      >
                        {h.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base mt-1">
                      Final Handover: {h.work_title || 'Metro Plaza Commercial Fitout'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        Client: {h.customer_name || 'Metro Developers Ltd'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Handover Date: {h.handover_date}
                      </span>
                      <span className="font-semibold text-indigo-700">
                        Warranty: {h.warranty_start_date} to {h.warranty_end_date}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {!isCompleted && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<PenTool className="w-4 h-4" />}
                        onClick={() => {
                          setSelectedHndId(h.id);
                          setIsSignModalOpen(true);
                        }}
                      >
                        Sign & Complete Handover
                      </Button>
                    )}
                    {isCompleted && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4" /> Signed by Client & Work Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* Readiness Checklist */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className={`p-3 rounded-lg border flex items-center gap-2.5 ${h.all_snags_resolved ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                    <CheckSquare className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-bold">Defect Snag List Status</div>
                      <div className="text-[11px]">
                        {h.all_snags_resolved ? '100% Resolved & Rectified' : 'Snag items pending rework'}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-800 flex items-center gap-2.5">
                    <CheckSquare className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-bold">Material Reconciliation</div>
                      <div className="text-[11px]">Consumption balanced & store closed</div>
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-800 flex items-center gap-2.5">
                    <CheckSquare className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-bold">Tool Return Audit</div>
                      <div className="text-[11px]">All tools checked back to central store</div>
                    </div>
                  </div>
                </div>

                {/* Sign-off details */}
                {isCompleted && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap justify-between text-xs text-slate-500">
                    <div>Customer Signatory: <strong className="text-slate-800">{h.customer_signoff_by}</strong> on {h.customer_signoff_date}</div>
                    <div>Contractor Signatory: <strong className="text-slate-800">{h.contractor_signoff_by}</strong> on {h.contractor_signoff_date}</div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Modal: New Handover */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Draft Handover Certificate"
      >
        <form onSubmit={handleCreateHandover} className="space-y-4">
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

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Handover Date"
              type="date"
              value={handoverDate}
              onChange={e => setHandoverDate(e.target.value)}
              required
            />
            <Input
              label="Warranty Period (Months)"
              type="number"
              min="0"
              placeholder="Enter warranty months"
              value={warrantyMonths}
              onChange={e => setWarrantyMonths(e.target.value)}
              required
            />
          </div>

          <Input
            label="Handover Remarks / Testing Observations"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Hydraulic pressure test successfully passed. Water flow verified."
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Draft Certificate
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Sign & Complete */}
      <Modal
        isOpen={isSignModalOpen}
        onClose={() => setIsSignModalOpen(false)}
        title="Sign & Finalize Project Handover"
      >
        <form onSubmit={handleSignSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Confirming final signatures marks the work project as 100% completed, records actual completion date, and locks the defect warranty period.
          </p>

          <Input
            label="Customer Authorized Representative"
            placeholder="Enter customer signatory name"
            value={customerSignoff}
            onChange={e => setCustomerSignoff(e.target.value)}
            required
          />

          <Input
            label="Contractor Lead Director / Signatory"
            placeholder="Enter contractor signatory name"
            value={contractorSignoff}
            onChange={e => setContractorSignoff(e.target.value)}
            required
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsSignModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Sign & Complete Work
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
