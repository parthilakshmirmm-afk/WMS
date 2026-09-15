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

export interface Customer {
  id: string;
  customerCode: string;
  customerName: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive';
}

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
}

export interface SystemSettings {
  companyName: string;
  weighbridgeName: string;
  ticketTitle?: string;
  ticketFooter?: string;
  showRfid?: boolean;
  showDriver?: boolean;
  showTransporter?: boolean;
  showCctv?: boolean;
  accentColor?: 'orange' | 'emerald' | 'slate' | 'blue';
  udfConfigs?: UserDefinedFieldConfig[];
  printFormat?: PrintFormatSettings;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  username: string;
  role: string;
  action: string;
  module: string;
  details: string;
}

export const ALL_PRIVILEGES: Privilege[] = [
  { id: 'view_dashboard', name: 'View Dashboard', description: 'Can view the main metrics and system status dashboard' },
  { id: 'manage_vehicles', name: 'Manage Vehicles', description: 'Can add, edit, or delete vehicles in the master data' },
  { id: 'manage_customers', name: 'Manage Customers', description: 'Can add, edit, or delete customers in the master data' },
  { id: 'manage_materials', name: 'Manage Materials', description: 'Can add, edit, or delete materials in the master data' },
  { id: 'manage_transporters', name: 'Manage Transporters', description: 'Can add, edit, or delete transporters' },
  { id: 'manage_drivers', name: 'Manage Drivers', description: 'Can add, edit, or delete drivers' },
  { id: 'create_transaction', name: 'Create Weighment', description: 'Can perform weighing operations and save tickets' },
  { id: 'edit_transaction', name: 'Edit Weighment', description: 'Can edit active or pending weighment transactions' },
  { id: 'delete_transaction', name: 'Delete Weighment', description: 'Can cancel or delete completed/pending weighments' },
  { id: 'view_reports', name: 'View Reports', description: 'Can view transaction and operational reports' },
  { id: 'export_reports', name: 'Export Reports', description: 'Can export report tables to Excel/PDF' },
  { id: 'change_settings', name: 'Change Settings', description: 'Can modify weighing controller settings or company details' },
  { id: 'manage_users', name: 'Manage Users', description: 'Can view, create, edit, or disable user accounts and assign roles' },
];
