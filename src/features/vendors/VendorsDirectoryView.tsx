import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  Plus, 
  Search, 
  Star,
  FileSpreadsheet
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { vendorService } from '../../services/vendorService';
import { Vendor, VendorType } from '../../types/vendors';

export const VendorsDirectoryView: React.FC = () => {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [isNewVendorModalOpen, setIsNewVendorModalOpen] = useState(false);
  const [isRateCardModalOpen, setIsRateCardModalOpen] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');

  // Vendor Form
  const [vendorCode, setVendorCode] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [vendorType, setVendorType] = useState<VendorType>('subcontractor');
  const [trade, setTrade] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [tdsSection, setTdsSection] = useState('');
  const [tdsRate, setTdsRate] = useState('');
  const [creditDays, setCreditDays] = useState('');

  // Rate Card Form
  const [rateItemName, setRateItemName] = useState('');
  const [rateUom, setRateUom] = useState('');
  const [agreedRate, setAgreedRate] = useState('');

  const loadData = () => {
    setVendors(vendorService.getVendors());
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateVendor = (e: React.FormEvent) => {
    e.preventDefault();
    vendorService.createVendor({
      vendor_code: vendorCode.trim() || `VEN-${(vendors.length + 1).toString().padStart(3, '0')}`,
      name,
      company_name: companyName,
      vendor_type: vendorType,
      trade,
      contact_person: contactPerson,
      phone,
      email,
      gstin,
      pan,
      tds_section: tdsSection || 'none',
      tds_rate_pct: Number(tdsRate) || 0,
      credit_period_days: Number(creditDays) || 0,
      rating: 4.5,
      is_active: true
    });

    loadData();
    setIsNewVendorModalOpen(false);
    setVendorCode('');
    setName('');
    setCompanyName('');
    setTrade('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setGstin('');
    setPan('');
    setTdsSection('');
    setTdsRate('');
    setCreditDays('');
  };

  const handleAddRateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVendorId) return;

    vendorService.addRateCard({
      vendor_id: selectedVendorId,
      item_or_service_name: rateItemName,
      uom: rateUom,
      agreed_rate: Number(agreedRate) || 0,
      valid_from: new Date().toISOString().split('T')[0]
    });

    loadData();
    setIsRateCardModalOpen(false);
    setRateItemName('');
    setRateUom('');
    setAgreedRate('');
    setSelectedVendorId('');
  };

  const filteredVendors = vendors.filter(v => {
    const matchesType = typeFilter === 'all' || v.vendor_type === typeFilter;
    const matchesSearch = v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          v.vendor_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (v.company_name && v.company_name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesType && matchesSearch;
  });

  const totalOutstanding = vendors.reduce((sum, v) => sum + v.outstanding_payable, 0);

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
              <h1 className="text-2xl font-bold text-slate-900">Vendors, Suppliers & Subcontractors</h1>
              <p className="text-sm text-slate-500">Commercial directories, price agreements, statutory TDS settings & credit ledgers</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewVendorModalOpen(true)}
        >
          Register Vendor
        </Button>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-navy-800">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Registered Commercial Partners</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{vendors.length} Vendors</h3>
          <p className="text-xs text-slate-500 mt-1">Material suppliers, sub-agencies & rentals</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-red-500">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Outstanding Payables</p>
          <h3 className="text-2xl font-bold text-red-600 mt-1">₹{totalOutstanding.toLocaleString('en-IN')}</h3>
          <p className="text-xs text-slate-500 mt-1">Across approved bills and purchase invoices</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-teal-600">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Statutory TDS Compliance</p>
          <h3 className="text-2xl font-bold text-teal-700 mt-1">100% Tax Mapped</h3>
          <p className="text-xs text-teal-600 font-medium mt-1">Section 194C & 194J automated withholding</p>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-2">Category:</span>
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
          >
            <option value="all">All Vendors</option>
            <option value="subcontractor">Subcontractors</option>
            <option value="material_supplier">Material Suppliers</option>
            <option value="equipment_rental">Equipment Rental</option>
            <option value="transport_logistics">Transport & Logistics</option>
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search vendor name, code, trade..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </div>
      </div>

      {/* Vendor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredVendors.map((vendor) => (
          <Card key={vendor.id} className="p-5 border-t-4 border-t-navy-800 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-xs font-bold text-slate-400">{vendor.vendor_code}</span>
                  <h3 className="font-bold text-slate-900 text-lg mt-0.5">{vendor.name}</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {vendor.company_name} | Trade: <strong className="text-slate-700">{vendor.trade || 'General'}</strong>
                  </p>
                </div>
                <Badge variant="outline" className="capitalize text-xs font-semibold">
                  {vendor.vendor_type.replace('_', ' ')}
                </Badge>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>GSTIN: <span className="font-mono font-bold text-slate-800">{vendor.gstin || 'N/A'}</span></div>
                <div>PAN: <span className="font-mono font-bold text-slate-800">{vendor.pan || 'N/A'}</span></div>
                <div>TDS Config: <span className="font-semibold text-indigo-700">Sec {vendor.tds_section} @ {vendor.tds_rate_pct}%</span></div>
                <div>Credit Period: <span className="font-bold text-slate-800">{vendor.credit_period_days} Days</span></div>
                <div>Contact: <span className="font-medium text-slate-800">{vendor.contact_person || vendor.phone}</span></div>
                <div className="flex items-center gap-1 text-amber-600 font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-500" /> {vendor.rating} Rating
                </div>
              </div>

              {/* Rate Cards Preview */}
              {vendor.rate_cards && vendor.rate_cards.length > 0 && (
                <div className="mt-3 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" /> Agreed Rate Agreement:
                  </div>
                  {vendor.rate_cards.map(rc => (
                    <div key={rc.id} className="flex justify-between text-slate-600">
                      <span>{rc.item_or_service_name}:</span>
                      <span className="font-bold text-slate-900">₹{rc.agreed_rate}/{rc.uom}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-between items-center">
              <div>
                <span className="text-[11px] text-slate-400 block uppercase font-bold tracking-wider">Outstanding Payable</span>
                <span className="text-lg font-bold text-red-600">₹{vendor.outstanding_payable.toLocaleString('en-IN')}</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedVendorId(vendor.id);
                  setIsRateCardModalOpen(true);
                }}
              >
                + Add Rate Card
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Modal: New Vendor */}
      <Modal
        isOpen={isNewVendorModalOpen}
        onClose={() => setIsNewVendorModalOpen(false)}
        title="Register New Commercial Vendor / Subcontractor"
      >
        <form onSubmit={handleCreateVendor} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Vendor Code"
              value={vendorCode}
              onChange={e => setVendorCode(e.target.value)}
              placeholder="VEN-003"
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Partner Type</label>
              <select
                value={vendorType}
                onChange={e => setVendorType(e.target.value as any)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="subcontractor">Subcontractor (Labour + Equipment)</option>
                <option value="material_supplier">Material Supplier (Raw Materials)</option>
                <option value="equipment_rental">Equipment & Machinery Rental</option>
                <option value="transport_logistics">Transport & Logistics</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Trade / Brand Name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Modern HVAC Ducting Solutions"
              required
            />
            <Input
              label="Company Legal Name"
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
              placeholder="Modern Air Solutions Pvt Ltd"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Specialized Trade"
              value={trade}
              onChange={e => setTrade(e.target.value)}
              placeholder="HVAC / Waterproofing"
            />
            <Input
              label="Contact Person"
              value={contactPerson}
              onChange={e => setContactPerson(e.target.value)}
              placeholder="Sundar Manager"
            />
            <Input
              label="Phone Number"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+91 98401 22334"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="GSTIN"
              value={gstin}
              onChange={e => setGstin(e.target.value)}
              placeholder="33AAECS1234F1Z1"
            />
            <Input
              label="PAN"
              value={pan}
              onChange={e => setPan(e.target.value)}
              placeholder="AAECS1234F"
            />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="billing@vendor.com"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">TDS Section</label>
              <select
                value={tdsSection}
                onChange={e => {
                  const sec = e.target.value;
                  setTdsSection(sec);
                  if (sec === '194C') setTdsRate('2');
                  if (sec === '194J') setTdsRate('10');
                  if (sec === 'none') setTdsRate('0');
                  if (!sec) setTdsRate('');
                }}
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="">Select TDS section...</option>
                <option value="194C">Section 194C (Contractor: 1% / 2%)</option>
                <option value="194J">Section 194J (Technical Services: 10%)</option>
                <option value="none">Exempt (0% TDS)</option>
              </select>
            </div>
            <Input
              label="TDS Rate (%)"
              type="number"
              min="0"
              step="0.1"
              placeholder="Enter TDS %"
              value={tdsRate}
              onChange={e => setTdsRate(e.target.value)}
              required
            />
            <Input
              label="Credit Period (Days)"
              type="number"
              min="0"
              placeholder="Enter credit days"
              value={creditDays}
              onChange={e => setCreditDays(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewVendorModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Vendor Profile
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Rate Card */}
      <Modal
        isOpen={isRateCardModalOpen}
        onClose={() => setIsRateCardModalOpen(false)}
        title="Add Agreed Price Agreement / Rate Card"
      >
        <form onSubmit={handleAddRateCard} className="space-y-4">
          <Input
            label="Service / Item Name"
            value={rateItemName}
            onChange={e => setRateItemName(e.target.value)}
            placeholder="e.g. 200mm Core Drilling Hole"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Unit of Measurement (UOM)"
              value={rateUom}
              onChange={e => setRateUom(e.target.value)}
              placeholder="Nos, Rft, SqFt, Days"
              required
            />
            <Input
              label="Agreed Rate (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter agreed rate"
              value={agreedRate}
              onChange={e => setAgreedRate(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsRateCardModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Rate Agreement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
