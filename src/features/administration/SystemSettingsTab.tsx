import React, { useState } from 'react';
import { Settings, CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';

interface SystemConfigState {
  defaultWorkMode: string;
  quotationValidityDays: string;
  minProfitMarginPct: string;
  minAdvancePct: string;
  maxManagerDiscountPct: string;
  attendanceCutoffTime: string;
  standardShiftHours: string;
  overtimeMultiplier: string;
  defaultWastagePct: string;
  defaultRetentionPct: string;
  warrantyMonths: string;
  defaultGstPct: string;
  defaultTdsPct: string;
  pfEmployeePct: string;
  esiEmployeePct: string;
}

const STORAGE_KEY = 'erp_system_configuration_v1';

const EMPTY_CONFIG: SystemConfigState = {
  defaultWorkMode: '',
  quotationValidityDays: '',
  minProfitMarginPct: '',
  minAdvancePct: '',
  maxManagerDiscountPct: '',
  attendanceCutoffTime: '',
  standardShiftHours: '',
  overtimeMultiplier: '',
  defaultWastagePct: '',
  defaultRetentionPct: '',
  warrantyMonths: '',
  defaultGstPct: '',
  defaultTdsPct: '',
  pfEmployeePct: '',
  esiEmployeePct: '',
};

export const SystemSettingsTab: React.FC = () => {
  const [config, setConfig] = useState<SystemConfigState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...EMPTY_CONFIG, ...JSON.parse(saved) } : EMPTY_CONFIG;
    } catch {
      return EMPTY_CONFIG;
    }
  });
  const [savedBanner, setSavedBanner] = useState(false);

  const updateField = (field: keyof SystemConfigState, val: string) => {
    setConfig(prev => ({ ...prev, [field]: val }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3500);
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200 mb-5">
        <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
          <Settings className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">System Configuration & Governance Rules</h2>
          <p className="text-xs text-slate-500">
            Work modes, quotation margin floors, discount caps, attendance & overtime rules, retention, GST, TDS, PF & ESI policies
          </p>
        </div>
      </div>

      {savedBanner && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>System configuration rules saved successfully.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Select
            label="Default Work Mode"
            value={config.defaultWorkMode}
            onChange={e => updateField('defaultWorkMode', e.target.value)}
          >
            <option value="">Select Mode...</option>
            <option value="site_project">Site Project</option>
            <option value="shop_job_order">Shop Job Order</option>
            <option value="service_consultation">Service & Consultation</option>
          </Select>
          <Input
            label="Quotation Validity (Days)"
            type="number"
            min="1"
            value={config.quotationValidityDays}
            onChange={e => updateField('quotationValidityDays', e.target.value)}
            placeholder="e.g. 30"
          />
          <Input
            label="Minimum Profit Margin (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.minProfitMarginPct}
            onChange={e => updateField('minProfitMarginPct', e.target.value)}
            placeholder="e.g. 15"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            label="Min Advance Requirement (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.minAdvancePct}
            onChange={e => updateField('minAdvancePct', e.target.value)}
            placeholder="e.g. 20"
          />
          <Input
            label="Manager Discount Cap (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.maxManagerDiscountPct}
            onChange={e => updateField('maxManagerDiscountPct', e.target.value)}
            placeholder="e.g. 5"
          />
          <Input
            label="Standard Shift Hours"
            type="number"
            step="0.5"
            min="1"
            value={config.standardShiftHours}
            onChange={e => updateField('standardShiftHours', e.target.value)}
            placeholder="e.g. 8"
          />
          <Input
            label="Overtime Rate Multiplier"
            type="number"
            step="0.1"
            min="1"
            value={config.overtimeMultiplier}
            onChange={e => updateField('overtimeMultiplier', e.target.value)}
            placeholder="e.g. 1.5"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            label="Attendance Cut-off Time"
            type="time"
            value={config.attendanceCutoffTime}
            onChange={e => updateField('attendanceCutoffTime', e.target.value)}
          />
          <Input
            label="Material Wastage Limit (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.defaultWastagePct}
            onChange={e => updateField('defaultWastagePct', e.target.value)}
            placeholder="e.g. 5"
          />
          <Input
            label="Default Retention (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.defaultRetentionPct}
            onChange={e => updateField('defaultRetentionPct', e.target.value)}
            placeholder="e.g. 5"
          />
          <Input
            label="Default Warranty (Months)"
            type="number"
            min="0"
            value={config.warrantyMonths}
            onChange={e => updateField('warrantyMonths', e.target.value)}
            placeholder="e.g. 12"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            label="Default GST (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.defaultGstPct}
            onChange={e => updateField('defaultGstPct', e.target.value)}
            placeholder="e.g. 18"
          />
          <Input
            label="Default TDS Rate (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.defaultTdsPct}
            onChange={e => updateField('defaultTdsPct', e.target.value)}
            placeholder="e.g. 2"
          />
          <Input
            label="PF Employee Rate (%)"
            type="number"
            step="0.1"
            min="0"
            value={config.pfEmployeePct}
            onChange={e => updateField('pfEmployeePct', e.target.value)}
            placeholder="e.g. 12"
          />
          <Input
            label="ESI Employee Rate (%)"
            type="number"
            step="0.01"
            min="0"
            value={config.esiEmployeePct}
            onChange={e => updateField('esiEmployeePct', e.target.value)}
            placeholder="e.g. 0.75"
          />
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200">
          <Button type="submit" variant="primary">
            Save Configuration
          </Button>
        </div>
      </form>
    </Card>
  );
};
