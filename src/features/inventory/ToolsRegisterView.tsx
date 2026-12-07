import React, { useState, useEffect } from 'react';
import { 
  Wrench, 
  Plus, 
  User, 
  Building, 
  RotateCcw, 
  Clock 
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { workforceService } from '../../services/workforceService';
import { worksService } from '../../services/worksService';
import { Tool, ToolAssignment, ToolCondition } from '../../types/inventory';
import { Worker } from '../../types/workforce';
import { Work } from '../../types/works';

export const ToolsRegisterView: React.FC = () => {
  const [tools, setTools] = useState<Tool[]>([]);
  const [assignments, setAssignments] = useState<ToolAssignment[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [works, setWorks] = useState<Work[]>([]);

  // Modals
  const [isNewToolModalOpen, setIsNewToolModalOpen] = useState(false);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [selectedToolId, setSelectedToolId] = useState<string>('');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('');

  // Tool Form
  const [toolCode, setToolCode] = useState('');
  const [toolName, setToolName] = useState('');
  const [toolCategory, setToolCategory] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [purchaseValue, setPurchaseValue] = useState('');
  const [dailyRentalRate, setDailyRentalRate] = useState('');

  // Issue Form
  const [issueWorkerId, setIssueWorkerId] = useState('');
  const [issueWorkId, setIssueWorkId] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [issueNotes, setIssueNotes] = useState('');

  // Return Form
  const [returnCondition, setReturnCondition] = useState<ToolCondition>('good');
  const [damageFee, setDamageFee] = useState('');
  const [returnNotes, setReturnNotes] = useState('');

  const loadData = () => {
    setTools(inventoryService.getTools());
    setAssignments(inventoryService.getToolAssignments());
    setWorkers(workforceService.getWorkers());
    setWorks(worksService.getWorks());
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateTool = (e: React.FormEvent) => {
    e.preventDefault();
    inventoryService.createTool({
      tool_code: toolCode.trim() || `TOOL-${Date.now().toString().slice(-4)}`,
      name: toolName,
      category: toolCategory,
      serial_number: serialNumber,
      purchase_value: Number(purchaseValue) || 0,
      daily_rental_rate: Number(dailyRentalRate) || 0,
      current_condition: 'brand_new',
      is_available: true
    });

    loadData();
    setIsNewToolModalOpen(false);
    setToolCode('');
    setToolName('');
    setToolCategory('');
    setSerialNumber('');
    setPurchaseValue('');
    setDailyRentalRate('');
  };

  const handleIssueTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedToolId) return;

    inventoryService.issueTool(
      selectedToolId,
      issueWorkerId || undefined,
      issueWorkId || undefined,
      expectedReturnDate,
      'Storekeeper Senthil',
      issueNotes
    );

    loadData();
    setIsIssueModalOpen(false);
    setSelectedToolId('');
    setIssueWorkerId('');
    setIssueWorkId('');
    setExpectedReturnDate('');
    setIssueNotes('');
  };

  const handleReturnTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignmentId) return;

    inventoryService.returnTool(
      selectedAssignmentId,
      returnCondition,
      Number(damageFee) || 0,
      'Quality Inspector',
      returnNotes
    );

    loadData();
    setIsReturnModalOpen(false);
    setSelectedAssignmentId('');
    setDamageFee('');
    setReturnNotes('');
  };

  const activeAssignments = assignments.filter(a => a.status === 'active');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Wrench className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Tools, Machinery & Equipment Register</h1>
              <p className="text-sm text-slate-500">Asset tracking, daily rental costing, check-out custody, condition inspection & damage recovery</p>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <Button 
            variant="secondary"
            icon={<RotateCcw className="w-4 h-4" />}
            onClick={() => {
              if (activeAssignments.length > 0) {
                setSelectedAssignmentId(activeAssignments[0].id);
              }
              setIsReturnModalOpen(true);
            }}
          >
            Inspect & Return Tool
          </Button>
          <Button 
            variant="primary" 
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsNewToolModalOpen(true)}
          >
            Register Tool Asset
          </Button>
        </div>
      </div>

      {/* Tools Master List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tools.map((tool) => {
          const activeAssignment = assignments.find(
            a => a.tool_id === tool.id && a.status === 'active'
          );
          const assignedWorker = workers.find(w => w.id === tool.assigned_to_worker_id);
          const assignedWork = works.find(w => w.id === tool.assigned_to_work_id);

          return (
            <Card key={tool.id} className="p-5 flex flex-col justify-between border-t-4 border-t-navy-800">
              <div>
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-400">{tool.tool_code}</span>
                    <h3 className="font-bold text-slate-900 mt-1">{tool.name}</h3>
                    <p className="text-xs text-slate-500 font-medium">{tool.category} | S/N: {tool.serial_number || 'N/A'}</p>
                  </div>
                  <Badge 
                    variant={tool.is_available ? 'success' : 'warning'}
                    className="text-xs capitalize font-semibold"
                  >
                    {tool.is_available ? 'In Store' : 'On Site'}
                  </Badge>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Daily Rental Valuation:</span>
                    <span className="font-bold text-slate-900">₹{tool.daily_rental_rate}/day</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Asset Purchase Value:</span>
                    <span className="font-semibold text-slate-800">₹{tool.purchase_value.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Operating Condition:</span>
                    <Badge variant="outline" className="capitalize text-xs font-semibold">
                      {tool.current_condition.replace('_', ' ')}
                    </Badge>
                  </div>

                  {!tool.is_available && (
                    <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900">
                      <div className="font-bold flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Deployed Assignment:
                      </div>
                      {assignedWorker && (
                        <div className="mt-1 flex items-center gap-1 text-xs">
                          <User className="w-3 h-3 text-slate-500" /> Worker: {assignedWorker.full_name}
                        </div>
                      )}
                      {assignedWork && (
                        <div className="flex items-center gap-1 text-xs">
                          <Building className="w-3 h-3 text-slate-500" /> Work: {assignedWork.title}
                        </div>
                      )}
                      {activeAssignment && (
                        <div className="text-[11px] text-amber-800 mt-1">
                          Due Return: {activeAssignment.expected_return_date}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
                {tool.is_available ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedToolId(tool.id);
                      setIsIssueModalOpen(true);
                    }}
                  >
                    Issue / Check Out
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => {
                      if (activeAssignment) {
                        setSelectedAssignmentId(activeAssignment.id);
                        setIsReturnModalOpen(true);
                      }
                    }}
                  >
                    Return & Inspect
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Modal: New Tool Asset */}
      <Modal
        isOpen={isNewToolModalOpen}
        onClose={() => setIsNewToolModalOpen(false)}
        title="Register New Machinery / Tool Asset"
      >
        <form onSubmit={handleCreateTool} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Tool Asset Code"
              value={toolCode}
              onChange={e => setToolCode(e.target.value)}
              placeholder="TOOL-WLD-001"
              required
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Asset Category</label>
              <select
                value={toolCategory}
                onChange={e => setToolCategory(e.target.value)}
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="">Select category...</option>
                <option value="Power Tools">Power Tools (Drills, Grinders)</option>
                <option value="Piping Machinery">Piping Machinery (Threading, Cutters)</option>
                <option value="Measurement Instruments">Measurement Instruments (Lasers, Levels)</option>
                <option value="Generators & Motors">Generators & Compressors</option>
                <option value="Safety & Scaffolding">Safety Harnesses & Ladders</option>
              </select>
            </div>
          </div>

          <Input
            label="Equipment Description / Model"
            value={toolName}
            onChange={e => setToolName(e.target.value)}
            placeholder="Makita Heavy Duty Demolition Breaker Hammer"
            required
          />

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Serial Number"
              value={serialNumber}
              onChange={e => setSerialNumber(e.target.value)}
              placeholder="SN-MKT-8823"
            />
            <Input
              label="Purchase Value (₹)"
              type="number"
              min="0"
              placeholder="Enter purchase value"
              value={purchaseValue}
              onChange={e => setPurchaseValue(e.target.value)}
              required
            />
            <Input
              label="Daily Rental Rate (₹)"
              type="number"
              min="0"
              placeholder="Enter daily rate"
              value={dailyRentalRate}
              onChange={e => setDailyRentalRate(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewToolModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Register Asset
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Issue Tool */}
      <Modal
        isOpen={isIssueModalOpen}
        onClose={() => setIsIssueModalOpen(false)}
        title="Check Out / Issue Tool to Site or Worker"
      >
        <form onSubmit={handleIssueTool} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Select Tool</label>
            <select
              value={selectedToolId}
              onChange={e => setSelectedToolId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              required
            >
              <option value="">Select tool asset...</option>
              {tools.filter(t => t.is_available).map(t => (
                <option key={t.id} value={t.id}>{t.tool_code} - {t.name} (₹{t.daily_rental_rate}/day)</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Assigned Custodian Worker</label>
              <select
                value={issueWorkerId}
                onChange={e => setIssueWorkerId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="">No individual worker (Site allocation)</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>{w.full_name} ({w.worker_code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Assigned Project Work</label>
              <select
                value={issueWorkId}
                onChange={e => setIssueWorkId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="">Select work project...</option>
                {works.map(w => (
                  <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Expected Return Date"
            type="date"
            value={expectedReturnDate}
            onChange={e => setExpectedReturnDate(e.target.value)}
            required
          />

          <Input
            label="Issue Purpose / Site Notes"
            value={issueNotes}
            onChange={e => setIssueNotes(e.target.value)}
            placeholder="For electrical conduit carving on 2nd floor"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsIssueModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm Check-Out
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Return Tool */}
      <Modal
        isOpen={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        title="Inspect & Return Tool Asset"
      >
        <form onSubmit={handleReturnTool} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Select Active Deployment</label>
            <select
              value={selectedAssignmentId}
              onChange={e => setSelectedAssignmentId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              required
            >
              <option value="">Select deployment...</option>
              {activeAssignments.map(a => (
                <option key={a.id} value={a.id}>
                  {a.tool_code} - {a.tool_name} (Issued: {a.issued_date})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Condition at Return</label>
              <select
                value={returnCondition}
                onChange={e => setReturnCondition(e.target.value as ToolCondition)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="good">Good Working Condition</option>
                <option value="fair">Fair (Normal Wear & Tear)</option>
                <option value="needs_repair">Needs Repair / Maintenance</option>
                <option value="damaged">Damaged (Fault of Operator)</option>
                <option value="lost">Lost / Missing</option>
              </select>
            </div>
            <Input
              label="Damage Recovery Fee (₹)"
              type="number"
              min="0"
              placeholder="Enter fee (0 if none)"
              value={damageFee}
              onChange={e => setDamageFee(e.target.value)}
            />
          </div>

          <Input
            label="Inspection Remarks"
            value={returnNotes}
            onChange={e => setReturnNotes(e.target.value)}
            placeholder="Drill chuck and motor inspected. Operates smoothly."
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsReturnModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Complete Inspection & Return
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
