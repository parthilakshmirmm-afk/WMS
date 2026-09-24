export type UserRole = 'Admin' | 'Supervisor' | 'Operator' | 'Viewer';

export interface Privilege {
  id: string; // e.g., 'view_dashboard'
  name: string;
  description: string;
}

export interface Role {
  id: string;
  name: UserRole;
  description: string;
  privileges: string[]; // List of privilege IDs
}

export interface User {
  id: string;
  username: string;
  roleId: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface Vehicle {
  id: string;
  vehicleNumber: string;
  rfidTag: string;
  vehicleType: string;
  tareWeight: number;
  defaultCustomerId?: string;
  defaultMaterialId?: string;
  defaultTransporterId?: string;
  defaultDriverId?: string;
  defaultSource?: string;
  defaultDestination?: string;
  status: 'Active' | 'Inactive';
}

export type CompanyType = 'Customer' | 'Supplier';

export interface Customer {
  id: string;
  customerCode: string;
  customerName: string;
  companyType?: CompanyType;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive';
}

export type Company = Customer;

export interface Material {
  id: string;
  materialCode: string;
  materialName: string;
  unit: string;
  description: string;
  status: 'Active' | 'Inactive';
}

export interface Transporter {
  id: string;
  transporterCode: string;
  transporterName: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive';
}

export interface Driver {
  id: string;
  driverName: string;
  mobileNumber: string;
  licenseNumber: string;
  transporterName: string;
  status: 'Active' | 'Inactive';
}

export interface Source {
  id: string;
  sourceCode: string;
  sourceName: string;
  location?: string;
  contactPerson?: string;
  phone?: string;
  status: 'Active' | 'Inactive';
}

export interface Destination {
  id: string;
  destinationCode: string;
  destinationName: string;
  location?: string;
  contactPerson?: string;
  phone?: string;
  status: 'Active' | 'Inactive';
}

export type ContractType = 'Sales' | 'Purchase';
export type ContractStatus = 'Active' | 'Completed' | 'Suspended' | 'Expired';

export interface ContractMaterial {
  materialId: string;
  materialCode: string;
  materialName: string;
  unit: string;
  orderQty: number; // Order quantity in material unit (e.g. MT, kg, Bags)
  consumedQty: number; // Consumed so far through weighment transactions
  remainQty: number; // Remaining quantity (orderQty - consumedQty)
  unitPrice?: number; // Optional contract unit price/rate
}

export interface Contract {
  id: string;
  contractCode: string; // Unique contract code (e.g. "CNT-2026-001")
  contractTitle: string; // Title / Description of the contract
  contractType: ContractType; // 'Sales' (Dispatch to Customer) or 'Purchase' (Receipt from Supplier)
  companyId?: string; // Links to Customer / Supplier master
  companyName: string; // Customer / Supplier name
  companyType: CompanyType; // 'Customer' | 'Supplier'
  startDate: string; // Validity start date (YYYY-MM-DD)
  endDate: string; // Validity end date (YYYY-MM-DD)
  status: ContractStatus; // 'Active' | 'Completed' | 'Suspended' | 'Expired'
  materials: ContractMaterial[]; // Multiple materials with order, consumed, and remain quantities
  totalOrderQty: number;
  totalConsumedQty: number;
  totalRemainQty: number;
  remarks?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type WeighingProcessName = 
  | 'Single' 
  | 'Inbound' 
  | 'Outbound' 
  | 'Purchase' 
  | 'Sale' 
  | 'Cash' 
  | 'Credit' 
  | 'Public' 
  | 'Tare Update';

export type WeighingType = 'Single' | 'Standard';

export interface WeighingProcessConfig {
  id: WeighingProcessName;
  name: string;
  enabled: boolean;
  weighingType: WeighingType;
  description: string;
}

export const DEFAULT_WEIGHING_PROCESSES: WeighingProcessConfig[] = [
  { id: 'Single', name: 'Single', enabled: true, weighingType: 'Single', description: 'Single weighment against Vehicle Master tare weight. Immediate completion.' },
  { id: 'Inbound', name: 'Inbound', enabled: true, weighingType: 'Standard', description: 'Inbound goods and raw materials. Two weighments required (Gross & Tare).' },
  { id: 'Outbound', name: 'Outbound', enabled: true, weighingType: 'Standard', description: 'Outbound shipments and dispatch. Two weighments required (Tare & Gross).' },
  { id: 'Purchase', name: 'Purchase', enabled: true, weighingType: 'Standard', description: 'Procurement weighing. First weighment to pending queue, second on return.' },
  { id: 'Sale', name: 'Sale', enabled: true, weighingType: 'Standard', description: 'Customer sales weighing. First weighment to pending queue, second on return.' },
  { id: 'Cash', name: 'Cash', enabled: true, weighingType: 'Single', description: 'Immediate cash sale/receipt weighing. Single weighment.' },
  { id: 'Credit', name: 'Credit', enabled: true, weighingType: 'Standard', description: 'Credit client weighment. First & second weighment with net calculation.' },
  { id: 'Public', name: 'Public', enabled: true, weighingType: 'Single', description: 'Public weighbridge service for third-party commercial vehicles.' },
  { id: 'Tare Update', name: 'Tare Update', enabled: true, weighingType: 'Single', description: 'Tare weight calibration. Updates Vehicle Master directly without transaction docket.' }
];

export interface WeighmentTransaction {
  id: string;
  transactionNo: string;
  vehicleNumber: string;
  rfidTag?: string;
  customerName: string;
  materialName: string;
  transporterName: string;
  driverName: string;
  processType: 'Single' | 'Standard';
  weighingProcess?: WeighingProcessName;
  firstWeight: number;
  secondWeight?: number;
  netWeight: number;
  firstWeightTime: string;
  secondWeightTime?: string;
  status: 'Pending' | 'Completed';
  operatorName: string;
  remarks?: string;
  entryImagePath?: string;
  exitImagePath?: string;
  isCancelled?: boolean;
  cancelReason?: string;
  source?: string;
  supplierName?: string;
  destination?: string;
  contractId?: string;
  contractCode?: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  udf6?: string;
  udf7?: string;
}

export interface WeighingControllerSettings {
  ipAddress: string;
  portNumber: number;
  connectionType: 'TCP/IP' | 'Serial' | 'USB';
  timeout: number;
  status: 'Connected' | 'Disconnected' | 'Connecting';
  comPort?: string;
  baudRate?: number;
  dataBits?: number;
  parity?: 'None' | 'Even' | 'Odd';
  stopBits?: number;
  parsingMode?: 'Auto' | 'Positional';
  packetLength?: number;
  weightStart?: number;
  weightLength?: number;
  statusPosition?: number;
  stableChar?: string;
  unstableChar?: string;
}

export interface UserDefinedFieldConfig {
  id: string; // udf1, udf2, ... udf7
  enabled: boolean;
  label: string;
  type: 'textbox' | 'dropdown';
  dataType: 'text' | 'number';
  mandatory: boolean;
  options: string[];
}

export type MasterFieldId = 'transporter' | 'driver' | 'destination' | 'source' | 'contract';

export interface MasterFieldControl {
  id: MasterFieldId;
  name: string;
  enabled: boolean;
  label: string;
  mandatory: boolean;
  description: string;
}

export const DEFAULT_MASTER_FIELDS_CONFIG: MasterFieldControl[] = [
  {
    id: 'transporter',
    name: 'Transporter Master',
    enabled: true,
    label: 'Transporter Agency',
    mandatory: false,
    description: 'Fleet carriers, logistics vendors, and haulage contractors. Show in terminal for cargo transport assignment.'
  },
  {
    id: 'driver',
    name: 'Driver Master',
    enabled: true,
    label: 'Active Driver',
    mandatory: false,
    description: 'Registered drivers, commercial license verification, and contact linking.'
  },
  {
    id: 'destination',
    name: 'Destination Master',
    enabled: true,
    label: 'Destination',
    mandatory: false,
    description: 'Delivery destination plants, unloading docks, customer silos, or export railheads.'
  },
  {
    id: 'source',
    name: 'Source / Origin Master',
    enabled: true,
    label: 'Source / Origin',
    mandatory: false,
    description: 'Loading locations, extraction mines, dispatch depots, or supply quarries.'
  },
  {
    id: 'contract',
    name: 'Contract Master',
    enabled: true,
    label: 'Contract Master (Quota Tracking)',
    mandatory: false,
    description: 'Commercial sales/purchase contracts, real-time quota remaining meters, and cargo line filtering.'
  }
];

export interface CameraConfig {
  enabled: boolean;
  name: string;
  cameraType: 'Hikvision' | 'Dahua' | 'Custom';
  ipAddress: string;
  port: number;
  protocol: 'http' | 'https';
  username: string;
  password: string;
  snapshotPath: string;
  fullUrl: string;
  authMethod: 'Auto' | 'Basic' | 'Digest' | 'None';
  timeout: number;
}

export interface CCTVSettings {
  enabled: boolean;
  captureOnFirstWeight: boolean;
  captureOnSecondWeight: boolean;
  captureOnSingleWeight: boolean;
  entryCamera: CameraConfig;
  exitCamera: CameraConfig;
}

export type PrintPaperSize = 'A4' | 'A5_landscape' | 'Thermal_3inch';
export type PrintLayoutStyle = 'compact' | 'classic' | 'modern';
export type CctvPrintHeight = 'compact' | 'medium' | 'mini' | 'none' | 'large';

export interface PrintFormatSettings {
  paperSize: PrintPaperSize;
  layoutStyle: PrintLayoutStyle;
  cctvPrintHeight: CctvPrintHeight;
  showCompanyHeader: boolean;
  showCctvImages: boolean;
  showSignatures: boolean;
  showBarcode: boolean;
  showQrCode: boolean;
  showSupplierDestination: boolean;
  showUdfFields: boolean;
  showRemarks: boolean;
  showWeightsBreakdown: boolean;
  fontSizeScale: 'compact' | 'standard';
  copiesCount: number;
  headerSubtitle?: string;
  termsAndConditions?: string;
  signatureTitles?: [string, string, string];
  showLogo?: boolean;
  logoUrl?: string;
  logoPosition?: 'left' | 'center' | 'right';
  logoHeight?: number;
  showLogoOnThermal?: boolean;
}

export interface SystemSettings {
  companyName: string;
  weighbridgeName: string;
  ticketTitle?: string;
  ticketFooter?: string;
  showRfid?: boolean;
  showDriver?: boolean;
  showTransporter?: boolean;
  showDestination?: boolean;
  showSource?: boolean;
  showContract?: boolean;
  masterFieldsConfig?: MasterFieldControl[];
  showCctv?: boolean;
  accentColor?: 'orange' | 'emerald' | 'slate' | 'blue';
  udfConfigs?: UserDefinedFieldConfig[];
  printFormat?: PrintFormatSettings;
  weighingProcesses?: WeighingProcessConfig[];
  showLogo?: boolean;
  logoUrl?: string;
  logoPosition?: 'left' | 'center' | 'right';
  logoHeight?: number;
  showLogoOnThermal?: boolean;
  emailSettings?: EmailSettings;
  whatsappSettings?: WhatsAppSettings;
}

export type EmailDispatchMode = 'automatic' | 'manual';

export interface EmailSettings {
  enabled: boolean;
  dispatchMode: EmailDispatchMode;
  defaultEmail: string;
  sendToCompanyEmail: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPassword?: string;
  senderName?: string;
  senderEmail?: string;
  subjectTemplate?: string;
}

export type WhatsAppDispatchMethod = 'direct_api' | 'desktop_app' | 'browser_web';
export type WhatsAppGatewayProvider = 'direct_server' | 'cloud_api' | 'ultramsg' | 'generic_gateway' | 'custom_webhook';

export interface WhatsAppSettings {
  enabled: boolean;
  dispatchMethod?: WhatsAppDispatchMethod; // 'direct_api' (Background - no browser) | 'desktop_app' (whatsapp://) | 'browser_web' (api.whatsapp.com)
  defaultPhone: string; // Default WhatsApp mobile number
  optionalPhone?: string; // Optional secondary WhatsApp mobile number
  sendToDriverPhone?: boolean; // Send/suggest to Driver mobile from record
  sendToCustomerPhone?: boolean; // Send/suggest to Customer/Supplier mobile
  sendToTransporterPhone?: boolean; // Send/suggest to Transporter mobile
  customMessagePrefix?: string; // Header note or company greeting
  customMessageSuffix?: string; // Footer note or disclaimer

  // Direct API Gateway Configuration (Delivers in background without opening browser/login page)
  gatewayProvider?: WhatsAppGatewayProvider;
  cloudApiPhoneNumberId?: string; // Meta WhatsApp Cloud API Phone Number ID
  cloudApiAccessToken?: string;   // Meta WhatsApp Cloud API Bearer Access Token
  gatewayApiUrl?: string;         // Gateway API URL (e.g., https://api.ultramsg.com or custom webhook)
  gatewayApiKey?: string;         // Gateway Secret API Key / Token
  gatewayInstanceId?: string;     // Gateway Instance ID (for UltraMsg / Green API)
}

export const DEFAULT_WHATSAPP_SETTINGS: WhatsAppSettings = {
  enabled: true,
  dispatchMethod: 'direct_api',
  gatewayProvider: 'direct_server',
  defaultPhone: '9876543210',
  optionalPhone: '',
  sendToDriverPhone: true,
  sendToCustomerPhone: true,
  sendToTransporterPhone: false,
  customMessagePrefix: '',
  customMessageSuffix: 'Thank you for your business. Drive safely!',
  cloudApiPhoneNumberId: '',
  cloudApiAccessToken: '',
  gatewayApiUrl: '',
  gatewayApiKey: '',
  gatewayInstanceId: ''
};

export interface EmailDispatchLog {
  id: string;
  timestamp: string;
  transactionNo?: string;
  recipients: string[];
  subject: string;
  status: 'sent' | 'failed' | 'simulated';
  dispatchType: 'automatic' | 'manual' | 'test';
  errorDetails?: string;
  operatorName?: string;
  vehicleNumber?: string;
  companyName?: string;
  companyEmail?: string;
}

export const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
  enabled: true,
  dispatchMode: 'automatic',
  defaultEmail: 'parthilakshmi.rmm@gmail.com, dispatch@dgminerals.com',
  sendToCompanyEmail: true,
  smtpHost: 'smtp.gmail.com',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: 'dispatch@dgminerals.com',
  smtpPassword: '',
  senderName: 'DG Weighbridge Automated Dispatch',
  senderEmail: 'dispatch@dgminerals.com',
  subjectTemplate: 'Weighment Certificate #{transactionNo} - {vehicleNumber} ({customerName})'
};

export interface AuditLog {
  id: string;
  timestamp: string;
  username: string;
  role: string;
  action: string;
  module: string;
  details: string;
  // Error tracing fields
  level?: 'info' | 'warning' | 'error' | 'critical';
  errorCode?: string;
  errorReason?: string;
  stack?: string;
  endpoint?: string;
  status?: 'success' | 'failed';
  resolution?: string;
}

export const ALL_PRIVILEGES: Privilege[] = [
  { id: 'view_dashboard', name: 'View Dashboard', description: 'Can view the main metrics and system status dashboard' },
  { id: 'manage_vehicles', name: 'Manage Vehicles', description: 'Can add, edit, or delete vehicles in the master data' },
  { id: 'manage_customers', name: 'Manage Customers', description: 'Can add, edit, or delete customers in the master data' },
  { id: 'manage_materials', name: 'Manage Materials', description: 'Can add, edit, or delete materials in the master data' },
  { id: 'manage_transporters', name: 'Manage Transporters', description: 'Can add, edit, or delete transporters' },
  { id: 'manage_drivers', name: 'Manage Drivers', description: 'Can add, edit, or delete drivers' },
  { id: 'manage_sources', name: 'Manage Sources', description: 'Can add, edit, or delete source dispatch origins' },
  { id: 'manage_destinations', name: 'Manage Destinations', description: 'Can add, edit, or delete destination delivery points' },
  { id: 'manage_contracts', name: 'Manage Contracts', description: 'Can add, edit, or delete customer and supplier contract orders' },
  { id: 'create_transaction', name: 'Create Weighment', description: 'Can perform weighing operations and save tickets' },
  { id: 'edit_transaction', name: 'Edit Weighment', description: 'Can edit active or pending weighment transactions' },
  { id: 'delete_transaction', name: 'Delete Weighment', description: 'Can cancel or delete completed/pending weighments' },
  { id: 'view_reports', name: 'View Reports', description: 'Can view transaction and operational reports' },
  { id: 'export_reports', name: 'Export Reports', description: 'Can export report tables to Excel/PDF' },
  { id: 'change_settings', name: 'Change Settings', description: 'Can modify weighing controller settings or company details' },
  { id: 'manage_users', name: 'Manage Users', description: 'Can view, create, edit, or disable user accounts and assign roles' },
];
