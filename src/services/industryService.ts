import {
  JewelleryJobOrder,
  TailoringJobOrder,
  PrintingJobOrder,
  CustomMfgJobOrder,
  MakingChargeType,
  MetalType,
  GarmentType,
  FabricSource,
  LaminationType,
  BindingType,
  PrintMethod,
} from '../types/industryVariants';
import { generateUUID } from '../utils/uuid';
import { worksService } from './worksService';
import { workforceService } from './workforceService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
} from './persistenceHelper';

class IndustryStore extends BaseStore {
  private jewelleryOrders: JewelleryJobOrder[] = [];
  private tailoringOrders: TailoringJobOrder[] = [];
  private printingOrders: PrintingJobOrder[] = [];
  private customMfgOrders: CustomMfgJobOrder[] = [];

  constructor() {
    super();
    this.jewelleryOrders = loadCache<JewelleryJobOrder[]>('erp_jewellery_orders', []);
    this.tailoringOrders = loadCache<TailoringJobOrder[]>('erp_tailoring_orders', []);
    this.printingOrders = loadCache<PrintingJobOrder[]>('erp_printing_orders', []);
    this.customMfgOrders = loadCache<CustomMfgJobOrder[]>('erp_custom_mfg_orders', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteJewellery,
      remoteTailoring,
      remotePrinting,
      remoteCustomMfg,
    ] = await Promise.all([
      safeFetch<JewelleryJobOrder>('jewellery_job_orders'),
      safeFetch<TailoringJobOrder>('tailoring_job_orders'),
      safeFetch<PrintingJobOrder>('printing_job_orders'),
      safeFetch<CustomMfgJobOrder>('custom_mfg_job_orders'),
    ]);

    let changed = false;
    if (remoteJewellery) {
      this.jewelleryOrders = remoteJewellery;
      saveCache('erp_jewellery_orders', this.jewelleryOrders);
      changed = true;
    }
    if (remoteTailoring) {
      this.tailoringOrders = remoteTailoring;
      saveCache('erp_tailoring_orders', this.tailoringOrders);
      changed = true;
    }
    if (remotePrinting) {
      this.printingOrders = remotePrinting;
      saveCache('erp_printing_orders', this.printingOrders);
      changed = true;
    }
    if (remoteCustomMfg) {
      this.customMfgOrders = remoteCustomMfg;
      saveCache('erp_custom_mfg_orders', this.customMfgOrders);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // =========================================================================
  // 1. JEWELLERY CALCULATION ENGINE
  // =========================================================================
  public getJewelleryOrders(): JewelleryJobOrder[] {
    const works = worksService.getWorks();
    const workers = workforceService.getWorkers();
    return this.jewelleryOrders.map(order => ({
      ...order,
      work: works.find(w => w.id === order.work_id),
      karigar: workers.find(w => w.id === order.karigar_worker_id),
    }));
  }

  public calculateJewelleryEstimate(data: {
    gross_weight_grams: number;
    stone_weight_carats?: number;
    stone_cost?: number;
    daily_metal_rate_per_gram: number;
    wastage_percentage: number;
    making_charge_type: MakingChargeType;
    making_charge_rate: number;
    old_gold_exchange_grams?: number;
    old_gold_purity_percent?: number;
  }): {
    net_metal_weight_grams: number;
    total_metal_cost: number;
    total_making_charges: number;
    gross_job_value: number;
    old_gold_melt_value: number;
    net_customer_payable: number;
  } {
    const stoneCarats = data.stone_weight_carats || 0;
    const stoneGrams = stoneCarats * 0.2;
    const netWeight = Math.max(0.001, Math.round((data.gross_weight_grams - stoneGrams) * 1000) / 1000);

    const wastageMultiplier = 1 + (data.wastage_percentage || 0) / 100;
    const billableMetalWeight = netWeight * wastageMultiplier;
    const metalCost = Math.round(billableMetalWeight * data.daily_metal_rate_per_gram);

    let makingCharges = 0;
    if (data.making_charge_type === 'per_gram') {
      makingCharges = Math.round(netWeight * data.making_charge_rate);
    } else if (data.making_charge_type === 'flat') {
      makingCharges = Math.round(data.making_charge_rate);
    } else if (data.making_charge_type === 'percentage') {
      makingCharges = Math.round((metalCost * data.making_charge_rate) / 100);
    }

    const stoneCost = data.stone_cost || 0;
    const grossValue = metalCost + makingCharges + stoneCost;

    let oldGoldMeltValue = 0;
    if (data.old_gold_exchange_grams && data.old_gold_exchange_grams > 0) {
      const purityRatio = (data.old_gold_purity_percent || 100) / 100;
      oldGoldMeltValue = Math.round((data.old_gold_exchange_grams * purityRatio) * data.daily_metal_rate_per_gram * 0.98);
    }

    const netPayable = Math.max(0, grossValue - oldGoldMeltValue);

    return {
      net_metal_weight_grams: netWeight,
      total_metal_cost: metalCost,
      total_making_charges: makingCharges,
      gross_job_value: grossValue,
      old_gold_melt_value: oldGoldMeltValue,
      net_customer_payable: netPayable,
    };
  }

  public createJewelleryJobOrder(data: {
    work_id: string;
    metal_type: MetalType;
    item_category: string;
    purity_hallmark?: string;
    gross_weight_grams: number;
    stone_weight_carats?: number;
    stone_cost?: number;
    stone_description?: string;
    daily_metal_rate_per_gram: number;
    wastage_percentage: number;
    making_charge_type: MakingChargeType;
    making_charge_rate: number;
    old_gold_exchange_grams?: number;
    old_gold_purity_percent?: number;
    karigar_worker_id?: string;
    design_reference_sketch?: string;
  }): JewelleryJobOrder {
    const calc = this.calculateJewelleryEstimate(data);

    const newOrder: JewelleryJobOrder = {
      id: generateUUID(),
      work_id: data.work_id,
      metal_type: data.metal_type,
      daily_metal_rate_per_gram: data.daily_metal_rate_per_gram,
      item_category: data.item_category,
      purity_hallmark: data.purity_hallmark || '916 BIS Hallmarked Gold',
      gross_weight_grams: data.gross_weight_grams,
      stone_weight_carats: data.stone_weight_carats || 0,
      stone_cost: data.stone_cost || 0,
      stone_description: data.stone_description,
      net_metal_weight_grams: calc.net_metal_weight_grams,
      wastage_percentage: data.wastage_percentage,
      making_charge_type: data.making_charge_type,
      making_charge_rate: data.making_charge_rate,
      total_metal_cost: calc.total_metal_cost,
      total_making_charges: calc.total_making_charges,
      gross_job_value: calc.gross_job_value,
      old_gold_exchange_grams: data.old_gold_exchange_grams || 0,
      old_gold_purity_percent: data.old_gold_purity_percent || 0,
      old_gold_melt_value: calc.old_gold_melt_value,
      net_customer_payable: calc.net_customer_payable,
      design_reference_sketch: data.design_reference_sketch,
      karigar_worker_id: data.karigar_worker_id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.jewelleryOrders.unshift(newOrder);
    saveCache('erp_jewellery_orders', this.jewelleryOrders);
    this.notify();

    safeInsert('jewellery_job_orders', newOrder);

    return newOrder;
  }

  // =========================================================================
  // 2. TAILORING CALCULATION ENGINE
  // =========================================================================
  public getTailoringOrders(): TailoringJobOrder[] {
    const works = worksService.getWorks();
    const workers = workforceService.getWorkers();
    return this.tailoringOrders.map(order => ({
      ...order,
      work: works.find(w => w.id === order.work_id),
      master_tailor: workers.find(w => w.id === order.master_tailor_worker_id),
    }));
  }

  public calculateTailoringJob(data: {
    stitching_base_rate: number;
    embroidery_handwork_charge?: number;
    trim_accessories_charge?: number;
  }): number {
    return Math.round(
      data.stitching_base_rate + 
      (data.embroidery_handwork_charge || 0) + 
      (data.trim_accessories_charge || 0)
    );
  }

  public createTailoringJobOrder(data: {
    work_id: string;
    garment_type: GarmentType;
    fabric_source: FabricSource;
    fabric_name?: string;
    fabric_length_meters: number;
    shrinkage_wash_done: boolean;
    chest_inches?: number;
    waist_inches?: number;
    hip_inches?: number;
    shoulder_inches?: number;
    sleeve_length_inches?: number;
    neck_inches?: number;
    inseam_inches?: number;
    full_length_inches?: number;
    lining_required: boolean;
    lining_fabric_type?: string;
    stitching_base_rate: number;
    embroidery_handwork_charge?: number;
    trim_accessories_charge?: number;
    first_trial_date?: string;
    final_delivery_date: string;
    master_tailor_worker_id?: string;
    special_fit_notes?: string;
  }): TailoringJobOrder {
    const totalValue = this.calculateTailoringJob(data);

    const newOrder: TailoringJobOrder = {
      id: generateUUID(),
      work_id: data.work_id,
      garment_type: data.garment_type,
      fabric_source: data.fabric_source,
      fabric_name: data.fabric_name,
      fabric_length_meters: data.fabric_length_meters,
      shrinkage_wash_done: data.shrinkage_wash_done,
      chest_inches: data.chest_inches,
      waist_inches: data.waist_inches,
      hip_inches: data.hip_inches,
      shoulder_inches: data.shoulder_inches,
      sleeve_length_inches: data.sleeve_length_inches,
      neck_inches: data.neck_inches,
      inseam_inches: data.inseam_inches,
      full_length_inches: data.full_length_inches,
      lining_required: data.lining_required,
      lining_fabric_type: data.lining_fabric_type,
      stitching_base_rate: data.stitching_base_rate,
      embroidery_handwork_charge: data.embroidery_handwork_charge || 0,
      trim_accessories_charge: data.trim_accessories_charge || 0,
      total_tailoring_value: totalValue,
      first_trial_date: data.first_trial_date,
      final_delivery_date: data.final_delivery_date,
      master_tailor_worker_id: data.master_tailor_worker_id,
      special_fit_notes: data.special_fit_notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.tailoringOrders.unshift(newOrder);
    saveCache('erp_tailoring_orders', this.tailoringOrders);
    this.notify();

    safeInsert('tailoring_job_orders', newOrder);

    return newOrder;
  }

  // =========================================================================
  // 3. COMMERCIAL PRINTING CALCULATION ENGINE
  // =========================================================================
  public getPrintingOrders(): PrintingJobOrder[] {
    const works = worksService.getWorks();
    return this.printingOrders.map(order => ({
      ...order,
      work: works.find(w => w.id === order.work_id),
    }));
  }

  public calculatePrintingEstimate(data: {
    quantity_copies: number;
    pages_count: number;
    ups_per_sheet: number;
    paper_rate_per_sheet: number;
    ctp_plates_count: number;
    plate_rate_each?: number;
    impression_rate_per_thousand: number;
    lamination_type: LaminationType;
    lamination_rate_per_sheet?: number;
    finishing_cost?: number;
    binding_type: BindingType;
    binding_rate_per_copy?: number;
  }): {
    total_sheets_required: number;
    paper_cost: number;
    plate_cost: number;
    press_impression_cost: number;
    lamination_cost: number;
    binding_cost: number;
    total_print_job_cost: number;
  } {
    const pages = Math.max(1, data.pages_count);
    const formsPerBook = Math.ceil(pages / 2);
    const sheetsPerCopy = formsPerBook / Math.max(1, data.ups_per_sheet);

    const netSheets = Math.ceil(data.quantity_copies * sheetsPerCopy);
    const totalSheets = Math.ceil(netSheets * 1.05);

    const paperCost = Math.round(totalSheets * data.paper_rate_per_sheet);
    const plateCost = Math.round(data.ctp_plates_count * (data.plate_rate_each || 450));
    const pressImpressions = Math.ceil(totalSheets / 1000);
    const pressCost = Math.round(pressImpressions * data.impression_rate_per_thousand);

    let laminationCost = 0;
    if (data.lamination_type !== 'none') {
      laminationCost = Math.round(totalSheets * (data.lamination_rate_per_sheet || 0.65));
    }

    let bindingCost = 0;
    if (data.binding_type !== 'none') {
      bindingCost = Math.round(data.quantity_copies * (data.binding_rate_per_copy || 2.0));
    }

    const finishingCost = data.finishing_cost || 0;
    const totalCost = paperCost + plateCost + pressCost + laminationCost + finishingCost + bindingCost;

    return {
      total_sheets_required: totalSheets,
      paper_cost: paperCost,
      plate_cost: plateCost,
      press_impression_cost: pressCost,
      lamination_cost: laminationCost,
      binding_cost: bindingCost,
      total_print_job_cost: totalCost,
    };
  }

  public createPrintingJobOrder(data: {
    work_id: string;
    product_category: string;
    print_method: PrintMethod;
    quantity_copies: number;
    paper_type: string;
    paper_gsm: number;
    finished_size_inches: string;
    open_flat_size_inches: string;
    pages_count: number;
    ups_per_sheet: number;
    paper_rate_per_sheet: number;
    ctp_plates_count: number;
    plate_rate_each?: number;
    impression_rate_per_thousand: number;
    lamination_type: LaminationType;
    lamination_rate_per_sheet?: number;
    special_finishes?: string;
    finishing_cost?: number;
    binding_type: BindingType;
    binding_rate_per_copy?: number;
    delivery_packing_mode?: string;
  }): PrintingJobOrder {
    const calc = this.calculatePrintingEstimate(data);

    const newOrder: PrintingJobOrder = {
      id: generateUUID(),
      work_id: data.work_id,
      product_category: data.product_category,
      print_method: data.print_method,
      quantity_copies: data.quantity_copies,
      paper_type: data.paper_type,
      paper_gsm: data.paper_gsm,
      finished_size_inches: data.finished_size_inches,
      open_flat_size_inches: data.open_flat_size_inches,
      pages_count: data.pages_count,
      ups_per_sheet: data.ups_per_sheet,
      total_sheets_required: calc.total_sheets_required,
      paper_cost: calc.paper_cost,
      ctp_plates_count: data.ctp_plates_count,
      plate_cost: calc.plate_cost,
      impression_rate_per_thousand: data.impression_rate_per_thousand,
      press_impression_cost: calc.press_impression_cost,
      lamination_type: data.lamination_type,
      lamination_cost: calc.lamination_cost,
      special_finishes: data.special_finishes,
      finishing_cost: data.finishing_cost || 0,
      binding_type: data.binding_type,
      binding_cost: calc.binding_cost,
      total_print_job_cost: calc.total_print_job_cost,
      delivery_packing_mode: data.delivery_packing_mode || 'kraft_wrapped_bundles',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.printingOrders.unshift(newOrder);
    saveCache('erp_printing_orders', this.printingOrders);
    this.notify();

    safeInsert('printing_job_orders', newOrder);

    return newOrder;
  }

  // =========================================================================
  // 4. CUSTOM MANUFACTURING ENGINE
  // =========================================================================
  public getCustomMfgOrders(): CustomMfgJobOrder[] {
    const works = worksService.getWorks();
    return this.customMfgOrders.map(order => ({
      ...order,
      work: works.find(w => w.id === order.work_id),
    }));
  }

  public calculateCustomMfgEstimate(data: {
    total_machine_hours: number;
    machine_hourly_rate: number;
    raw_material_cost: number;
    hardware_fittings_cost: number;
    finishing_polish_cost: number;
    assembly_labour_cost: number;
  }): {
    machining_cost: number;
    total_manufacturing_value: number;
  } {
    const machiningCost = Math.round(data.total_machine_hours * data.machine_hourly_rate);
    const totalVal = Math.round(
      machiningCost + 
      data.raw_material_cost + 
      data.hardware_fittings_cost + 
      data.finishing_polish_cost + 
      data.assembly_labour_cost
    );

    return {
      machining_cost: machiningCost,
      total_manufacturing_value: totalVal,
    };
  }

  public createCustomMfgOrder(data: {
    work_id: string;
    product_type: string;
    primary_material: string;
    finish_surface: string;
    hardware_specification?: string;
    total_machine_hours: number;
    machine_hourly_rate: number;
    raw_material_cost: number;
    hardware_fittings_cost: number;
    finishing_polish_cost: number;
    assembly_labour_cost: number;
    qc_inspection_passed?: boolean;
    qc_notes?: string;
  }): CustomMfgJobOrder {
    const calc = this.calculateCustomMfgEstimate(data);

    const newOrder: CustomMfgJobOrder = {
      id: generateUUID(),
      work_id: data.work_id,
      product_type: data.product_type,
      primary_material: data.primary_material,
      finish_surface: data.finish_surface,
      hardware_specification: data.hardware_specification,
      total_machine_hours: data.total_machine_hours,
      machine_hourly_rate: data.machine_hourly_rate,
      machining_cost: calc.machining_cost,
      raw_material_cost: data.raw_material_cost,
      hardware_fittings_cost: data.hardware_fittings_cost,
      finishing_polish_cost: data.finishing_polish_cost,
      assembly_labour_cost: data.assembly_labour_cost,
      total_manufacturing_value: calc.total_manufacturing_value,
      qc_inspection_passed: data.qc_inspection_passed ?? false,
      qc_notes: data.qc_notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.customMfgOrders.unshift(newOrder);
    saveCache('erp_custom_mfg_orders', this.customMfgOrders);
    this.notify();

    safeInsert('custom_mfg_job_orders', newOrder);

    return newOrder;
  }
}

export const industryService = new IndustryStore();
