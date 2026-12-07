import React, { useState, useEffect } from 'react';
import { 
  Scale, 
  Plus, 
  CheckCircle2, 
  AlertTriangle
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { worksService } from '../../services/worksService';
import { SiteMaterialReconciliation, InventoryItem } from '../../types/inventory';
import { Work } from '../../types/works';

export const MaterialReconciliationView: React.FC = () => {
  const [reconciliations, setReconciliations] = useState<SiteMaterialReconciliation[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [workId, setWorkId] = useState('');
  const [itemId, setItemId] = useState('');
  const [receivedQty, setReceivedQty] = useState('');
  const [consumedQty, setConsumedQty] = useState('');
  const [returnedQty, setReturnedQty] = useState('');
  const [wastageQty, setWastageQty] = useState('');
  const [onSiteQty, setOnSiteQty] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setReconciliations(inventoryService.getReconciliations());
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
    const allItems = inventoryService.getItems();
    setItems(allItems);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Compute live verification in modal
  const numReceived = Number(receivedQty) || 0;
  const numConsumed = Number(consumedQty) || 0;
  const numReturned = Number(returnedQty) || 0;
  const numWastage = Number(wastageQty) || 0;
  const numOnSite = Number(onSiteQty) || 0;
  const sumAccounted = Number((numConsumed + numReturned + numWastage + numOnSite).toFixed(2));
  const isEquationBalanced = Number(numReceived.toFixed(2)) === sumAccounted;
  const variance = Number((numReceived - sumAccounted).toFixed(2));

  const handleRecordReconciliation = (e: React.FormEvent) => {
    e.preventDefault();
    inventoryService.recordMaterialReconciliation({
      work_id: workId,
      item_id: itemId,
      reconciliation_date: new Date().toISOString().split('T')[0],
      quantity_received: numReceived,
      quantity_consumed: numConsumed,
      quantity_returned: numReturned,
      quantity_wastage: numWastage,
      quantity_on_site: numOnSite,
      supervisor_notes: notes
    });

    loadData();
    setIsModalOpen(false);
    setWorkId('');
    setItemId('');
    setReceivedQty('');
    setConsumedQty('');
    setReturnedQty('');
    setWastageQty('');
    setOnSiteQty('');
    setNotes('');
  };

  const filteredReconciliations = reconciliations.filter(r => 
    selectedWorkId === 'all' || r.work_id === selectedWorkId
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Scale className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Site Material Reconciliation Statement</h1>
              <p className="text-sm text-slate-500">Material consumption audit, returns, wastage tolerance & variance detection</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsModalOpen(true)}
        >
          Record Reconciliation
        </Button>
      </div>

      {/* Reconciliation Equation Banner */}
      <Card className="p-4 bg-gradient-to-r from-navy-900 to-slate-900 text-white border-none shadow-md">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-white/10 rounded-lg">
              <Scale className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-teal-300">
                Core Material Reconciliation Law
              </h3>
              <p className="text-xs text-slate-300">
                Every unit delivered to the job site must be accounted for across four distinct buckets.
              </p>
            </div>
          </div>
          <div className="bg-black/30 px-5 py-2.5 rounded-lg border border-white/10 font-mono text-xs sm:text-sm font-semibold tracking-wide text-teal-200">
            Total Received = Consumed + Returned to Store + Wastage + On-Site Balance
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

      {/* Reconciliation Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Work Project</th>
                <th className="px-5 py-3">Material SKU</th>
                <th className="px-5 py-3 text-right">Total Received</th>
                <th className="px-5 py-3 text-right">Consumed</th>
                <th className="px-5 py-3 text-right">Returned</th>
                <th className="px-5 py-3 text-right">Wastage</th>
                <th className="px-5 py-3 text-right">On-Site Bal</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredReconciliations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                    No site material reconciliation audits recorded yet. Click "Record Reconciliation" to perform one.
                  </td>
                </tr>
              ) : (
                filteredReconciliations.map((rec) => {
                  const work = works.find(w => w.id === rec.work_id);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">{work?.title || 'Metro Plaza Commercial Fitout'}</div>
                        <div className="text-xs text-slate-400">{rec.reconciliation_date}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800">{rec.item_name}</div>
                        <div className="text-xs text-slate-400 font-mono">{rec.item_code}</div>
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-navy-900">
                        {rec.quantity_received} {rec.uom}
                      </td>
                      <td className="px-5 py-4 text-right text-slate-800 font-medium">
                        {rec.quantity_consumed} {rec.uom}
                      </td>
                      <td className="px-5 py-4 text-right text-emerald-700 font-medium">
                        {rec.quantity_returned} {rec.uom}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className={`font-semibold ${rec.excess_usage_detected ? 'text-amber-600' : 'text-slate-700'}`}>
                          {rec.quantity_wastage} {rec.uom}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right text-slate-800 font-medium">
                        {rec.quantity_on_site} {rec.uom}
                      </td>
                      <td className="px-5 py-4 text-center">
                        {rec.is_balanced ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 100% Balanced
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Imbalance Variance
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Record Reconciliation */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Record Site Material Reconciliation Audit"
      >
        <form onSubmit={handleRecordReconciliation} className="space-y-4">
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Material Item</label>
              <select
                value={itemId}
                onChange={e => setItemId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
                required
              >
                <option value="">Select material item...</option>
                {items.map(i => (
                  <option key={i.id} value={i.id}>{i.name} ({i.uom})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <Input
              label="Total Quantity Received at Site (From Transfers)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter received quantity"
              value={receivedQty}
              onChange={e => setReceivedQty(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Quantity Consumed in Work"
              type="number"
              min="0"
              step="any"
              placeholder="Enter consumed qty"
              value={consumedQty}
              onChange={e => setConsumedQty(e.target.value)}
              required
            />
            <Input
              label="Quantity Returned to Godown"
              type="number"
              min="0"
              step="any"
              placeholder="Enter returned qty"
              value={returnedQty}
              onChange={e => setReturnedQty(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Wastage / Scrap Quantity"
              type="number"
              min="0"
              step="any"
              placeholder="Enter wastage qty"
              value={wastageQty}
              onChange={e => setWastageQty(e.target.value)}
              required
            />
            <Input
              label="Physical Stock on Site"
              type="number"
              min="0"
              step="any"
              placeholder="Enter on-site qty"
              value={onSiteQty}
              onChange={e => setOnSiteQty(e.target.value)}
              required
            />
          </div>

          {/* Real-time Equation Balance Checker */}
          <div className={`p-4 rounded-lg border ${isEquationBalanced ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-900'}`}>
            <div className="flex justify-between items-center text-xs font-bold">
              <span>Accounted Sum: {sumAccounted} units</span>
              <span>Total Received: {numReceived} units</span>
            </div>
            <div className="mt-2 text-sm flex items-center gap-2">
              {isEquationBalanced ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="font-semibold text-emerald-800">Perfect Reconciliation: Accounted items match received items exactly (0.00 variance).</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="font-semibold text-amber-800">Equation Unbalanced: Difference of {variance} units detected.</span>
                </>
              )}
            </div>
          </div>

          <Input
            label="Supervisor Notes / Audit Remarks"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Verified on site by Project Engineer"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Reconciliation Record
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
