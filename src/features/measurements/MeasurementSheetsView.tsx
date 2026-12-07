import React, { useState, useEffect } from 'react';
import { 
  Ruler, 
  Plus, 
  CheckCircle2, 
  Building2, 
  Trash2, 
  Search, 
  Calendar
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { measurementsService } from '../../services/measurementsService';
import { worksService } from '../../services/worksService';
import { MeasurementSheet, MeasurementCalcType } from '../../types/measurements';
import { Work } from '../../types/works';

export const MeasurementSheetsView: React.FC = () => {
  const [sheets, setSheets] = useState<MeasurementSheet[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Form State
  const [workId, setWorkId] = useState('');
  const [title, setTitle] = useState('');
  const [measType, setMeasType] = useState<'area' | 'volume' | 'length' | 'units'>('length');
  const [uom, setUom] = useState('');
  const [unitRate, setUnitRate] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<
    { description: string; calcType: MeasurementCalcType; nos: number; l: number; b: number; h: number }[]
  >([]);

  const loadData = () => {
    setSheets(measurementsService.getMeasurementSheets());
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddLine = () => {
    setLines([
      ...lines,
      { description: '', calcType: 'addition', nos: 0, l: 0, b: 0, h: 0 }
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    setLines(lines.filter((_, i) => i !== idx));
  };

  // Live calculation inside modal
  const computedNet = lines.reduce((sum, row) => {
    const qty = measurementsService.calculateLineQuantity(measType, row.nos, row.l, row.b, row.h);
    return row.calcType === 'addition' ? sum + qty : sum - qty;
  }, 0);
  const netQuantity = Math.max(0, computedNet);
  const totalValue = netQuantity * (Number(unitRate) || 0);

  const handleCreateSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      alert('Please add at least one measurement line.');
      return;
    }

    const nextNumber = `MS-2026-${(sheets.length + 1).toString().padStart(3, '0')}`;
    const mappedLines = lines.map((row, idx) => ({
      line_number: idx + 1,
      description: row.description,
      calculation_type: row.calcType,
      nos: Number(row.nos),
      length: Number(row.l),
      breadth: Number(row.b),
      height_or_depth: Number(row.h),
      notes: ''
    }));

    measurementsService.createMeasurementSheet(
      {
        sheet_number: nextNumber,
        work_id: workId,
        title,
        measurement_date: new Date().toISOString().split('T')[0],
        measurement_type: measType,
        uom,
        unit_rate: Number(unitRate) || 0,
        notes
      },
      mappedLines
    );

    loadData();
    setIsNewModalOpen(false);
    setWorkId('');
    setTitle('');
    setUom('');
    setUnitRate('');
    setLines([]);
    setNotes('');
  };

  const handleVerify = (sheetId: string) => {
    measurementsService.verifyMeasurementSheet(sheetId, 'Site Engineer Rajesh');
    loadData();
  };

  const filteredSheets = sheets.filter(s => {
    const matchesWork = selectedWorkId === 'all' || s.work_id === selectedWorkId;
    const matchesSearch = s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.sheet_number.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesWork && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Ruler className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Site Measurement Books & Quantity Sheets</h1>
              <p className="text-sm text-slate-500">L × B × H dimensions, positive additions, negative cut-out deductions & RA verification</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewModalOpen(true)}
        >
          New Measurement Sheet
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
            placeholder="Search sheet number or title..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </div>
      </div>

      {/* Measurement Sheets List */}
      <div className="space-y-4">
        {filteredSheets.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No measurement sheets match your selection.
          </Card>
        ) : (
          filteredSheets.map((sheet) => {
            const isVerified = sheet.status === 'verified' || sheet.status === 'billed';

            return (
              <Card key={sheet.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{sheet.sheet_number}</span>
                      <Badge variant="outline" className="capitalize text-xs font-semibold">
                        {sheet.measurement_type} Mode
                      </Badge>
                      <Badge 
                        variant={isVerified ? 'success' : 'warning'}
                        className="capitalize text-xs font-semibold"
                      >
                        {sheet.status}
                      </Badge>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base mt-1">{sheet.title}</h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {sheet.work_title || 'Metro Plaza Commercial Fitout'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {sheet.measurement_date}
                      </span>
                      {sheet.verified_by && (
                        <span className="font-semibold text-emerald-700">
                          Verified By: {sheet.verified_by}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Net Measured Quantity</div>
                      <div className="text-lg font-bold text-navy-900">{sheet.total_net_quantity.toLocaleString()} {sheet.uom}</div>
                      <div className="text-xs text-slate-500">
                        @ ₹{sheet.unit_rate}/{sheet.uom} = <span className="font-bold text-slate-900">₹{(sheet.total_measured_value || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {!isVerified && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => handleVerify(sheet.id)}
                      >
                        Verify Sheet
                      </Button>
                    )}
                    {isVerified && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4" /> Verified for RA Billing
                      </span>
                    )}
                  </div>
                </div>

                {/* Lines Table */}
                <div className="mt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Dimension Breakdown (L × B × H):</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50 text-slate-400 uppercase font-semibold">
                        <tr>
                          <th className="px-3 py-2">Item Description</th>
                          <th className="px-3 py-2 text-center">Type</th>
                          <th className="px-3 py-2 text-right">Nos</th>
                          <th className="px-3 py-2 text-right">Length</th>
                          <th className="px-3 py-2 text-right">Breadth</th>
                          <th className="px-3 py-2 text-right">Height/Depth</th>
                          <th className="px-3 py-2 text-right">Line Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sheet.lines?.map((line) => {
                          const isDeduction = line.calculation_type === 'deduction';
                          return (
                            <tr key={line.id} className={isDeduction ? 'bg-red-50/40 text-red-900' : ''}>
                              <td className="px-3 py-2 font-medium text-slate-800">
                                {line.description}
                              </td>
                              <td className="px-3 py-2 text-center">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isDeduction ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                  {line.calculation_type}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right">{line.nos}</td>
                              <td className="px-3 py-2 text-right">{line.length}</td>
                              <td className="px-3 py-2 text-right">{line.breadth || '-'}</td>
                              <td className="px-3 py-2 text-right">{line.height_or_depth || '-'}</td>
                              <td className={`px-3 py-2 text-right font-bold ${isDeduction ? 'text-red-600' : 'text-slate-900'}`}>
                                {isDeduction ? '-' : '+'}{line.line_quantity} {sheet.uom}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal: New Measurement Sheet */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Record Detailed Measurement Sheet"
      >
        <form onSubmit={handleCreateSheet} className="space-y-4">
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Measurement Type</label>
              <select
                value={measType}
                onChange={e => {
                  const t = e.target.value as any;
                  setMeasType(t);
                  if (t === 'length') setUom('Rft');
                  if (t === 'area') setUom('SqFt');
                  if (t === 'volume') setUom('CuM');
                  if (t === 'units') setUom('Nos');
                }}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="length">Linear Length (Nos × L)</option>
                <option value="area">Surface Area (Nos × L × B)</option>
                <option value="volume">Volumetric (Nos × L × B × H)</option>
                <option value="units">Piece Units (Nos)</option>
              </select>
            </div>
          </div>

          <Input
            label="Sheet Description / Stage Component"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Second Floor Restrooms CPVC Pressure Line Measurement"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Unit of Measurement (UOM)"
              placeholder="e.g. Rft, SqFt, CuM, Nos"
              value={uom}
              onChange={e => setUom(e.target.value)}
              required
            />
            <Input
              label="Contract Billing Rate per Unit (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter unit rate"
              value={unitRate}
              onChange={e => setUnitRate(e.target.value)}
              required
            />
          </div>

          {/* Lines Grid */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-sm font-bold text-slate-800">Measurement Lines & Deductions</h4>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={handleAddLine}
              >
                Add Line
              </Button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {lines.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                  <div className="flex-1 min-w-[140px]">
                    <input
                      type="text"
                      value={row.description}
                      onChange={e => {
                        const updated = [...lines];
                        updated[idx].description = e.target.value;
                        setLines(updated);
                      }}
                      placeholder="Line description"
                      className="w-full border border-slate-300 rounded px-2 py-1"
                    />
                  </div>

                  <div className="w-24">
                    <select
                      value={row.calcType}
                      onChange={e => {
                        const updated = [...lines];
                        updated[idx].calcType = e.target.value as MeasurementCalcType;
                        setLines(updated);
                      }}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 font-semibold"
                    >
                      <option value="addition">+ Addition</option>
                      <option value="deduction">- Deduction</option>
                    </select>
                  </div>

                  <div className="w-14">
                    <input
                      type="number"
                      min="1"
                      required
                      value={row.nos || ''}
                      onChange={e => {
                        const updated = [...lines];
                        updated[idx].nos = Number(e.target.value);
                        setLines(updated);
                      }}
                      placeholder="Nos"
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-right"
                    />
                  </div>

                  <div className="w-16">
                    <input
                      type="number"
                      step="0.01"
                      value={row.l || ''}
                      onChange={e => {
                        const updated = [...lines];
                        updated[idx].l = Number(e.target.value);
                        setLines(updated);
                      }}
                      placeholder="L"
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-right"
                    />
                  </div>

                  {(measType === 'area' || measType === 'volume') && (
                    <div className="w-16">
                      <input
                        type="number"
                        step="0.01"
                        value={row.b || ''}
                        onChange={e => {
                          const updated = [...lines];
                          updated[idx].b = Number(e.target.value);
                          setLines(updated);
                        }}
                        placeholder="B"
                        className="w-full border border-slate-300 rounded px-1.5 py-1 text-right"
                      />
                    </div>
                  )}

                  {measType === 'volume' && (
                    <div className="w-16">
                      <input
                        type="number"
                        step="0.01"
                        value={row.h || ''}
                        onChange={e => {
                          const updated = [...lines];
                          updated[idx].h = Number(e.target.value);
                          setLines(updated);
                        }}
                        placeholder="H/D"
                        className="w-full border border-slate-300 rounded px-1.5 py-1 text-right"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveLine(idx)}
                    className="p-1 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Live Net Summary Box */}
          <div className="p-4 bg-navy-50 rounded-lg border border-navy-200 flex justify-between items-center">
            <div>
              <span className="text-xs uppercase font-bold text-navy-800 tracking-wider">Calculated Net Quantity</span>
              <div className="text-xl font-bold text-navy-950 mt-0.5">{netQuantity.toLocaleString()} {uom}</div>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase font-bold text-navy-800 tracking-wider">Total Measured Value</span>
              <div className="text-xl font-bold text-teal-700 mt-0.5">₹{totalValue.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <Input
            label="Verification Remarks / Survey Notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Verified physically on site with laser distance meter"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Measurement Sheet
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
