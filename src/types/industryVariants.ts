import { Work } from './works';
import { Worker } from './workforce';

export type MetalType = 'gold_24k' | 'gold_22k' | 'gold_18k' | 'silver_925' | 'platinum_950';
export type MakingChargeType = 'per_gram' | 'flat' | 'percentage';

export interface JewelleryJobOrder {
  id: string;
  work_id: string;
  work?: Work;
  metal_type: MetalType;
  daily_metal_rate_per_gram: number;
  item_category: string; // 'Necklace', 'Bangle', 'Ring', 'Earrings'
  purity_hallmark: string;
  gross_weight_grams: number;
  stone_weight_carats: number;
  stone_cost: number;
  stone_description?: string;
  net_metal_weight_grams: number;
  wastage_percentage: number;
  making_charge_type: MakingChargeType;
  making_charge_rate: number;
  total_metal_cost: number;
  total_making_charges: number;
  gross_job_value: number;
  old_gold_exchange_grams: number;
  old_gold_purity_percent: number;
  old_gold_melt_value: number;
  net_customer_payable: number;
  design_reference_sketch?: string;
  karigar_worker_id?: string;
  karigar?: Worker;
  created_at: string;
  updated_at: string;
}

export type GarmentType = 'suit_2pc' | 'suit_3pc' | 'shirt' | 'trousers' | 'blouse' | 'sherwani' | 'lehenga' | 'uniform';
export type FabricSource = 'customer' | 'in_house';

export interface TailoringJobOrder {
  id: string;
  work_id: string;
  work?: Work;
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
  embroidery_handwork_charge: number;
  trim_accessories_charge: number;
  total_tailoring_value: number;
  first_trial_date?: string;
  final_delivery_date: string;
  master_tailor_worker_id?: string;
  master_tailor?: Worker;
  special_fit_notes?: string;
  created_at: string;
  updated_at: string;
}

export type PrintMethod = 'offset' | 'digital' | 'screen' | 'flexo';
export type LaminationType = 'none' | 'matte' | 'gloss' | 'thermal_matte' | 'velvet';
export type BindingType = 'none' | 'saddle_stitch' | 'perfect_bound' | 'wiro' | 'hard_case';

export interface PrintingJobOrder {
  id: string;
  work_id: string;
  work?: Work;
  product_category: string; // 'brochure', 'booklet', 'packaging_box', 'business_card', 'flyer'
  print_method: PrintMethod;
  quantity_copies: number;
  paper_type: string; // 'art_paper', 'chromocell', 'maplitho', 'kraft', 'cardstock'
  paper_gsm: number;
  finished_size_inches: string;
  open_flat_size_inches: string;
  pages_count: number;
  ups_per_sheet: number;
  total_sheets_required: number;
  paper_cost: number;
  ctp_plates_count: number;
  plate_cost: number;
  impression_rate_per_thousand: number;
  press_impression_cost: number;
  lamination_type: LaminationType;
  lamination_cost: number;
  special_finishes?: string;
  finishing_cost: number;
  binding_type: BindingType;
  binding_cost: number;
  total_print_job_cost: number;
  delivery_packing_mode: string;
  created_at: string;
  updated_at: string;
}

export interface CustomMfgJobOrder {
  id: string;
  work_id: string;
  work?: Work;
  product_type: string; // 'modular_kitchen', 'teak_double_door', 'vanity_cabinet', 'wardrobe'
  primary_material: string;
  finish_surface: string;
  hardware_specification?: string;
  total_machine_hours: number;
  machine_hourly_rate: number;
  machining_cost: number;
  raw_material_cost: number;
  hardware_fittings_cost: number;
  finishing_polish_cost: number;
  assembly_labour_cost: number;
  total_manufacturing_value: number;
  qc_inspection_passed: boolean;
  qc_notes?: string;
  created_at: string;
  updated_at: string;
}
