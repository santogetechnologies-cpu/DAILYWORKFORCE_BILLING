import React, { useState, useEffect } from 'react';
import { 
  ClipboardList, 
  Plus, 
  CheckCircle2, 
  Building2, 
  Trash2,
  Send
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { worksService } from '../../services/worksService';
import { MaterialRequisition, InventoryItem } from '../../types/inventory';
import { Work } from '../../types/works';
import { StockNavTabs } from './components/StockNavTabs';
import { ArrowLeftRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const MaterialRequisitionsView: React.FC = () => {
  const navigate = useNavigate();
  const [requisitions, setRequisitions] = useState<MaterialRequisition[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Form State
  const [selectedWorkId, setSelectedWorkId] = useState('');
  const [requiredByDate, setRequiredByDate] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'normal' | 'urgent'>('normal');
  const [notes, setNotes] = useState('');
  const [requisitionItems, setRequisitionItems] = useState<
    { itemId: string; quantity: number; notes: string }[]
  >([]);

  const loadData = () => {
    setRequisitions(inventoryService.getRequisitions());
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
    const allItems = inventoryService.getItems();
    setItems(allItems);
  };

  useEffect(() => {
    loadData();
    return inventoryService.subscribe(loadData);
  }, []);

  const handleAddItemRow = () => {
    setRequisitionItems([
      ...requisitionItems,
      { itemId: '', quantity: 0, notes: '' }
    ]);
  };

  const handleRemoveItemRow = (idx: number) => {
    setRequisitionItems(requisitionItems.filter((_, i) => i !== idx));
  };

  const handleCreateRequisition = (e: React.FormEvent) => {
    e.preventDefault();
    if (requisitionItems.length === 0) {
      alert('Please add at least one material item to the requisition.');
      return;
    }

    const nextNumber = `REQ-2026-${(requisitions.length + 1).toString().padStart(3, '0')}`;
    const mappedItems = requisitionItems.map(row => {
      const it = items.find(i => i.id === row.itemId);
      return {
        item_id: row.itemId,
        item_name: it?.name || 'Material Item',
        item_code: it?.item_code || '',
        uom: it?.uom || 'Nos',
        quantity_requested: row.quantity,
        quantity_approved: 0,
        quantity_dispatched: 0,
        notes: row.notes
      };
    });

    inventoryService.createRequisition(
      {
        requisition_number: nextNumber,
        work_id: selectedWorkId,
        request_date: new Date().toISOString().split('T')[0],
        required_by_date: requiredByDate,
        urgency,
        notes
      },
      mappedItems
    );

    loadData();
    setIsNewModalOpen(false);
    setSelectedWorkId('');
    setRequiredByDate('');
    setRequisitionItems([]);
    setNotes('');
  };

  const handleApprove = (reqId: string) => {
    inventoryService.approveRequisition(reqId, 'Supervisor Ramesh');
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <ClipboardList className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Site Material Requisitions & Indents</h1>
              <p className="text-sm text-slate-500">Site supervisor requests, stage-wise indents, and warehouse approval pipeline</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            if (requisitionItems.length === 0) {
              setRequisitionItems([{ itemId: '', quantity: 0, notes: '' }]);
            }
            setIsNewModalOpen(true);
          }}
        >
          Raise Site Requisition
        </Button>
      </div>

      <StockNavTabs />

      {/* Requisitions List */}
      <div className="grid grid-cols-1 gap-4">
        {requisitions.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No material requisitions submitted yet.
          </Card>
        ) : (
          requisitions.map((req) => {
            const work = works.find(w => w.id === req.work_id);
            const isApproved = req.status === 'approved' || req.status === 'dispatched';

            return (
              <Card key={req.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{req.requisition_number}</span>
                      <Badge 
                        variant={
                          req.urgency === 'urgent' ? 'danger' :
                          req.urgency === 'normal' ? 'info' : 'neutral'
                        }
                        className="uppercase text-xs"
                      >
                        {req.urgency} Urgency
                      </Badge>
                      <Badge 
                        variant={isApproved ? 'success' : 'warning'}
                        className="capitalize text-xs font-semibold"
                      >
                        {req.status}
                      </Badge>
                    </div>
                    <div className="flex items-center space-x-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-medium text-slate-800">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {work?.title || 'Metro Plaza Commercial Fitout'}
                      </span>
                      <span>Requested: {req.request_date}</span>
                      <span className="font-semibold text-amber-700">Required By: {req.required_by_date}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {!isApproved && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => handleApprove(req.id)}
                      >
                        Approve Requisition
                      </Button>
                    )}
                    {req.status === 'approved' && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                          <CheckCircle2 className="w-4 h-4" /> Approved
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/inventory/transfers?reqId=${req.id}`)}
                        >
                          Dispatch Transfer
                        </Button>
                      </div>
                    )}
                    {(req.status === 'dispatched' || req.status === 'fulfilled') && (
                      <span className="text-xs font-semibold text-blue-700 flex items-center gap-1 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200">
                        <CheckCircle2 className="w-4 h-4" /> {req.status === 'fulfilled' ? 'Received at Site' : 'Dispatched in Transit'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className="mt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Requested Material Items:</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50 text-slate-400 uppercase font-semibold">
                        <tr>
                          <th className="px-3 py-2">Item Name / Code</th>
                          <th className="px-3 py-2 text-right">Requested Qty</th>
                          <th className="px-3 py-2 text-right">Approved Qty</th>
                          <th className="px-3 py-2">Notes / Specific Location</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {req.items?.map((it) => (
                          <tr key={it.id}>
                            <td className="px-3 py-2 font-medium text-slate-800">
                              {it.item_name} <span className="text-slate-400 font-mono">({it.item_code})</span>
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-900">
                              {it.quantity_requested} {it.uom}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                              {isApproved ? it.quantity_requested : 0} {it.uom}
                            </td>
                            <td className="px-3 py-2 text-slate-500 italic">
                              {it.notes || req.notes || 'For immediate site installation'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal: New Requisition */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Raise Material Requisition for Work Site"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateRequisition} className="space-y-4">
          <Select
            label="Target Project / Work"
            value={selectedWorkId}
            onChange={e => setSelectedWorkId(e.target.value)}
            required
            options={[
              { value: '', label: 'Select work project...' },
              ...works.map(w => ({
                value: w.id,
                label: `${w.work_number} - ${w.title}`,
              })),
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="Required By Date"
              type="date"
              value={requiredByDate}
              onChange={e => setRequiredByDate(e.target.value)}
              required
            />
            <Select
              label="Urgency Level"
              value={urgency}
              onChange={e => setUrgency(e.target.value as any)}
              options={[
                { value: 'normal', label: 'Normal (Standard Delivery)' },
                { value: 'urgent', label: 'Urgent (Site Blocking)' },
                { value: 'low', label: 'Low (Buffer Stock)' },
              ]}
            />
          </div>

          <Input
            label="Requisition Purpose / Notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Drainage lines for lower basement"
          />

          <div className="border-t border-slate-200 pt-4">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-sm font-bold text-slate-800">Materials Required</h4>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={handleAddItemRow}
              >
                Add Item
              </Button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {requisitionItems.map((row, idx) => (
                <div key={idx} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <div className="flex-1">
                    <select
                      value={row.itemId}
                      onChange={e => {
                        const updated = [...requisitionItems];
                        updated[idx].itemId = e.target.value;
                        setRequisitionItems(updated);
                      }}
                      required
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
                    >
                      <option value="">Select item...</option>
                      {items.map(it => (
                        <option key={it.id} value={it.id}>{it.name} ({it.uom})</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-24">
                    <input
                      type="number"
                      min="1"
                      required
                      value={row.quantity || ''}
                      onChange={e => {
                        const updated = [...requisitionItems];
                        updated[idx].quantity = Number(e.target.value);
                        setRequisitionItems(updated);
                      }}
                      placeholder="Qty"
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-right focus:outline-none focus:ring-2 focus:ring-navy-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItemRow(idx)}
                    className="p-1 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" icon={<Send className="w-4 h-4" />}>
              Submit Requisition
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
