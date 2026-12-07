import React, { useState, useEffect } from 'react';
import { 
  ArrowLeftRight, 
  Truck, 
  Plus, 
  CheckCircle, 
  AlertOctagon, 
  Trash2,
  Calendar,
  Building
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { worksService } from '../../services/worksService';
import { StockTransfer, StockLocation, InventoryItem } from '../../types/inventory';
import { Work } from '../../types/works';
import { StockNavTabs } from './components/StockNavTabs';
import { useSearchParams } from 'react-router-dom';

export const StockTransfersView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const reqIdParam = searchParams.get('reqId') || '';
  const [linkedReqId, setLinkedReqId] = useState(reqIdParam);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Transfer Form State
  const [sourceLocationId, setSourceLocationId] = useState('');
  const [destLocationId, setDestLocationId] = useState('');
  const [transferType, setTransferType] = useState<'store_to_site' | 'site_to_site' | 'site_to_store_return'>('store_to_site');
  const [selectedWorkId, setSelectedWorkId] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [driver, setDriver] = useState('');
  const [notes, setNotes] = useState('');
  const [transferItems, setTransferItems] = useState<
    { itemId: string; quantity: number }[]
  >([]);

  const loadData = () => {
    setTransfers(inventoryService.getTransfers());
    const allLocs = inventoryService.getLocations();
    setLocations(allLocs);
    const allItems = inventoryService.getItems();
    setItems(allItems);
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
    const unsub = inventoryService.subscribe(loadData);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!reqIdParam) return;
    const req = inventoryService.getRequisitions().find(r => r.id === reqIdParam);
    if (req) {
      setLinkedReqId(req.id);
      setSelectedWorkId(req.work_id);
      const locs = inventoryService.getLocations();
      const godown = locs.find(l => l.location_type === 'main_godown');
      const siteLoc = locs.find(l => l.work_id === req.work_id || l.location_type === 'site_store');
      if (godown) setSourceLocationId(godown.id);
      if (siteLoc) setDestLocationId(siteLoc.id);
      setTransferItems(
        (req.items || []).map(it => ({
          itemId: it.item_id,
          quantity: it.quantity_approved || it.quantity_requested,
        }))
      );
      setNotes(`Dispatch against Requisition ${req.requisition_number}`);
      setIsNewModalOpen(true);
    }
  }, [reqIdParam]);

  const handleAddItemRow = () => {
    setTransferItems([
      ...transferItems,
      { itemId: '', quantity: 0 }
    ]);
  };

  const handleRemoveItemRow = (idx: number) => {
    setTransferItems(transferItems.filter((_, i) => i !== idx));
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (sourceLocationId === destLocationId) {
      setErrorMessage('Source and destination locations cannot be identical.');
      return;
    }
    if (transferItems.length === 0) {
      setErrorMessage('Please add at least one item to transfer.');
      return;
    }

    const nextNumber = `ST-2026-${(transfers.length + 1).toString().padStart(3, '0')}`;
    const mappedItems = transferItems.map(row => {
      const it = items.find(i => i.id === row.itemId);
      return {
        item_id: row.itemId,
        item_name: it?.name || 'Item',
        item_code: it?.item_code || '',
        uom: it?.uom || 'Nos',
        quantity: row.quantity,
        unit_cost: it?.purchase_rate || 0
      };
    });

    inventoryService.createTransfer(
      {
        transfer_number: nextNumber,
        source_location_id: sourceLocationId,
        destination_location_id: destLocationId,
        work_id: selectedWorkId,
        requisition_id: linkedReqId || undefined,
        transfer_date: new Date().toISOString().split('T')[0],
        transfer_type: transferType,
        vehicle_or_van: vehicle,
        driver_name: driver,
        notes
      },
      mappedItems
    );

    loadData();
    setIsNewModalOpen(false);
    setSourceLocationId('');
    setDestLocationId('');
    setSelectedWorkId('');
    setVehicle('');
    setDriver('');
    setNotes('');
    setTransferItems([]);
    setSuccessMessage(`Transfer order ${nextNumber} created and dispatched.`);
  };

  const handleExecuteTransfer = (transferId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      inventoryService.executeStockTransfer(transferId, 'Site Incharge Ramesh');
      setSuccessMessage('Transfer goods received and stock balances updated at destination site.');
      loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to execute transfer');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Truck className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Stock Transfers & Site Deliveries</h1>
              <p className="text-sm text-slate-500">Dispatch notes, transit tracking, site-to-site reallocations & negative stock protection</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            if (transferItems.length === 0) {
              setTransferItems([{ itemId: '', quantity: 0 }]);
            }
            setIsNewModalOpen(true);
          }}
        >
          Create Stock Transfer
        </Button>
      </div>

      <StockNavTabs />

      {/* Alerts */}
      {errorMessage && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AlertOctagon className="w-5 h-5 text-red-600" />
            <p className="text-sm font-semibold text-red-800">{errorMessage}</p>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-red-500 text-xs font-bold uppercase">Dismiss</button>
        </div>
      )}

      {successMessage && (
        <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-lg flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            <p className="text-sm font-semibold text-emerald-800">{successMessage}</p>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 text-xs font-bold uppercase">Dismiss</button>
        </div>
      )}

      {/* Transfers List */}
      <div className="space-y-4">
        {transfers.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No stock transfers logged yet.
          </Card>
        ) : (
          transfers.map((tx) => {
            const isReceived = tx.status === 'received_at_site';
            const work = works.find(w => w.id === tx.work_id);

            return (
              <Card key={tx.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{tx.transfer_number}</span>
                      <Badge variant="outline" className="capitalize text-xs font-semibold">
                        {tx.transfer_type.replace(/_/g, ' ')}
                      </Badge>
                      <Badge 
                        variant={isReceived ? 'success' : 'info'}
                        className="capitalize text-xs font-semibold"
                      >
                        {tx.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-navy-600" />
                        {tx.source_location_name} → {tx.destination_location_name}
                      </span>
                      {work && (
                        <span className="flex items-center gap-1 font-medium text-slate-700">
                          <Building className="w-3.5 h-3.5 text-slate-400" />
                          {work.title}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {tx.transfer_date}
                      </span>
                      {tx.vehicle_or_van && (
                        <span className="flex items-center gap-1 text-slate-600">
                          <Truck className="w-3.5 h-3.5 text-slate-400" />
                          {tx.vehicle_or_van} ({tx.driver_name})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Total Material Valuation</div>
                      <div className="text-lg font-bold text-slate-900">₹{(tx.total_valuation || 0).toLocaleString('en-IN')}</div>
                    </div>

                    {!isReceived && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CheckCircle className="w-4 h-4" />}
                        onClick={() => handleExecuteTransfer(tx.id)}
                      >
                        Receive at Site
                      </Button>
                    )}
                    {isReceived && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                        <CheckCircle className="w-4 h-4" /> Received & Stock Adjusted
                      </span>
                    )}
                  </div>
                </div>

                {/* Transfer Items */}
                <div className="mt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Transferred Material Items:</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50 text-slate-400 uppercase font-semibold">
                        <tr>
                          <th className="px-3 py-2">Material / SKU</th>
                          <th className="px-3 py-2 text-right">Quantity</th>
                          <th className="px-3 py-2 text-right">Unit Rate</th>
                          <th className="px-3 py-2 text-right">Total Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tx.items?.map((it) => (
                          <tr key={it.id}>
                            <td className="px-3 py-2 font-medium text-slate-800">
                              {it.item_name} <span className="text-slate-400 font-mono">({it.item_code})</span>
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-900">
                              {it.quantity} {it.uom}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700">
                              ₹{it.unit_cost.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-900">
                              ₹{it.total_cost.toLocaleString('en-IN')}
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

      {/* Modal: New Transfer */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Dispatch Stock Transfer"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateTransfer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Select
              label="Source Location"
              value={sourceLocationId}
              onChange={e => setSourceLocationId(e.target.value)}
              required
              options={[
                { value: '', label: 'Select source location...' },
                ...locations.map(l => ({
                  value: l.id,
                  label: `${l.name} (${l.location_type})`,
                })),
              ]}
            />
            <Select
              label="Destination Location"
              value={destLocationId}
              onChange={e => setDestLocationId(e.target.value)}
              required
              options={[
                { value: '', label: 'Select destination location...' },
                ...locations.map(l => ({
                  value: l.id,
                  label: `${l.name} (${l.location_type})`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Select
              label="Transfer Type"
              value={transferType}
              onChange={e => setTransferType(e.target.value as any)}
              options={[
                { value: 'store_to_site', label: 'Store to Site Dispatch' },
                { value: 'site_to_site', label: 'Site to Site Transfer' },
                { value: 'site_to_store_return', label: 'Site Return to Main Godown' },
              ]}
            />
            <Select
              label="Linked Work / Project"
              value={selectedWorkId}
              onChange={e => setSelectedWorkId(e.target.value)}
              options={[
                { value: '', label: 'Select work project...' },
                ...works.map(w => ({
                  value: w.id,
                  label: `${w.work_number} - ${w.title}`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="Vehicle / Van Reg. No"
              value={vehicle}
              onChange={e => setVehicle(e.target.value)}
              placeholder="TN-09-CB-4012"
            />
            <Input
              label="Driver Name"
              value={driver}
              onChange={e => setDriver(e.target.value)}
              placeholder="Muthu"
            />
          </div>

          <Input
            label="Notes / Challan Remarks"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Delivery against Requisition REQ-2026-001"
          />

          <div className="border-t border-slate-200 pt-4">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-sm font-bold text-slate-800">Transfer Line Items</h4>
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
              {transferItems.map((row, idx) => (
                <div key={idx} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <div className="flex-1">
                    <select
                      value={row.itemId}
                      onChange={e => {
                        const updated = [...transferItems];
                        updated[idx].itemId = e.target.value;
                        setTransferItems(updated);
                      }}
                      required
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
                    >
                      <option value="">Select material...</option>
                      {items.map(it => (
                        <option key={it.id} value={it.id}>{it.name} (₹{it.purchase_rate}/{it.uom})</option>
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
                        const updated = [...transferItems];
                        updated[idx].quantity = Number(e.target.value);
                        setTransferItems(updated);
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
            <Button variant="primary" type="submit">
              Dispatch Transfer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
