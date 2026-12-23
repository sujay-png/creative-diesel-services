export interface BankDetails {
  name: string;
  bank: string;
  account_no: string;
  ifsc: string;
}

export interface CompanySettings {
  id: number;
  user_id?: string | null;
  company_name: string;
  address_lines: string[];
  phone: string | null;
  email: string | null;
  gstin: string;
  pan: string | null;
  state_code: string;
  magiec_code: string;
  bank_details: BankDetails;
  terms: string[];
  signatory_phone: string | null;
  signature_path: string | null;
  reminder_whatsapp_numbers: string[];
  remind_customer_on_whatsapp: boolean;
  updated_at: string;
}

export type CustomerType = "individual" | "company";

export interface Customer {
  id: string;
  user_id?: string | null;
  name: string;
  customer_type: CustomerType;
  address: string | null;
  engine_serial_no: string;
  engine_model: string | null;
  site_location: string | null;
  contact_person: string | null;
  contact_number: string | null;
  email: string | null;
  gstin: string | null;
  commissioning_date: string | null;
  next_service_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceLog {
  id: string;
  customer_id: string;
  service_date: string;
  service_type: string | null;
  notes: string | null;
  next_service_date: string | null;
  quotation_id: string | null;
  created_at: string;
}

export interface ServiceType {
  id: string;
  name: string;
  is_system: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  material_no: string;
  description: string;
  hsn: string | null;
  gst_rate: number;
  rate: number;
  rate_includes_gst: boolean;
  unit: string | null;
  brand: string | null;
  category: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerSnapshot {
  name: string;
  address: string | null;
  gstin: string | null;
  engine_serial_no: string;
  engine_model: string | null;
  site_location: string | null;
  contact_number: string | null;
  email: string | null;
}

/** Columns the quotations list needs (skips bank details, terms, totals breakdown). */
export type QuotationListItem = Pick<
  Quotation,
  "id" | "qtn_no" | "qtn_date" | "service_type" | "grand_total" | "status" | "customer_snapshot"
>;

export interface Quotation {
  id: string;
  qtn_no: string;
  fy: string;
  seq: number;
  qtn_date: string;
  customer_id: string | null;
  customer_snapshot: CustomerSnapshot;
  service_type: string;
  site_id: string | null;
  service_date_from: string | null;
  service_date_to: string | null;
  place_of_supply: string | null;
  reverse_charge: boolean;
  tax_mode: "intra" | "inter";
  bank_details: BankDetails;
  terms: string[];
  signatory_phone: string | null;
  total_qty: number | null;
  total_value: number | null;
  taxable_total: number | null;
  cgst_total: number | null;
  sgst_total: number | null;
  igst_total: number | null;
  total_tax: number | null;
  round_off: number | null;
  grand_total: number | null;
  amount_in_words: string | null;
  status: "draft" | "sent";
  pdf_path: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuotationItem {
  id: string;
  quotation_id: string;
  sr_no: number;
  product_id: string | null;
  material_no: string | null;
  description: string;
  hsn: string | null;
  qty: number;
  gst_rate: number;
  rate: number;
  rate_includes_gst: boolean;
  total_value: number;
  taxable_value: number;
  cgst_rate: number | null;
  cgst_amount: number | null;
  sgst_rate: number | null;
  sgst_amount: number | null;
  igst_rate: number | null;
  igst_amount: number | null;
}

export interface QuotationSend {
  id: string;
  quotation_id: string;
  channel: "whatsapp" | "email";
  recipient: string | null;
  status: string | null;
  provider_id: string | null;
  error: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  customer_id: string | null;
  kind: string;
  due_date: string;
  title: string;
  body: string | null;
  read_at: string | null;
  whatsapp_status: string | null;
  created_at: string;
}

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };
