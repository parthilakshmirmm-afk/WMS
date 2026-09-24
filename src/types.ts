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
  apiPushStatus?: 'pushed' | 'failed' | 'skipped' | 'pending';
  apiPushTime?: string;
  apiPushError?: string;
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
  apiIntegration?: ApiIntegrationSettings;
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
  { id: 'manage_api_integration', name: 'Manage API Integration', description: 'Can configure external API push endpoints, credentials, and field mappings' },
];

// ==========================================
// API INTEGRATION TYPES & CONFIGURATION
// ==========================================

export type ApiCredentialType = 
  | 'none' 
  | 'api_key' 
  | 'bearer_token' 
  | 'basic_auth' 
  | 'token_basic_auth' 
  | 'token_post_body';

export interface ApiFieldMapping {
  id: string;
  sourceField: string;        // Database transaction field name
  targetField: string;        // External API parameter name (rename option)
  enabled: boolean;           // Included in API payload
  ordinal: number;            // Sequencing order
  dataType: 'string' | 'number' | 'boolean' | 'date_iso' | 'auto';
  defaultValue?: string;
  description?: string;
}

export interface ApiCustomHeader {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface ApiStaticField {
  id: string;
  key: string;
  value: string;
  dataType: 'string' | 'number' | 'boolean';
  enabled: boolean;
}

export interface ApiIntegrationSettings {
  enabled: boolean;
  autoPushOnCompletion: boolean;
  
  // Endpoint details
  pushEndpointUrl: string;
  httpMethod: 'POST' | 'PUT' | 'PATCH';
  payloadFormat: 'flat_json' | 'nested_data' | 'array_wrapped';
  dataWrapperKey?: string; // e.g. "transaction" or "data" (if nested_data)
  timeoutSeconds: number;
  retryAttempts: number;
  
  // Credentials & Authentication
  credentialType: ApiCredentialType;
  
  // 1. Static API Key / Custom Auth Header
  apiKeyHeaderName?: string; // e.g. 'X-API-Key' or 'Authorization'
  apiKeyValue?: string;      // e.g. 'secret-api-key'
  apiKeyLocation?: 'header' | 'query';
  
  // 2. Static Bearer Token
  bearerToken?: string;
  
  // 3. Direct Basic Auth (for push endpoint)
  basicAuthUsername?: string;
  basicAuthPassword?: string;
  
  // 4. Token Generation via Basic Auth (e.g. OAuth /token endpoint)
  tokenBasicAuthUrl?: string;
  tokenBasicUsername?: string;
  tokenBasicPassword?: string;
  tokenBasicMethod?: 'POST' | 'GET';
  tokenBasicBodyParams?: string; // URL-encoded string or key=value
  tokenBasicExtractPath?: string; // e.g. 'access_token' or 'data.token'
  tokenBasicHeaderName?: string; // e.g. 'Authorization'
  tokenBasicHeaderPrefix?: string; // e.g. 'Bearer'
  
  // 5. Token Generation via POST Body (e.g. Email/Username + Password)
  tokenPostBodyUrl?: string;
  tokenPostBodyContentType?: 'json' | 'form';
  tokenPostUsernameField?: string; // e.g. 'email' or 'username'
  tokenPostPasswordField?: string; // e.g. 'password'
  tokenPostUsernameValue?: string;
  tokenPostPasswordValue?: string;
  tokenPostAdditionalBodyJson?: string; // e.g. '{"scope": "weighbridge"}'
  tokenPostExtractPath?: string; // e.g. 'token' or 'data.token' or 'jwt'
  tokenPostHeaderName?: string; // e.g. 'Authorization'
  tokenPostHeaderPrefix?: string; // e.g. 'Bearer'
  
  // Field Mappings (Selected fields, Ordinal sequence, Rename options)
  fieldMappings: ApiFieldMapping[];
  
  // Custom Headers & Static payload fields
  customHeaders: ApiCustomHeader[];
  staticFields: ApiStaticField[];
}

export interface ApiIntegrationLog {
  id: string;
  timestamp: string;
  transactionId?: string;
  transactionNo?: string;
  vehicleNumber?: string;
  endpointUrl: string;
  httpMethod: string;
  statusCode: number;
  status: 'success' | 'failed' | 'simulated';
  durationMs: number;
  credentialType: string;
  requestHeaders?: Record<string, string>;
  payloadSent: any;
  responseBody: string;
  errorMessage?: string;
  attempt?: number;
}

export const DEFAULT_API_FIELD_MAPPINGS: ApiFieldMapping[] = [
  { id: 'f_tx_no', sourceField: 'transactionNo', targetField: 'transaction_no', enabled: true, ordinal: 1, dataType: 'string', description: 'Unique Transaction Docket Number' },
  { id: 'f_veh_no', sourceField: 'vehicleNumber', targetField: 'vehicle_number', enabled: true, ordinal: 2, dataType: 'string', description: 'Vehicle Registration Plate' },
  { id: 'f_rfid', sourceField: 'rfidTag', targetField: 'rfid_tag', enabled: true, ordinal: 3, dataType: 'string', description: 'RFID Transponder ID' },
  { id: 'f_proc_name', sourceField: 'weighingProcess', targetField: 'weighing_process', enabled: true, ordinal: 4, dataType: 'string', description: 'Workflow (Inbound, Outbound, Purchase, Sale...)' },
  { id: 'f_proc_type', sourceField: 'processType', targetField: 'process_type', enabled: true, ordinal: 5, dataType: 'string', description: 'Single or Standard (Two-stage)' },
  { id: 'f_customer', sourceField: 'customerName', targetField: 'customer_name', enabled: true, ordinal: 6, dataType: 'string', description: 'Company (Customer or Supplier)' },
  { id: 'f_material', sourceField: 'materialName', targetField: 'material_name', enabled: true, ordinal: 7, dataType: 'string', description: 'Cargo / Commodity classification' },
  { id: 'f_transporter', sourceField: 'transporterName', targetField: 'transporter_name', enabled: true, ordinal: 8, dataType: 'string', description: 'Hauler / Logistics Transporter' },
  { id: 'f_driver', sourceField: 'driverName', targetField: 'driver_name', enabled: true, ordinal: 9, dataType: 'string', description: 'Authorized Driver Name' },
  { id: 'f_source', sourceField: 'source', targetField: 'source_location', enabled: true, ordinal: 10, dataType: 'string', description: 'Cargo Origin / Extraction Pit' },
  { id: 'f_dest', sourceField: 'destination', targetField: 'destination_location', enabled: true, ordinal: 11, dataType: 'string', description: 'Cargo Delivery Destination' },
  { id: 'f_contract', sourceField: 'contractCode', targetField: 'contract_code', enabled: true, ordinal: 12, dataType: 'string', description: 'Commercial Contract Code' },
  { id: 'f_w_first', sourceField: 'firstWeight', targetField: 'first_weight', enabled: true, ordinal: 13, dataType: 'number', description: 'First Scale Reading (Gross/Tare in kg)' },
  { id: 'f_w_sec', sourceField: 'secondWeight', targetField: 'second_weight', enabled: true, ordinal: 14, dataType: 'number', description: 'Second Scale Reading (Tare/Gross in kg)' },
  { id: 'f_w_net', sourceField: 'netWeight', targetField: 'net_weight', enabled: true, ordinal: 15, dataType: 'number', description: 'Certified Net Weight (in kg)' },
  { id: 'f_time_first', sourceField: 'firstWeightTime', targetField: 'first_weight_timestamp', enabled: true, ordinal: 16, dataType: 'date_iso', description: 'First Weighment Timestamp' },
  { id: 'f_time_sec', sourceField: 'secondWeightTime', targetField: 'second_weight_timestamp', enabled: true, ordinal: 17, dataType: 'date_iso', description: 'Second Weighment Timestamp' },
  { id: 'f_operator', sourceField: 'operatorName', targetField: 'operator_name', enabled: true, ordinal: 18, dataType: 'string', description: 'Weighbridge Operator' },
  { id: 'f_status', sourceField: 'status', targetField: 'status', enabled: true, ordinal: 19, dataType: 'string', description: 'Transaction Status (Completed/Pending)' },
  { id: 'f_remarks', sourceField: 'remarks', targetField: 'remarks', enabled: true, ordinal: 20, dataType: 'string', description: 'Operational Notes' },
  { id: 'f_udf1', sourceField: 'udf1', targetField: 'udf1', enabled: false, ordinal: 21, dataType: 'string', description: 'User Defined Field 1' },
  { id: 'f_udf2', sourceField: 'udf2', targetField: 'udf2', enabled: false, ordinal: 22, dataType: 'string', description: 'User Defined Field 2' },
  { id: 'f_udf3', sourceField: 'udf3', targetField: 'udf3', enabled: false, ordinal: 23, dataType: 'string', description: 'User Defined Field 3' },
  { id: 'f_udf4', sourceField: 'udf4', targetField: 'udf4', enabled: false, ordinal: 24, dataType: 'string', description: 'User Defined Field 4' },
  { id: 'f_udf5', sourceField: 'udf5', targetField: 'udf5', enabled: false, ordinal: 25, dataType: 'string', description: 'User Defined Field 5' },
  { id: 'f_udf6', sourceField: 'udf6', targetField: 'udf6', enabled: false, ordinal: 26, dataType: 'string', description: 'User Defined Field 6' },
  { id: 'f_udf7', sourceField: 'udf7', targetField: 'udf7', enabled: false, ordinal: 27, dataType: 'string', description: 'User Defined Field 7' }
];

export const DEFAULT_API_INTEGRATION_SETTINGS: ApiIntegrationSettings = {
  enabled: false,
  autoPushOnCompletion: true,
  pushEndpointUrl: 'https://api.erp-hub.example.com/v1/weighment/transactions',
  httpMethod: 'POST',
  payloadFormat: 'flat_json',
  dataWrapperKey: 'transaction',
  timeoutSeconds: 10,
  retryAttempts: 2,
  credentialType: 'token_post_body',
  apiKeyHeaderName: 'X-API-Key',
  apiKeyValue: '',
  apiKeyLocation: 'header',
  bearerToken: '',
  basicAuthUsername: '',
  basicAuthPassword: '',
  tokenBasicAuthUrl: 'https://api.erp-hub.example.com/oauth/token',
  tokenBasicUsername: 'weighbridge_client',
  tokenBasicPassword: '',
  tokenBasicMethod: 'POST',
  tokenBasicBodyParams: 'grant_type=client_credentials',
  tokenBasicExtractPath: 'access_token',
  tokenBasicHeaderName: 'Authorization',
  tokenBasicHeaderPrefix: 'Bearer',
  tokenPostBodyUrl: 'https://api.erp-hub.example.com/api/v1/auth/login',
  tokenPostBodyContentType: 'json',
  tokenPostUsernameField: 'email',
  tokenPostPasswordField: 'password',
  tokenPostUsernameValue: 'weighbridge@company.com',
  tokenPostPasswordValue: '',
  tokenPostAdditionalBodyJson: '{\n  "scope": "weighbridge_transactions"\n}',
  tokenPostExtractPath: 'token',
  tokenPostHeaderName: 'Authorization',
  tokenPostHeaderPrefix: 'Bearer',
  fieldMappings: DEFAULT_API_FIELD_MAPPINGS,
  customHeaders: [
    { id: 'h_1', key: 'Content-Type', value: 'application/json', enabled: true },
    { id: 'h_2', key: 'X-System-Source', value: 'DG-Weighbridge-Pro', enabled: true }
  ],
  staticFields: [
    { id: 's_1', key: 'station_id', value: 'WB-SCALE-01', dataType: 'string', enabled: true }
  ]
};
