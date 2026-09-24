import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { 
  User, Role, Vehicle, Customer, Material, Transporter, Driver, Source, Destination,
  WeighmentTransaction, WeighingControllerSettings, SystemSettings, AuditLog,
  CameraConfig, CCTVSettings, DEFAULT_WEIGHING_PROCESSES, EmailDispatchLog, DEFAULT_EMAIL_SETTINGS,
  WhatsAppSettings, DEFAULT_WHATSAPP_SETTINGS, Contract, ContractMaterial, ContractStatus, ContractType,
  MasterFieldControl, DEFAULT_MASTER_FIELDS_CONFIG,
  ApiIntegrationSettings, DEFAULT_API_INTEGRATION_SETTINGS, ApiIntegrationLog, DEFAULT_API_FIELD_MAPPINGS
} from '../src/types';

const DATA_DIR = path.join(process.cwd(), 'data');

// Password hashing helper
const PASSWORD_SALT = 'weighbridge_salt_2026';
export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + PASSWORD_SALT).digest('hex');
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface DBState {
  users: Array<User & { passwordHash: string }>;
  roles: Role[];
  vehicles: Vehicle[];
  customers: Customer[];
  materials: Material[];
  transporters: Transporter[];
  drivers: Driver[];
  sources: Source[];
  destinations: Destination[];
  contracts: Contract[];
  weighment_transactions: WeighmentTransaction[];
  weighing_controller_settings: WeighingControllerSettings;
  cctv_settings: CCTVSettings;
  system_settings: SystemSettings;
  audit_logs: AuditLog[];
  email_logs: EmailDispatchLog[];
  api_integration_logs?: ApiIntegrationLog[];
}

const DEFAULT_STATE: DBState = {
  roles: [
    {
      id: 'r_admin',
      name: 'Admin',
      description: 'System administrator with full system controls and privilege assignments',
      privileges: [
        'view_dashboard', 'manage_vehicles', 'manage_customers', 'manage_materials',
        'manage_transporters', 'manage_drivers', 'manage_sources', 'manage_destinations',
        'manage_contracts',
        'create_transaction', 'edit_transaction', 'delete_transaction', 'view_reports',
        'export_reports', 'change_settings', 'manage_users', 'manage_api_integration'
      ]
    },
    {
      id: 'r_supervisor',
      name: 'Supervisor',
      description: 'Supervises operations, manages master data, views reports, and can edit transactions',
      privileges: [
        'view_dashboard', 'manage_vehicles', 'manage_customers', 'manage_materials',
        'manage_transporters', 'manage_drivers', 'manage_sources', 'manage_destinations',
        'manage_contracts',
        'create_transaction', 'edit_transaction', 'view_reports', 'export_reports'
      ]
    },
    {
      id: 'r_operator',
      name: 'Operator',
      description: 'Main operator handling active weighing operations, print tickets, and viewing dashboard',
      privileges: [
        'view_dashboard', 'create_transaction', 'edit_transaction', 'view_reports'
      ]
    },
    {
      id: 'r_viewer',
      name: 'Viewer',
      description: 'Read-only access to dashboard and reports for audits',
      privileges: [
        'view_dashboard', 'view_reports'
      ]
    }
  ],
  users: [
    { id: 'u_admin', username: 'admin', roleId: 'r_admin', status: 'Active', createdAt: new Date().toISOString(), passwordHash: hashPassword('admin123') },
    { id: 'u_supervisor', username: 'supervisor', roleId: 'r_supervisor', status: 'Active', createdAt: new Date().toISOString(), passwordHash: hashPassword('super123') },
    { id: 'u_operator', username: 'operator', roleId: 'r_operator', status: 'Active', createdAt: new Date().toISOString(), passwordHash: hashPassword('op123') },
    { id: 'u_viewer', username: 'viewer', roleId: 'r_viewer', status: 'Active', createdAt: new Date().toISOString(), passwordHash: hashPassword('view123') }
  ],
  vehicles: [
    { id: 'v1', vehicleNumber: 'MH-12-PQ-9876', rfidTag: 'RFID001', vehicleType: '10-Wheeler Truck', tareWeight: 8500, defaultCustomerId: 'c1', defaultMaterialId: 'm1', defaultTransporterId: 't1', defaultDriverId: 'd1', defaultSource: 'Quarry Pit #4', defaultDestination: 'Pune Plant Bay 2', status: 'Active' },
    { id: 'v2', vehicleNumber: 'MH-14-XY-5544', rfidTag: 'RFID002', vehicleType: '12-Wheeler Tipper', tareWeight: 11200, defaultCustomerId: 'c2', defaultMaterialId: 'm2', defaultTransporterId: 't2', defaultDriverId: 'd2', defaultSource: 'Mine Shaft North', defaultDestination: 'Blast Furnace #1', status: 'Active' },
    { id: 'v3', vehicleNumber: 'KA-03-MN-1212', rfidTag: 'RFID003', vehicleType: '6-Wheeler Dumper', tareWeight: 6200, defaultCustomerId: 'c1', defaultMaterialId: 'm3', defaultTransporterId: 't1', defaultDriverId: 'd3', defaultSource: 'Silo Yard A', defaultDestination: 'Harbor Terminal 3', status: 'Active' },
    { id: 'v4', vehicleNumber: 'DL-01-AB-1234', rfidTag: 'RFID004', vehicleType: '18-Wheeler Trailer', tareWeight: 14500, defaultSource: 'Central Depot', defaultDestination: 'Warehouse East', status: 'Active' }
  ],
  customers: [
    { id: 'c1', customerCode: 'CUST-001', customerName: 'UltraTech Cement Ltd', companyType: 'Customer', address: 'Plot 45, Industrial Zone, Pune', contactPerson: 'Ramesh Kumar', phone: '9876543210', email: 'ramesh@ultratech.com', status: 'Active' },
    { id: 'c2', customerCode: 'CUST-002', customerName: 'Tata Steel Works', companyType: 'Customer', address: 'Gate No. 3, Sector 12, Jamshedpur', contactPerson: 'Sanjay Dutt', phone: '8765432109', email: 'sanjay.d@tatasteel.com', status: 'Active' },
    { id: 'c3', customerCode: 'CUST-003', customerName: 'JSW Steel Energy', companyType: 'Supplier', address: 'Vasco, South Goa', contactPerson: 'Amitabh Sen', phone: '7654321098', email: 'amitabh@jsw.in', status: 'Active' }
  ],
  materials: [
    { id: 'm1', materialCode: 'MAT-COAL', materialName: 'Coking Coal', unit: 'MT', description: 'Premium grade metallurgical coal', status: 'Active' },
    { id: 'm2', materialCode: 'MAT-IRON', materialName: 'Iron Ore Fine', unit: 'MT', description: 'High grade hematite ore', status: 'Active' },
    { id: 'm3', materialCode: 'MAT-CEM', materialName: 'Portland Cement (OPC 53)', unit: 'Bags', description: 'High grade construction cement', status: 'Active' },
    { id: 'm4', materialCode: 'MAT-SAND', materialName: 'River Sand', unit: 'MT', description: 'Coarse sand for concrete mixing', status: 'Active' }
  ],
  transporters: [
    { id: 't1', transporterCode: 'TRANS-LOG', transporterName: 'LogiExpress Carriers', phone: '9900112233', email: 'dispatch@logiexpress.com', status: 'Active' },
    { id: 't2', transporterCode: 'TRANS-NAT', transporterName: 'National Goods Transport', phone: '9900445566', email: 'bookings@nationalgoods.com', status: 'Active' }
  ],
  drivers: [
    { id: 'd1', driverName: 'Harpreet Singh', mobileNumber: '9112233445', licenseNumber: 'DL-5520190012', transporterName: 'LogiExpress Carriers', status: 'Active' },
    { id: 'd2', driverName: 'Mohammad Ali', mobileNumber: '9223344556', licenseNumber: 'MH-1420210342', transporterName: 'National Goods Transport', status: 'Active' },
    { id: 'd3', driverName: 'Rajesh Patil', mobileNumber: '9334455667', licenseNumber: 'KA-0320180491', transporterName: 'LogiExpress Carriers', status: 'Active' }
  ],
  sources: [
    { id: 'src_1', sourceCode: 'SRC-001', sourceName: 'Plant Yard 1', location: 'Industrial Zone A, Gate 3', contactPerson: 'Rajesh Kumar', phone: '9876543210', status: 'Active' },
    { id: 'src_2', sourceCode: 'SRC-002', sourceName: 'Quarry Mine Alpha', location: 'Mining Ridge Sector 4', contactPerson: 'Amit Patel', phone: '9876543211', status: 'Active' },
    { id: 'src_3', sourceCode: 'SRC-003', sourceName: 'Central Raw Material Warehouse', location: 'Logistics Hub Bay 12', contactPerson: 'Suresh Rao', phone: '9876543212', status: 'Active' }
  ],
  destinations: [
    { id: 'dst_1', destinationCode: 'DST-001', destinationName: 'Customer Site - Jamshedpur Works', location: 'Tata Steel Complex, Jamshedpur', contactPerson: 'Manoj Verma', phone: '9876543220', status: 'Active' },
    { id: 'dst_2', destinationCode: 'DST-002', destinationName: 'Coastal Port Terminal 2', location: 'Docking Berth 7, Paradip Port', contactPerson: 'Vikram Singh', phone: '9876543221', status: 'Active' },
    { id: 'dst_3', destinationCode: 'DST-003', destinationName: 'Domestic Processing Depot', location: 'Plot 45, MIDC Industrial Area', contactPerson: 'Sunil Nair', phone: '9876543222', status: 'Active' }
  ],
  weighment_transactions: [
    {
      id: 'tx_1',
      transactionNo: 'WB-20260706-001',
      vehicleNumber: 'MH-12-PQ-9876',
      rfidTag: 'RFID001',
      customerName: 'UltraTech Cement Ltd',
      materialName: 'Coking Coal',
      transporterName: 'LogiExpress Carriers',
      driverName: 'Harpreet Singh',
      processType: 'Standard',
      weighingProcess: 'Inbound',
      firstWeight: 24500,
      secondWeight: 8500,
      netWeight: 16000,
      firstWeightTime: '2026-07-06T09:15:00.000Z',
      secondWeightTime: '2026-07-06T10:30:00.000Z',
      status: 'Completed',
      operatorName: 'operator',
      remarks: 'Delivered in full',
      contractId: 'cnt_1',
      contractCode: 'CNT-2026-001',
      entryImagePath: '/assets/mocks/cctv_entry_1.jpg',
      exitImagePath: '/assets/mocks/cctv_exit_1.jpg'
    },
    {
      id: 'tx_2',
      transactionNo: 'WB-20260706-002',
      vehicleNumber: 'MH-14-XY-5544',
      rfidTag: 'RFID002',
      customerName: 'Tata Steel Works',
      materialName: 'Iron Ore Fine',
      transporterName: 'National Goods Transport',
      driverName: 'Mohammad Ali',
      processType: 'Single',
      weighingProcess: 'Single',
      firstWeight: 32400,
      netWeight: 21200,
      firstWeightTime: '2026-07-06T11:45:00.000Z',
      status: 'Completed',
      operatorName: 'operator',
      remarks: 'Tare matched Master Data',
      entryImagePath: '/assets/mocks/cctv_entry_2.jpg'
    },
    {
      id: 'tx_3',
      transactionNo: 'WB-20260706-003',
      vehicleNumber: 'KA-03-MN-1212',
      rfidTag: 'RFID003',
      customerName: 'UltraTech Cement Ltd',
      materialName: 'Portland Cement (OPC 53)',
      transporterName: 'LogiExpress Carriers',
      driverName: 'Rajesh Patil',
      processType: 'Standard',
      weighingProcess: 'Purchase',
      firstWeight: 18900,
      firstWeightTime: '2026-07-06T14:20:00.000Z',
      netWeight: 0,
      status: 'Pending',
      operatorName: 'operator',
      remarks: 'Incoming empty truck',
      entryImagePath: '/assets/mocks/cctv_entry_3.jpg'
    }
  ],
  weighing_controller_settings: {
    ipAddress: '192.168.200.251',
    portNumber: 3002,
    connectionType: 'TCP/IP',
    timeout: 3000,
    status: 'Connected',
    comPort: 'COM1',
    baudRate: 9600,
    dataBits: 8,
    parity: 'None',
    stopBits: 1,
    parsingMode: 'Auto',
    packetLength: 18,
    weightStart: 1,
    weightLength: 6,
    statusPosition: 15,
    stableChar: 'S',
    unstableChar: 'M'
  },
  system_settings: {
    companyName: 'DG Cement & Minerals Corp',
    weighbridgeName: 'Weighbridge Gate No. 1',
    ticketTitle: 'Weighment Certificate',
    ticketFooter: 'This is a computer-generated weighment certificate securely verified via cryptographic token tags. Please drive safely.',
    showRfid: true,
    showDriver: true,
    showTransporter: true,
    showDestination: true,
    showSource: true,
    showContract: true,
    masterFieldsConfig: DEFAULT_MASTER_FIELDS_CONFIG,
    showCctv: true,
    accentColor: 'orange',
    logoUrl: '/logo1.svg',
    showLogo: true,
    logoPosition: 'left',
    logoHeight: 62,
    showLogoOnThermal: true,
    udfConfigs: [
      { id: 'udf1', enabled: false, label: 'Delivery Note No.', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
      { id: 'udf2', enabled: false, label: 'Sales Requisition No.', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
      { id: 'udf3', enabled: false, label: 'Vehicle Type', type: 'dropdown', dataType: 'text', mandatory: false, options: ['Truck 6 Axles', 'Truck 8 Axles', 'Truck 10 Axles'] },
      { id: 'udf4', enabled: false, label: 'Contract No.', type: 'dropdown', dataType: 'text', mandatory: false, options: [] },
      { id: 'udf5', enabled: false, label: 'UDF Field 5', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
      { id: 'udf6', enabled: false, label: 'UDF Field 6', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
      { id: 'udf7', enabled: false, label: 'UDF Field 7', type: 'textbox', dataType: 'text', mandatory: false, options: [] }
    ],
    printFormat: {
      paperSize: 'A4',
      layoutStyle: 'compact',
      cctvPrintHeight: 'medium',
      showCompanyHeader: true,
      showCctvImages: true,
      showSignatures: true,
      showBarcode: true,
      showQrCode: true,
      showSupplierDestination: true,
      showUdfFields: true,
      showRemarks: true,
      showWeightsBreakdown: true,
      fontSizeScale: 'compact',
      copiesCount: 1,
      headerSubtitle: 'Certified Weighment & Dispatch Ticket',
      termsAndConditions: 'Goods once weighed and dispatched cannot be re-weighed without authorization. Drivers must check tare/gross before leaving scale.',
      signatureTitles: ['Weighbridge Operator', 'Driver Signature', 'Security / Gate Clearance']
    },
    weighingProcesses: DEFAULT_WEIGHING_PROCESSES,
    emailSettings: DEFAULT_EMAIL_SETTINGS,
    whatsappSettings: DEFAULT_WHATSAPP_SETTINGS,
    apiIntegration: DEFAULT_API_INTEGRATION_SETTINGS
  },
  cctv_settings: {
    enabled: true,
    captureOnFirstWeight: true,
    captureOnSecondWeight: true,
    captureOnSingleWeight: true,
    entryCamera: {
      enabled: true,
      name: 'Entry Camera 1 (Scale In)',
      cameraType: 'Hikvision',
      ipAddress: '192.168.200.250',
      port: 80,
      protocol: 'http',
      username: 'admin',
      password: 'Danlesco123',
      snapshotPath: '/ISAPI/Streaming/channels/101/picture',
      fullUrl: 'http://admin:Danlesco123@192.168.200.250/ISAPI/Streaming/channels/101/picture',
      authMethod: 'Auto',
      timeout: 4000
    },
    exitCamera: {
      enabled: true,
      name: 'Exit Camera 2 (Scale Out)',
      cameraType: 'Dahua',
      ipAddress: '192.168.1.108',
      port: 80,
      protocol: 'http',
      username: 'admin',
      password: 'Danlesco123',
      snapshotPath: '/cgi-bin/snapshot.cgi',
      fullUrl: 'http://admin:Danlesco123@192.168.1.108/cgi-bin/snapshot.cgi',
      authMethod: 'Auto',
      timeout: 4000
    }
  },
  audit_logs: [
    { id: 'log_1', timestamp: '2026-07-06T09:00:00.000Z', username: 'admin', role: 'Admin', action: 'System Init', module: 'System', details: 'Weighbridge Database Initialized successfully.' },
    { id: 'log_2', timestamp: '2026-07-06T09:15:00.000Z', username: 'operator', role: 'Operator', action: 'Weighment First Weight', module: 'Weighment', details: 'First weight (24500 kg) captured for MH-12-PQ-9876.' },
    { id: 'log_3', timestamp: '2026-07-06T10:30:00.000Z', username: 'operator', role: 'Operator', action: 'Weighment Second Weight', module: 'Weighment', details: 'Completed transaction WB-20260706-001 with net weight 16000 kg.' }
  ],
  email_logs: [],
  api_integration_logs: [],
  contracts: [
    {
      id: 'cnt_1',
      contractCode: 'CNT-2026-001',
      contractTitle: 'Annual Clinker & Coal Supply Agreement',
      contractType: 'Sales',
      companyId: 'c1',
      companyName: 'UltraTech Cement Ltd',
      companyType: 'Customer',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      status: 'Active',
      materials: [
        {
          materialId: 'm1',
          materialCode: 'MAT-COAL',
          materialName: 'Coking Coal',
          unit: 'MT',
          orderQty: 5000,
          consumedQty: 16,
          remainQty: 4984,
          unitPrice: 8500
        },
        {
          materialId: 'm3',
          materialCode: 'MAT-CEM',
          materialName: 'Portland Cement (OPC 53)',
          unit: 'Bags',
          orderQty: 20000,
          consumedQty: 0,
          remainQty: 20000,
          unitPrice: 380
        }
      ],
      totalOrderQty: 25000,
      totalConsumedQty: 16,
      totalRemainQty: 24984,
      remarks: 'Priority dispatch contract with UltraTech manufacturing division.'
    },
    {
      id: 'cnt_2',
      contractCode: 'CNT-2026-002',
      contractTitle: 'High-Grade Iron Ore Inbound Procurement',
      contractType: 'Purchase',
      companyId: 'c3',
      companyName: 'JSW Steel Energy',
      companyType: 'Supplier',
      startDate: '2026-03-01',
      endDate: '2026-09-30',
      status: 'Active',
      materials: [
        {
          materialId: 'm2',
          materialCode: 'MAT-IRON',
          materialName: 'Iron Ore Fine',
          unit: 'MT',
          orderQty: 8000,
          consumedQty: 0,
          remainQty: 8000,
          unitPrice: 4200
        },
        {
          materialId: 'm4',
          materialCode: 'MAT-SAND',
          materialName: 'River Sand',
          unit: 'MT',
          orderQty: 3000,
          consumedQty: 0,
          remainQty: 3000,
          unitPrice: 1200
        }
      ],
      totalOrderQty: 11000,
      totalConsumedQty: 0,
      totalRemainQty: 11000,
      remarks: 'Raw material procurement for blast furnace operations.'
    },
    {
      id: 'cnt_3',
      contractCode: 'CNT-2026-003',
      contractTitle: 'Spot Commercial Sales Contract',
      contractType: 'Sales',
      companyId: 'c2',
      companyName: 'Tata Steel Works',
      companyType: 'Customer',
      startDate: '2026-06-01',
      endDate: '2026-08-31',
      status: 'Active',
      materials: [
        {
          materialId: 'm1',
          materialCode: 'MAT-COAL',
          materialName: 'Coking Coal',
          unit: 'MT',
          orderQty: 2500,
          consumedQty: 0,
          remainQty: 2500,
          unitPrice: 8650
        }
      ],
      totalOrderQty: 2500,
      totalConsumedQty: 0,
      totalRemainQty: 2500,
      remarks: 'Quarterly supplemental coal dispatch contract.'
    }
  ]
};

const JSON_DB_PATH = path.join(DATA_DIR, 'weighbridge_db.json');
const BACKUP_DB_PATH = path.join(DATA_DIR, 'weighbridge_db.json.bak');

// Atomic write helper with backup snapshot to guarantee zero file corruption
function writeJsonAtomic(filePath: string, data: any) {
  const jsonString = JSON.stringify(data, null, 2);
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  try {
    fs.writeFileSync(tempPath, jsonString, 'utf8');
    fs.renameSync(tempPath, filePath);
    // Maintain secondary backup snapshot
    try {
      fs.writeFileSync(BACKUP_DB_PATH, jsonString, 'utf8');
    } catch {
      // Non-critical
    }
  } catch (err) {
    console.error(`[DB ENGINE] Atomic write failed for ${filePath}, attempting direct write:`, err);
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    fs.writeFileSync(filePath, jsonString, 'utf8');
  }
}

// Load stored state from JSON if available, otherwise check backup, otherwise use DEFAULT_STATE
function loadInitialState(): DBState {
  let raw: string | null = null;
  let sourcePath = JSON_DB_PATH;

  try {
    if (fs.existsSync(JSON_DB_PATH)) {
      const content = fs.readFileSync(JSON_DB_PATH, 'utf8').trim();
      if (content.length > 5) {
        raw = content;
      }
    }
    if (!raw && fs.existsSync(BACKUP_DB_PATH)) {
      const backupContent = fs.readFileSync(BACKUP_DB_PATH, 'utf8').trim();
      if (backupContent.length > 5) {
        console.log(`[DB ENGINE] Primary database missing/empty, restored from backup: ${BACKUP_DB_PATH}`);
        raw = backupContent;
        sourcePath = BACKUP_DB_PATH;
      }
    }
  } catch (err) {
    console.warn('[DB ENGINE] Error reading database file:', err);
  }

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      console.log(`[DB ENGINE] Loaded existing persistent data from: ${sourcePath} (${parsed.weighment_transactions?.length || 0} transactions)`);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        // Preserve arrays as-is if present in parsed file, even if empty! Only fallback if completely undefined
        roles: Array.isArray(parsed.roles) && parsed.roles.length > 0 ? parsed.roles : DEFAULT_STATE.roles,
        users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : DEFAULT_STATE.users,
        vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : DEFAULT_STATE.vehicles,
        customers: Array.isArray(parsed.customers) 
          ? parsed.customers.map((c: any) => ({ ...c, companyType: c.companyType || 'Customer' }))
          : DEFAULT_STATE.customers,
        materials: Array.isArray(parsed.materials) ? parsed.materials : DEFAULT_STATE.materials,
        transporters: Array.isArray(parsed.transporters) ? parsed.transporters : DEFAULT_STATE.transporters,
        drivers: Array.isArray(parsed.drivers) ? parsed.drivers : DEFAULT_STATE.drivers,
        sources: Array.isArray(parsed.sources) ? parsed.sources : DEFAULT_STATE.sources,
        destinations: Array.isArray(parsed.destinations) ? parsed.destinations : DEFAULT_STATE.destinations,
        contracts: Array.isArray(parsed.contracts) && parsed.contracts.length > 0 ? parsed.contracts : DEFAULT_STATE.contracts,
        weighment_transactions: Array.isArray(parsed.weighment_transactions) ? parsed.weighment_transactions : DEFAULT_STATE.weighment_transactions,
        audit_logs: (Array.isArray(parsed.audit_logs) ? parsed.audit_logs : DEFAULT_STATE.audit_logs).map((log: any) => {
          if (log.username && log.username.toLowerCase() === 'admin' && (log.role === 'Operator' || log.role === 'System')) {
            return { ...log, role: 'Admin' };
          }
          return log;
        }),
        email_logs: Array.isArray(parsed.email_logs) ? parsed.email_logs : [],
        system_settings: {
          ...DEFAULT_STATE.system_settings,
          ...(parsed.system_settings || {}),
          masterFieldsConfig: (parsed.system_settings?.masterFieldsConfig && Array.isArray(parsed.system_settings.masterFieldsConfig))
            ? parsed.system_settings.masterFieldsConfig
            : DEFAULT_MASTER_FIELDS_CONFIG.map(def => {
                let enabled = true;
                if (def.id === 'transporter') enabled = parsed.system_settings?.showTransporter !== false;
                if (def.id === 'driver') enabled = parsed.system_settings?.showDriver !== false;
                if (def.id === 'destination') enabled = parsed.system_settings?.showDestination !== false;
                if (def.id === 'source') enabled = parsed.system_settings?.showSource !== false;
                if (def.id === 'contract') enabled = parsed.system_settings?.showContract !== false;
                return { ...def, enabled };
              }),
          emailSettings: {
            ...DEFAULT_EMAIL_SETTINGS,
            ...(parsed.system_settings?.emailSettings || {})
          },
          whatsappSettings: {
            ...DEFAULT_WHATSAPP_SETTINGS,
            ...(parsed.system_settings?.whatsappSettings || {})
          },
          weighingProcesses: (parsed.system_settings?.weighingProcesses && parsed.system_settings.weighingProcesses.length > 0) 
            ? parsed.system_settings.weighingProcesses 
            : DEFAULT_STATE.system_settings.weighingProcesses
        },
        weighing_controller_settings: {
          ...DEFAULT_STATE.weighing_controller_settings,
          ...(parsed.weighing_controller_settings || {})
        },
        cctv_settings: {
          ...DEFAULT_STATE.cctv_settings,
          ...(parsed.cctv_settings || {}),
          entryCamera: {
            ...DEFAULT_STATE.cctv_settings.entryCamera,
            ...(parsed.cctv_settings?.entryCamera || {})
          },
          exitCamera: {
            ...DEFAULT_STATE.cctv_settings.exitCamera,
            ...(parsed.cctv_settings?.exitCamera || {})
          }
        }
      };
    } catch (parseErr) {
      console.error('[DB ENGINE] Corrupted JSON database, fallback check:', parseErr);
      if (sourcePath !== BACKUP_DB_PATH && fs.existsSync(BACKUP_DB_PATH)) {
        try {
          const backupRaw = fs.readFileSync(BACKUP_DB_PATH, 'utf8');
          const backupParsed = JSON.parse(backupRaw);
          console.log('[DB ENGINE] Successfully restored from backup after primary parse error.');
          return {
            ...DEFAULT_STATE,
            ...backupParsed
          };
        } catch {
          // Fall through to default
        }
      }
    }
  }

  console.log('[DB ENGINE] Initializing with default database state.');
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

// In-Memory state mirroring SQL tables and persistent JSON store
let cachedState: DBState = loadInitialState();

// Synchronous and atomic state persistence helper
export function persistJsonSync() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    writeJsonAtomic(JSON_DB_PATH, cachedState);
  } catch (err) {
    console.error('[DB ENGINE] Failed to synchronously write persistent JSON file:', err);
  }
}

// Save state to JSON file with short debounce for rapid bursts
let saveTimer: NodeJS.Timeout | null = null;
function persistJsonDebounced() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistJsonSync();
  }, 50);
}

// Ensure persistent file and backup exist on disk immediately
if (!fs.existsSync(JSON_DB_PATH)) {
  persistJsonSync();
}

// Guarantee immediate flush on application termination/restart
process.on('SIGINT', () => {
  persistJsonSync();
  process.exit(0);
});
process.on('SIGTERM', () => {
  persistJsonSync();
  process.exit(0);
});
process.on('beforeExit', () => {
  persistJsonSync();
});

// SQL persistence engine config
let isMySQL = false;
let sqliteDB: any = null;
let mysqlPool: any = null;

export class DB {
  // Return current active storage engine status
  public static getEngineInfo() {
    if (isMySQL && mysqlPool) {
      return {
        type: 'MySQL',
        connected: true,
        host: process.env.MYSQL_HOST || 'localhost',
        database: process.env.MYSQL_DATABASE || 'wms'
      };
    }
    if (sqliteDB) {
      return {
        type: 'SQLite',
        connected: true,
        path: path.join(DATA_DIR, 'weighbridge.sqlite')
      };
    }
    return {
      type: 'JSON File Storage',
      connected: true,
      path: JSON_DB_PATH
    };
  }

  // --- Initialize SQL DB Engine ---
  public static init(): void {
    const requestedMySQL = process.env.DATABASE_TYPE === 'mysql';
    console.log(`[Storage Engine] Initializing database (Configured: ${requestedMySQL ? 'MySQL' : 'SQLite/JSON'})...`);
    
    if (requestedMySQL) {
      this.initMySQL();
    } else {
      this.initSQLite();
    }
  }

  private static async initMySQL() {
    let pool: any = null;
    const dbConfig = {
      host: process.env.MYSQL_HOST || process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.MYSQL_PORT || process.env.DB_PORT || '3306', 10),
      user: process.env.MYSQL_USER || process.env.DB_USER || 'root',
      password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || process.env.DB_NAME || 'wms',
      connectTimeout: 2000,
      connectionLimit: 10
    };

    try {
      console.log(`[Storage Engine] Testing MySQL at ${dbConfig.host}:${dbConfig.port}, Database: ${dbConfig.database}...`);
      
      const mysqlModule = await import('mysql2/promise');
      const mysql = mysqlModule.default || mysqlModule;
      pool = mysql.createPool(dbConfig);
      
      // Test connection with timeout
      const conn = await pool.getConnection();
      console.log(`[Storage Engine] MySQL connected successfully to ${dbConfig.host}:${dbConfig.port}`);
      conn.release();

      mysqlPool = pool;
      isMySQL = true;

      await this.setupTablesMySQL();
      await this.syncWithSQL();
    } catch (err: any) {
      if (pool) {
        try { pool.end().catch(() => {}); } catch (_) {}
      }
      mysqlPool = null;
      isMySQL = false;
      console.log(`[Storage Engine] Remote MySQL not reachable at ${dbConfig.host}:${dbConfig.port} (${err.code || err.message}). Fallback to Local Persistent Storage (data/database.json).`);
      this.initSQLite();
    }
  }

  private static async initSQLite() {
    const sqlitePath = path.join(DATA_DIR, 'weighbridge.sqlite');
    
    try {
      // Dynamically load sqlite3 if installed in environment
      const sqlite3Module: any = await (import(/* @vite-ignore */ 'sqlite3' as string).catch(() => null));
      if (!sqlite3Module) {
        console.log(`[Storage Engine] Local Persistent Storage ACTIVE (${JSON_DB_PATH}). All transactions, master registers, and settings are preserved.`);
        return;
      }
      const sqlite3 = sqlite3Module.default || sqlite3Module;
      
      sqliteDB = new sqlite3.Database(sqlitePath, (err: any) => {
        if (err) {
          console.log('[Storage Engine] Local database open notice, maintaining persistent JSON store');
        } else {
          console.log('[Storage Engine] Local SQLite database connected at:', sqlitePath);
          this.setupTablesSQLite().then(() => {
            this.syncWithSQL();
          }).catch(() => {});
        }
      });
    } catch (err: any) {
      console.log(`[Storage Engine] Local Persistent Storage ACTIVE (${JSON_DB_PATH}). All transactions, master registers, and settings are preserved.`);
    }
  }

  // Set up MySQL schema tables
  private static async setupTablesMySQL() {
    const schemas = [
      `CREATE TABLE IF NOT EXISTS roles (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        privileges TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        roleId VARCHAR(50),
        status VARCHAR(20),
        createdAt VARCHAR(50),
        passwordHash VARCHAR(255)
      )`,
      `CREATE TABLE IF NOT EXISTS vehicles (
        id VARCHAR(50) PRIMARY KEY,
        vehicleNumber VARCHAR(50) UNIQUE NOT NULL,
        rfidTag VARCHAR(50),
        vehicleType VARCHAR(100),
        tareWeight INT,
        defaultCustomerId VARCHAR(50),
        defaultMaterialId VARCHAR(50),
        defaultTransporterId VARCHAR(50),
        defaultDriverId VARCHAR(50),
        defaultSource VARCHAR(100),
        defaultDestination VARCHAR(100),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS customers (
        id VARCHAR(50) PRIMARY KEY,
        customerCode VARCHAR(50) UNIQUE NOT NULL,
        customerName VARCHAR(255) NOT NULL,
        companyType VARCHAR(50) DEFAULT 'Customer',
        address TEXT,
        contactPerson VARCHAR(100),
        phone VARCHAR(50),
        email VARCHAR(100),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS materials (
        id VARCHAR(50) PRIMARY KEY,
        materialCode VARCHAR(50) UNIQUE NOT NULL,
        materialName VARCHAR(255) NOT NULL,
        unit VARCHAR(20),
        description TEXT,
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS transporters (
        id VARCHAR(50) PRIMARY KEY,
        transporterCode VARCHAR(50) UNIQUE NOT NULL,
        transporterName VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        email VARCHAR(100),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS drivers (
        id VARCHAR(50) PRIMARY KEY,
        driverName VARCHAR(100) NOT NULL,
        mobileNumber VARCHAR(50),
        licenseNumber VARCHAR(100),
        transporterName VARCHAR(255),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS sources (
        id VARCHAR(50) PRIMARY KEY,
        sourceCode VARCHAR(50) UNIQUE NOT NULL,
        sourceName VARCHAR(255) NOT NULL,
        location VARCHAR(255),
        contactPerson VARCHAR(100),
        phone VARCHAR(50),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS destinations (
        id VARCHAR(50) PRIMARY KEY,
        destinationCode VARCHAR(50) UNIQUE NOT NULL,
        destinationName VARCHAR(255) NOT NULL,
        location VARCHAR(255),
        contactPerson VARCHAR(100),
        phone VARCHAR(50),
        status VARCHAR(20)
      )`,
      `CREATE TABLE IF NOT EXISTS weighment_transactions (
        id VARCHAR(50) PRIMARY KEY,
        transactionNo VARCHAR(100) UNIQUE NOT NULL,
        vehicleNumber VARCHAR(50) NOT NULL,
        rfidTag VARCHAR(50),
        customerName VARCHAR(255),
        materialName VARCHAR(255),
        transporterName VARCHAR(255),
        driverName VARCHAR(255),
        processType VARCHAR(50),
        weighingProcess VARCHAR(50),
        firstWeight INT,
        secondWeight INT,
        netWeight INT,
        firstWeightTime VARCHAR(50),
        secondWeightTime VARCHAR(50),
        status VARCHAR(50),
        operatorName VARCHAR(100),
        remarks TEXT,
        entryImagePath VARCHAR(255),
        exitImagePath VARCHAR(255),
        isCancelled INT,
        cancelReason TEXT,
        source VARCHAR(255),
        destination VARCHAR(255),
        udf1 VARCHAR(255),
        udf2 VARCHAR(255),
        udf3 VARCHAR(255),
        udf4 VARCHAR(255),
        udf5 VARCHAR(255),
        udf6 VARCHAR(255),
        udf7 VARCHAR(255)
      )`,
      `CREATE TABLE IF NOT EXISTS weighing_controller_settings (
        id VARCHAR(50) PRIMARY KEY,
        ipAddress VARCHAR(50),
        portNumber INT,
        connectionType VARCHAR(50),
        timeout INT,
        status VARCHAR(50),
        comPort VARCHAR(50),
        baudRate INT,
        dataBits INT,
        parity VARCHAR(50),
        stopBits INT,
        parsingMode VARCHAR(50),
        packetLength INT,
        weightStart INT,
        weightLength INT,
        statusPosition INT,
        stableChar VARCHAR(50),
        unstableChar VARCHAR(50)
      )`,
      `CREATE TABLE IF NOT EXISTS system_settings (
        id VARCHAR(50) PRIMARY KEY,
        companyName VARCHAR(255),
        weighbridgeName VARCHAR(255),
        ticketTitle VARCHAR(255),
        ticketFooter TEXT,
        showRfid INT,
        showDriver INT,
        showTransporter INT,
        showCctv INT,
        accentColor VARCHAR(50),
        logoUrl TEXT,
        showLogo INT,
        logoPosition VARCHAR(50),
        logoHeight INT,
        showLogoOnThermal INT,
        udfConfigs TEXT,
        printFormat TEXT,
        weighingProcesses TEXT,
        emailSettings TEXT,
        whatsappSettings TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(50) PRIMARY KEY,
        timestamp VARCHAR(50),
        username VARCHAR(100),
        role VARCHAR(50),
        action VARCHAR(255),
        module VARCHAR(100),
        details TEXT
      )`
    ];

    for (const sql of schemas) {
      await mysqlPool.query(sql);
    }
    console.log('[MySQL] All tables initialized.');
  }

  // Set up SQLite schema tables
  private static async setupTablesSQLite() {
    return new Promise<void>((resolve, reject) => {
      sqliteDB?.serialize(() => {
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS roles (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          privileges TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          roleId TEXT,
          status TEXT,
          createdAt TEXT,
          passwordHash TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS vehicles (
          id TEXT PRIMARY KEY,
          vehicleNumber TEXT UNIQUE NOT NULL,
          rfidTag TEXT,
          vehicleType TEXT,
          tareWeight INTEGER,
          defaultCustomerId TEXT,
          defaultMaterialId TEXT,
          defaultTransporterId TEXT,
          defaultDriverId TEXT,
          defaultSource TEXT,
          defaultDestination TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY,
          customerCode TEXT UNIQUE NOT NULL,
          customerName TEXT NOT NULL,
          address TEXT,
          contactPerson TEXT,
          phone TEXT,
          email TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS materials (
          id TEXT PRIMARY KEY,
          materialCode TEXT UNIQUE NOT NULL,
          materialName TEXT NOT NULL,
          unit TEXT,
          description TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS transporters (
          id TEXT PRIMARY KEY,
          transporterCode TEXT UNIQUE NOT NULL,
          transporterName TEXT NOT NULL,
          phone TEXT,
          email TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS drivers (
          id TEXT PRIMARY KEY,
          driverName TEXT NOT NULL,
          mobileNumber TEXT,
          licenseNumber TEXT,
          transporterName TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS sources (
          id TEXT PRIMARY KEY,
          sourceCode TEXT UNIQUE NOT NULL,
          sourceName TEXT NOT NULL,
          location TEXT,
          contactPerson TEXT,
          phone TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS destinations (
          id TEXT PRIMARY KEY,
          destinationCode TEXT UNIQUE NOT NULL,
          destinationName TEXT NOT NULL,
          location TEXT,
          contactPerson TEXT,
          phone TEXT,
          status TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS weighment_transactions (
          id TEXT PRIMARY KEY,
          transactionNo TEXT UNIQUE NOT NULL,
          vehicleNumber TEXT NOT NULL,
          rfidTag TEXT,
          customerName TEXT,
          materialName TEXT,
          transporterName TEXT,
          driverName TEXT,
          processType TEXT,
          weighingProcess TEXT,
          firstWeight INTEGER,
          secondWeight INTEGER,
          netWeight INTEGER,
          firstWeightTime TEXT,
          secondWeightTime TEXT,
          status TEXT,
          operatorName TEXT,
          remarks TEXT,
          entryImagePath TEXT,
          exitImagePath TEXT,
          isCancelled INTEGER,
          cancelReason TEXT,
          source TEXT,
          destination TEXT,
          udf1 TEXT,
          udf2 TEXT,
          udf3 TEXT,
          udf4 TEXT,
          udf5 TEXT,
          udf6 TEXT,
          udf7 TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS weighing_controller_settings (
          id TEXT PRIMARY KEY,
          ipAddress TEXT,
          portNumber INTEGER,
          connectionType TEXT,
          timeout INTEGER,
          status TEXT,
          comPort TEXT,
          baudRate INTEGER,
          dataBits INTEGER,
          parity TEXT,
          stopBits INTEGER,
          parsingMode TEXT,
          packetLength INTEGER,
          weightStart INTEGER,
          weightLength INTEGER,
          statusPosition INTEGER,
          stableChar TEXT,
          unstableChar TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS system_settings (
          id TEXT PRIMARY KEY,
          companyName TEXT,
          weighbridgeName TEXT,
          ticketTitle TEXT,
          ticketFooter TEXT,
          showRfid INTEGER,
          showDriver INTEGER,
          showTransporter INTEGER,
          showCctv INTEGER,
          accentColor TEXT,
          logoUrl TEXT,
          showLogo INTEGER,
          logoPosition TEXT,
          logoHeight INTEGER,
          showLogoOnThermal INTEGER,
          udfConfigs TEXT,
          printFormat TEXT,
          weighingProcesses TEXT,
          emailSettings TEXT,
          whatsappSettings TEXT
        )`);
        sqliteDB?.run(`CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          timestamp TEXT,
          username TEXT,
          role TEXT,
          action TEXT,
          module TEXT,
          details TEXT
        )`, (err) => {
          if (err) reject(err);
          else {
            console.log('[SQLite] All tables initialized.');
            resolve();
          }
        });
      });
    });
  }

  private static async runMigrations() {
    console.log('[SQL ENGINE] Running database migrations for new columns...');
    const weighmentCols = [
      { name: 'source', type: 'TEXT' },
      { name: 'destination', type: 'TEXT' },
      { name: 'udf1', type: 'TEXT' },
      { name: 'udf2', type: 'TEXT' },
      { name: 'udf3', type: 'TEXT' },
      { name: 'udf4', type: 'TEXT' },
      { name: 'udf5', type: 'TEXT' },
      { name: 'udf6', type: 'TEXT' },
      { name: 'udf7', type: 'TEXT' }
    ];

    for (const col of weighmentCols) {
      try {
        if (isMySQL) {
          await this.run(`ALTER TABLE weighment_transactions ADD COLUMN ${col.name} VARCHAR(255) NULL`);
        } else {
          await this.run(`ALTER TABLE weighment_transactions ADD COLUMN ${col.name} TEXT NULL`);
        }
        console.log(`[Migration] Column "${col.name}" added to weighment_transactions.`);
      } catch (err) {
        // Column probably already exists, which is fine
      }
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN udfConfigs TEXT NULL`);
      console.log(`[Migration] Column "udfConfigs" added to system_settings.`);
    } catch (err) {
      // Already exists
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN printFormat TEXT NULL`);
      console.log(`[Migration] Column "printFormat" added to system_settings.`);
    } catch (err) {
      // Already exists
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN weighingProcesses TEXT NULL`);
      console.log(`[Migration] Column "weighingProcesses" added to system_settings.`);
    } catch (err) {
      // Already exists
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN emailSettings TEXT NULL`);
      console.log(`[Migration] Column "emailSettings" added to system_settings.`);
    } catch (err) {
      // Already exists
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN whatsappSettings TEXT NULL`);
      console.log(`[Migration] Column "whatsappSettings" added to system_settings.`);
    } catch (err) {
      // Already exists
    }

    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN logoUrl TEXT NULL`);
    } catch (err) {}
    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN showLogo INT NULL`);
    } catch (err) {}
    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN logoPosition VARCHAR(50) NULL`);
    } catch (err) {}
    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN logoHeight INT NULL`);
    } catch (err) {}
    try {
      await this.run(`ALTER TABLE system_settings ADD COLUMN showLogoOnThermal INT NULL`);
    } catch (err) {}

    try {
      if (isMySQL) {
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN weighingProcess VARCHAR(50) NULL`);
      } else {
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN weighingProcess TEXT NULL`);
      }
      console.log(`[Migration] Column "weighingProcess" added to weighment_transactions.`);
    } catch (err) {
      // Already exists
    }

    try {
      if (isMySQL) {
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN contractId VARCHAR(50) NULL`);
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN contractCode VARCHAR(50) NULL`);
      } else {
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN contractId TEXT NULL`);
        await this.run(`ALTER TABLE weighment_transactions ADD COLUMN contractCode TEXT NULL`);
      }
      console.log(`[Migration] Columns "contractId" & "contractCode" added to weighment_transactions.`);
    } catch (err) {
      // Already exists
    }

    try {
      if (isMySQL) {
        await this.run(`ALTER TABLE customers ADD COLUMN companyType VARCHAR(50) DEFAULT 'Customer'`);
      } else {
        await this.run(`ALTER TABLE customers ADD COLUMN companyType TEXT DEFAULT 'Customer'`);
      }
      console.log(`[Migration] Column "companyType" added to customers.`);
    } catch (err) {
      // Already exists
    }

    try {
      if (isMySQL) {
        await this.run(`CREATE TABLE IF NOT EXISTS sources (id VARCHAR(50) PRIMARY KEY, sourceCode VARCHAR(50) UNIQUE NOT NULL, sourceName VARCHAR(255) NOT NULL, location VARCHAR(255), contactPerson VARCHAR(100), phone VARCHAR(50), status VARCHAR(20))`);
        await this.run(`CREATE TABLE IF NOT EXISTS destinations (id VARCHAR(50) PRIMARY KEY, destinationCode VARCHAR(50) UNIQUE NOT NULL, destinationName VARCHAR(255) NOT NULL, location VARCHAR(255), contactPerson VARCHAR(100), phone VARCHAR(50), status VARCHAR(20))`);
      } else {
        await this.run(`CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, sourceCode TEXT UNIQUE NOT NULL, sourceName TEXT NOT NULL, location TEXT, contactPerson TEXT, phone TEXT, status TEXT)`);
        await this.run(`CREATE TABLE IF NOT EXISTS destinations (id TEXT PRIMARY KEY, destinationCode TEXT UNIQUE NOT NULL, destinationName TEXT NOT NULL, location TEXT, contactPerson TEXT, phone TEXT, status TEXT)`);
      }
    } catch (err) {
      // Already exists
    }

    const controllerCols = [
      { name: 'comPort', type: 'TEXT' },
      { name: 'baudRate', type: 'INTEGER' },
      { name: 'dataBits', type: 'INTEGER' },
      { name: 'parity', type: 'TEXT' },
      { name: 'stopBits', type: 'INTEGER' },
      { name: 'parsingMode', type: 'TEXT' },
      { name: 'packetLength', type: 'INTEGER' },
      { name: 'weightStart', type: 'INTEGER' },
      { name: 'weightLength', type: 'INTEGER' },
      { name: 'statusPosition', type: 'INTEGER' },
      { name: 'stableChar', type: 'TEXT' },
      { name: 'unstableChar', type: 'TEXT' }
    ];

    for (const col of controllerCols) {
      try {
        if (isMySQL) {
          await this.run(`ALTER TABLE weighing_controller_settings ADD COLUMN ${col.name} ${col.type === 'INTEGER' ? 'INT' : 'VARCHAR(50)'} NULL`);
        } else {
          await this.run(`ALTER TABLE weighing_controller_settings ADD COLUMN ${col.name} ${col.type} NULL`);
        }
        console.log(`[Migration] Column "${col.name}" added to weighing_controller_settings.`);
      } catch (err) {
        // Column probably already exists, which is fine
      }
    }
  }

  // --- Synchronize in-memory cache with SQL database ---
  private static async syncWithSQL() {
    console.log('[SQL ENGINE] Synchronizing cache with SQL database tables...');
    try {
      // Execute schema migrations first
      await this.runMigrations();

      const tables = [
        'roles', 'users', 'vehicles', 'customers', 'materials', 
        'transporters', 'drivers', 'sources', 'destinations',
        'weighment_transactions', 'weighing_controller_settings', 
        'system_settings', 'audit_logs'
      ];

      for (const table of tables) {
        const rows = await this.queryAll(`SELECT * FROM ${table}`);
        if (rows.length === 0) {
          // If SQL table is empty, seed it using our DEFAULT_STATE cache
          console.log(`[SQL ENGINE] Table "${table}" is empty. Seeding defaults...`);
          await this.seedTable(table);
        } else {
          // If table has records, load them into our cache!
          this.loadRowsIntoCache(table, rows);
        }
      }
      console.log('[SQL ENGINE] Database cache synchronized successfully with SQL tables.');
    } catch (err) {
      console.error('[SQL ENGINE] Sync failed:', err);
    }
  }

  // Row mapper from SQL row into cache representation
  private static loadRowsIntoCache(table: string, rows: any[]) {
    switch (table) {
      case 'roles':
        cachedState.roles = rows.map(r => ({
          id: r.id,
          name: r.name,
          description: r.description,
          privileges: r.privileges ? JSON.parse(r.privileges) : []
        }));
        break;
      case 'users':
        cachedState.users = rows;
        break;
      case 'vehicles':
        cachedState.vehicles = rows;
        break;
      case 'customers':
        cachedState.customers = rows.map((r: any) => ({
          ...r,
          companyType: r.companyType || 'Customer'
        }));
        break;
      case 'materials':
        cachedState.materials = rows;
        break;
      case 'transporters':
        cachedState.transporters = rows;
        break;
      case 'drivers':
        cachedState.drivers = rows;
        break;
      case 'sources':
        cachedState.sources = rows;
        break;
      case 'destinations':
        cachedState.destinations = rows;
        break;
      case 'weighment_transactions':
        cachedState.weighment_transactions = rows.map(r => ({
          ...r,
          weighingProcess: r.weighingProcess || r.processType || 'Standard',
          isCancelled: r.isCancelled === 1,
          secondWeight: r.secondWeight !== null ? r.secondWeight : undefined,
          secondWeightTime: r.secondWeightTime !== null ? r.secondWeightTime : undefined
        }));
        break;
      case 'weighing_controller_settings':
        cachedState.weighing_controller_settings = rows[0] || DEFAULT_STATE.weighing_controller_settings;
        break;
      case 'system_settings':
        const sys = rows[0];
        if (sys) {
          cachedState.system_settings = {
            ...DEFAULT_STATE.system_settings,
            ...cachedState.system_settings,
            companyName: sys.companyName || cachedState.system_settings.companyName,
            weighbridgeName: sys.weighbridgeName || cachedState.system_settings.weighbridgeName,
            ticketTitle: sys.ticketTitle || cachedState.system_settings.ticketTitle,
            ticketFooter: sys.ticketFooter || cachedState.system_settings.ticketFooter,
            showRfid: sys.showRfid !== undefined ? sys.showRfid === 1 : cachedState.system_settings.showRfid,
            showDriver: sys.showDriver !== undefined ? sys.showDriver === 1 : cachedState.system_settings.showDriver,
            showTransporter: sys.showTransporter !== undefined ? sys.showTransporter === 1 : cachedState.system_settings.showTransporter,
            showDestination: sys.showDestination !== undefined ? sys.showDestination === 1 : cachedState.system_settings.showDestination,
            showSource: sys.showSource !== undefined ? sys.showSource === 1 : cachedState.system_settings.showSource,
            showContract: sys.showContract !== undefined ? sys.showContract === 1 : cachedState.system_settings.showContract,
            masterFieldsConfig: sys.masterFieldsConfig ? JSON.parse(sys.masterFieldsConfig) : cachedState.system_settings.masterFieldsConfig,
            showCctv: sys.showCctv !== undefined ? sys.showCctv === 1 : cachedState.system_settings.showCctv,
            accentColor: sys.accentColor || cachedState.system_settings.accentColor,
            logoUrl: sys.logoUrl || cachedState.system_settings.logoUrl,
            showLogo: sys.showLogo !== undefined ? sys.showLogo === 1 : cachedState.system_settings.showLogo,
            logoPosition: sys.logoPosition || cachedState.system_settings.logoPosition,
            logoHeight: sys.logoHeight || cachedState.system_settings.logoHeight,
            showLogoOnThermal: sys.showLogoOnThermal !== undefined ? sys.showLogoOnThermal === 1 : cachedState.system_settings.showLogoOnThermal,
            udfConfigs: sys.udfConfigs ? JSON.parse(sys.udfConfigs) : cachedState.system_settings.udfConfigs,
            printFormat: sys.printFormat ? JSON.parse(sys.printFormat) : cachedState.system_settings.printFormat,
            weighingProcesses: sys.weighingProcesses ? JSON.parse(sys.weighingProcesses) : cachedState.system_settings.weighingProcesses,
            emailSettings: sys.emailSettings ? JSON.parse(sys.emailSettings) : (cachedState.system_settings.emailSettings || DEFAULT_EMAIL_SETTINGS),
            whatsappSettings: sys.whatsappSettings ? JSON.parse(sys.whatsappSettings) : (cachedState.system_settings.whatsappSettings || DEFAULT_WHATSAPP_SETTINGS)
          };
        }
        break;
      case 'audit_logs':
        cachedState.audit_logs = rows;
        break;
    }
    persistJsonDebounced();
  }

  // Seeding master entries to SQL database from current memory cache
  private static async seedTable(table: string) {
    if (table === 'roles') {
      const items = (cachedState.roles && cachedState.roles.length > 0) ? cachedState.roles : DEFAULT_STATE.roles;
      for (const item of items) {
        await this.run(`INSERT INTO roles (id, name, description, privileges) VALUES (?, ?, ?, ?)`, 
          [item.id, item.name, item.description, JSON.stringify(item.privileges)]);
      }
    } else if (table === 'users') {
      const items = (cachedState.users && cachedState.users.length > 0) ? cachedState.users : DEFAULT_STATE.users;
      for (const item of items) {
        await this.run(`INSERT INTO users (id, username, roleId, status, createdAt, passwordHash) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.username, item.roleId, item.status, item.createdAt, item.passwordHash]);
      }
    } else if (table === 'vehicles') {
      const items = (cachedState.vehicles && cachedState.vehicles.length > 0) ? cachedState.vehicles : DEFAULT_STATE.vehicles;
      for (const item of items) {
        await this.run(`INSERT INTO vehicles (id, vehicleNumber, rfidTag, vehicleType, tareWeight, defaultCustomerId, defaultMaterialId, defaultTransporterId, defaultDriverId, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.vehicleNumber, item.rfidTag, item.vehicleType, item.tareWeight, item.defaultCustomerId || null, item.defaultMaterialId || null, item.defaultTransporterId || null, item.defaultDriverId || null, item.status]);
      }
    } else if (table === 'customers') {
      const items = (cachedState.customers && cachedState.customers.length > 0) ? cachedState.customers : DEFAULT_STATE.customers;
      for (const item of items) {
        await this.run(`INSERT INTO customers (id, customerCode, customerName, companyType, address, contactPerson, phone, email, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.customerCode, item.customerName, item.companyType || 'Customer', item.address, item.contactPerson, item.phone, item.email, item.status]);
      }
    } else if (table === 'materials') {
      const items = (cachedState.materials && cachedState.materials.length > 0) ? cachedState.materials : DEFAULT_STATE.materials;
      for (const item of items) {
        await this.run(`INSERT INTO materials (id, materialCode, materialName, unit, description, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.materialCode, item.materialName, item.unit, item.description, item.status]);
      }
    } else if (table === 'transporters') {
      const items = (cachedState.transporters && cachedState.transporters.length > 0) ? cachedState.transporters : DEFAULT_STATE.transporters;
      for (const item of items) {
        await this.run(`INSERT INTO transporters (id, transporterCode, transporterName, phone, email, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.transporterCode, item.transporterName, item.phone, item.email, item.status]);
      }
    } else if (table === 'drivers') {
      const items = (cachedState.drivers && cachedState.drivers.length > 0) ? cachedState.drivers : DEFAULT_STATE.drivers;
      for (const item of items) {
        await this.run(`INSERT INTO drivers (id, driverName, mobileNumber, licenseNumber, transporterName, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.driverName, item.mobileNumber, item.licenseNumber, item.transporterName, item.status]);
      }
    } else if (table === 'sources') {
      const items = (cachedState.sources && cachedState.sources.length > 0) ? cachedState.sources : DEFAULT_STATE.sources;
      for (const item of items) {
        await this.run(`INSERT INTO sources (id, sourceCode, sourceName, location, contactPerson, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.sourceCode, item.sourceName, item.location || null, item.contactPerson || null, item.phone || null, item.status]);
      }
    } else if (table === 'destinations') {
      const items = (cachedState.destinations && cachedState.destinations.length > 0) ? cachedState.destinations : DEFAULT_STATE.destinations;
      for (const item of items) {
        await this.run(`INSERT INTO destinations (id, destinationCode, destinationName, location, contactPerson, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.destinationCode, item.destinationName, item.location || null, item.contactPerson || null, item.phone || null, item.status]);
      }
    } else if (table === 'weighment_transactions') {
      const items = (cachedState.weighment_transactions && cachedState.weighment_transactions.length > 0) ? cachedState.weighment_transactions : DEFAULT_STATE.weighment_transactions;
      for (const item of items) {
        await this.run(`INSERT INTO weighment_transactions (id, transactionNo, vehicleNumber, rfidTag, customerName, materialName, transporterName, driverName, processType, weighingProcess, firstWeight, secondWeight, netWeight, firstWeightTime, secondWeightTime, status, operatorName, remarks, entryImagePath, exitImagePath, isCancelled, cancelReason, source, destination, udf1, udf2, udf3, udf4, udf5, udf6, udf7) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.transactionNo, item.vehicleNumber, item.rfidTag || null, item.customerName, item.materialName, item.transporterName, item.driverName, item.processType, item.weighingProcess || item.processType || 'Standard', item.firstWeight, item.secondWeight || null, item.netWeight, item.firstWeightTime, item.secondWeightTime || null, item.status, item.operatorName, item.remarks || null, item.entryImagePath || null, item.exitImagePath || null, item.isCancelled ? 1 : 0, item.cancelReason || null, item.source || null, item.destination || null, item.udf1 || null, item.udf2 || null, item.udf3 || null, item.udf4 || null, item.udf5 || null, item.udf6 || null, item.udf7 || null]);
      }
    } else if (table === 'weighing_controller_settings') {
      const c = cachedState.weighing_controller_settings || DEFAULT_STATE.weighing_controller_settings;
      await this.run(`INSERT INTO weighing_controller_settings (id, ipAddress, portNumber, connectionType, timeout, status, comPort, baudRate, dataBits, parity, stopBits, parsingMode, packetLength, weightStart, weightLength, statusPosition, stableChar, unstableChar) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
        [
          'ctrl_1', 
          c.ipAddress, 
          c.portNumber, 
          c.connectionType, 
          c.timeout, 
          c.status,
          c.comPort || 'COM1',
          c.baudRate || 9600,
          c.dataBits || 8,
          c.parity || 'None',
          c.stopBits || 1,
          c.parsingMode || 'Auto',
          c.packetLength || 18,
          c.weightStart || 1,
          c.weightLength || 6,
          c.statusPosition || 15,
          c.stableChar || 'S',
          c.unstableChar || 'M'
        ]);
    } else if (table === 'system_settings') {
      await this.syncSystemSettingsToSQL();
    } else if (table === 'audit_logs') {
      const items = (cachedState.audit_logs && cachedState.audit_logs.length > 0) ? cachedState.audit_logs : DEFAULT_STATE.audit_logs;
      for (const item of items) {
        await this.run(`INSERT INTO audit_logs (id, timestamp, username, role, action, module, details) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.timestamp, item.username, item.role, item.action, item.module, item.details]);
      }
    }
  }

  // Helper SQL Execution wraps (SQLite & MySQL compatible)
  private static async queryAll(sql: string, params: any[] = []): Promise<any[]> {
    if (isMySQL && mysqlPool) {
      try {
        const [rows] = await mysqlPool.query(sql, params);
        return rows;
      } catch (err) {
        return [];
      }
    } else if (sqliteDB) {
      return new Promise((resolve) => {
        sqliteDB.all(sql, params, (err: any, rows: any) => {
          if (err) resolve([]);
          else resolve(rows || []);
        });
      });
    }
    return [];
  }

  private static async run(sql: string, params: any[] = []): Promise<any> {
    if (isMySQL && mysqlPool) {
      try {
        const [result] = await mysqlPool.query(sql, params);
        return result;
      } catch (err) {
        return null;
      }
    } else if (sqliteDB) {
      return new Promise((resolve) => {
        sqliteDB.run(sql, params, function(this: any, err: any) {
          if (err) resolve(null);
          else resolve({ lastID: this?.lastID, changes: this?.changes });
        });
      });
    }
    return null;
  }

  // --- Audit & Error Logging Helper ---
  public static logAction(
    username: string, 
    role: string, 
    action: string, 
    module: string, 
    details: string,
    meta?: Partial<AuditLog>
  ): AuditLog {
    const id = `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const timestamp = new Date().toISOString();
    
    // Dynamically resolve authentic role so admin is always recorded with Admin role
    const effectiveUsername = username || 'system';
    let resolvedRole = role || 'System';
    if (effectiveUsername.toLowerCase() === 'admin') {
      resolvedRole = 'Admin';
    } else if (effectiveUsername !== 'system') {
      const users = cachedState.users || [];
      const userMatch = users.find(u => u.username.toLowerCase() === effectiveUsername.toLowerCase());
      if (userMatch) {
        const roles = cachedState.roles || [];
        const roleMatch = roles.find(r => r.id === userMatch.roleId);
        if (roleMatch) {
          resolvedRole = roleMatch.name;
        }
      }
    }

    const newLog: AuditLog = { 
      id, 
      timestamp, 
      username: effectiveUsername, 
      role: resolvedRole, 
      action, 
      module, 
      details,
      level: meta?.level || 'info',
      errorCode: meta?.errorCode,
      errorReason: meta?.errorReason,
      stack: meta?.stack,
      endpoint: meta?.endpoint,
      status: meta?.status || (meta?.level === 'error' || meta?.level === 'critical' ? 'failed' : 'success'),
      resolution: meta?.resolution
    };
    cachedState.audit_logs.unshift(newLog); // cache
    persistJsonDebounced();
    
    // SQL background persistence
    this.run(`INSERT INTO audit_logs (id, timestamp, username, role, action, module, details) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, timestamp, newLog.username, newLog.role, action, module, details]).catch(() => {});

    return newLog;
  }

  public static logError(
    usernameOrObj: string | {
      username?: string;
      role?: string;
      action: string;
      module: string;
      errorReason: string;
      details?: string;
      errorCode?: string;
      stack?: string;
      endpoint?: string;
      resolution?: string;
      level?: 'warning' | 'error' | 'critical';
    },
    role?: string,
    action?: string,
    module?: string,
    errorReason?: string,
    details?: string,
    extra?: {
      errorCode?: string;
      stack?: string;
      endpoint?: string;
      resolution?: string;
      level?: 'warning' | 'error' | 'critical';
    }
  ): AuditLog {
    if (typeof usernameOrObj === 'object' && usernameOrObj !== null) {
      const obj = usernameOrObj;
      return this.logAction(
        obj.username || 'system',
        obj.role || 'System',
        obj.action,
        obj.module,
        obj.details || obj.errorReason,
        {
          level: obj.level || 'error',
          errorCode: obj.errorCode || 'ERR_SYSTEM_EXCEPTION',
          errorReason: obj.errorReason,
          stack: obj.stack,
          endpoint: obj.endpoint,
          status: 'failed',
          resolution: obj.resolution
        }
      );
    }

    return this.logAction(
      (usernameOrObj as string) || 'system',
      role || 'System',
      action || 'System Error',
      module || 'Core',
      details || errorReason || 'System Exception',
      {
        level: extra?.level || 'error',
        errorCode: extra?.errorCode || 'ERR_SYSTEM_EXCEPTION',
        errorReason: errorReason || 'An error occurred',
        stack: extra?.stack,
        endpoint: extra?.endpoint,
        status: 'failed',
        resolution: extra?.resolution
      }
    );
  }

  // --- Users DB Access ---
  public static getUsers() {
    return cachedState.users;
  }

  public static saveUsers(users: Array<User & { passwordHash: string }>) {
    cachedState.users = users;
    persistJsonSync();
    this.run('DELETE FROM users').then(() => {
      for (const item of users) {
        this.run(`INSERT INTO users (id, username, roleId, status, createdAt, passwordHash) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.username, item.roleId, item.status, item.createdAt, item.passwordHash]);
      }
    }).catch(() => {});
  }

  // --- Roles DB Access ---
  public static getRoles() {
    return cachedState.roles;
  }

  public static saveRoles(roles: Role[]) {
    cachedState.roles = roles;
    persistJsonSync();
    this.run('DELETE FROM roles').then(() => {
      for (const item of roles) {
        this.run(`INSERT INTO roles (id, name, description, privileges) VALUES (?, ?, ?, ?)`, 
          [item.id, item.name, item.description, JSON.stringify(item.privileges)]);
      }
    }).catch(() => {});
  }

  // --- Vehicles DB Access ---
  public static getVehicles() {
    return cachedState.vehicles;
  }

  public static saveVehicles(vehicles: Vehicle[]) {
    cachedState.vehicles = vehicles;
    persistJsonSync();
    this.run('DELETE FROM vehicles').then(() => {
      for (const item of vehicles) {
        this.run(`INSERT INTO vehicles (id, vehicleNumber, rfidTag, vehicleType, tareWeight, defaultCustomerId, defaultMaterialId, defaultTransporterId, defaultDriverId, defaultSource, defaultDestination, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.vehicleNumber, item.rfidTag, item.vehicleType, item.tareWeight, item.defaultCustomerId || null, item.defaultMaterialId || null, item.defaultTransporterId || null, item.defaultDriverId || null, item.defaultSource || null, item.defaultDestination || null, item.status]);
      }
    }).catch(() => {});
  }

  // --- Customers DB Access ---
  public static getCustomers() {
    return cachedState.customers;
  }

  public static saveCustomers(customers: Customer[]) {
    cachedState.customers = customers.map(c => ({
      ...c,
      companyType: c.companyType || 'Customer'
    }));
    persistJsonSync();
    this.run('DELETE FROM customers').then(() => {
      for (const item of cachedState.customers) {
        this.run(`INSERT INTO customers (id, customerCode, customerName, companyType, address, contactPerson, phone, email, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.customerCode, item.customerName, item.companyType || 'Customer', item.address, item.contactPerson, item.phone, item.email, item.status]);
      }
    }).catch(() => {});
  }

  // --- Materials DB Access ---
  public static getMaterials() {
    return cachedState.materials;
  }

  public static saveMaterials(materials: Material[]) {
    cachedState.materials = materials;
    persistJsonSync();
    this.run('DELETE FROM materials').then(() => {
      for (const item of materials) {
        this.run(`INSERT INTO materials (id, materialCode, materialName, unit, description, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.materialCode, item.materialName, item.unit, item.description, item.status]);
      }
    }).catch(() => {});
  }

  // --- Transporters DB Access ---
  public static getTransporters() {
    return cachedState.transporters;
  }

  public static saveTransporters(transporters: Transporter[]) {
    cachedState.transporters = transporters;
    persistJsonSync();
    this.run('DELETE FROM transporters').then(() => {
      for (const item of transporters) {
        this.run(`INSERT INTO transporters (id, transporterCode, transporterName, phone, email, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.transporterCode, item.transporterName, item.phone, item.email, item.status]);
      }
    }).catch(() => {});
  }

  // --- Drivers DB Access ---
  public static getDrivers() {
    return cachedState.drivers;
  }

  public static saveDrivers(drivers: Driver[]) {
    cachedState.drivers = drivers;
    persistJsonSync();
    this.run('DELETE FROM drivers').then(() => {
      for (const item of drivers) {
        this.run(`INSERT INTO drivers (id, driverName, mobileNumber, licenseNumber, transporterName, status) VALUES (?, ?, ?, ?, ?, ?)`, 
          [item.id, item.driverName, item.mobileNumber, item.licenseNumber, item.transporterName, item.status]);
      }
    }).catch(() => {});
  }

  // --- Sources DB Access ---
  public static getSources() {
    return cachedState.sources;
  }

  public static saveSources(sources: Source[]) {
    cachedState.sources = sources;
    persistJsonSync();
    this.run('DELETE FROM sources').then(() => {
      for (const item of sources) {
        this.run(`INSERT INTO sources (id, sourceCode, sourceName, location, contactPerson, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.sourceCode, item.sourceName, item.location || null, item.contactPerson || null, item.phone || null, item.status]);
      }
    }).catch(() => {});
  }

  // --- Destinations DB Access ---
  public static getDestinations() {
    return cachedState.destinations;
  }

  public static saveDestinations(destinations: Destination[]) {
    cachedState.destinations = destinations;
    persistJsonSync();
    this.run('DELETE FROM destinations').then(() => {
      for (const item of destinations) {
        this.run(`INSERT INTO destinations (id, destinationCode, destinationName, location, contactPerson, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.destinationCode, item.destinationName, item.location || null, item.contactPerson || null, item.phone || null, item.status]);
      }
    }).catch(() => {});
  }

  // --- Contracts DB Access & Dynamic Real-Time Consumption Engine ---
  public static recalculateContractConsumption(contractId?: string) {
    const contracts = cachedState.contracts || [];
    const txs = cachedState.weighment_transactions || [];

    const targetContracts = contractId 
      ? contracts.filter(c => c.id === contractId || c.contractCode.toLowerCase() === contractId.toLowerCase()) 
      : contracts;

    for (const contract of targetContracts) {
      if (!Array.isArray(contract.materials)) {
        contract.materials = [];
        continue;
      }

      // Find all completed non-cancelled transactions linking to this contract
      const contractTxs = txs.filter(t => 
        !t.isCancelled &&
        t.status === 'Completed' &&
        (
          t.contractId === contract.id ||
          (t.contractCode && t.contractCode.toLowerCase() === contract.contractCode.toLowerCase())
        )
      );

      for (const mat of contract.materials) {
        const matTxs = contractTxs.filter(t => {
          const tMat = (t.materialName || '').toLowerCase().trim();
          const cMat = (mat.materialName || '').toLowerCase().trim();
          const cCode = (mat.materialCode || '').toLowerCase().trim();
          return tMat === cMat || (cCode && (tMat.includes(cCode) || cMat.includes(tMat)));
        });

        const totalConsumed = matTxs.reduce((sum, t) => sum + this.convertKgToUnit(t.netWeight || 0, mat.unit), 0);
        mat.consumedQty = Number(totalConsumed.toFixed(2));
        mat.remainQty = Math.max(0, Number((Number(mat.orderQty) - mat.consumedQty).toFixed(2)));
      }

      contract.totalOrderQty = Number(contract.materials.reduce((s, m) => s + (Number(m.orderQty) || 0), 0).toFixed(2));
      contract.totalConsumedQty = Number(contract.materials.reduce((s, m) => s + (Number(m.consumedQty) || 0), 0).toFixed(2));
      contract.totalRemainQty = Math.max(0, Number((contract.totalOrderQty - contract.totalConsumedQty).toFixed(2)));

      // Auto update status if fully consumed
      if (contract.totalRemainQty === 0 && contract.totalOrderQty > 0 && contract.status === 'Active') {
        contract.status = 'Completed';
      }
    }
  }

  public static convertKgToUnit(kg: number, unit: string): number {
    const u = (unit || '').toLowerCase().trim();
    if (u === 'mt' || u === 'tons' || u === 'ton' || u === 't') {
      return Number((kg / 1000).toFixed(3));
    }
    if (u === 'bags' || u === 'bag') {
      return Math.round(kg / 50); // standard 50kg bag
    }
    return Number(kg.toFixed(2));
  }

  public static getContracts(): Contract[] {
    this.recalculateContractConsumption();
    return cachedState.contracts || [];
  }

  public static getContractById(idOrCode: string): Contract | undefined {
    this.recalculateContractConsumption(idOrCode);
    const contracts = cachedState.contracts || [];
    return contracts.find(c => c.id === idOrCode || c.contractCode.toLowerCase() === idOrCode.toLowerCase());
  }

  public static saveContracts(contracts: Contract[]) {
    cachedState.contracts = contracts;
    this.recalculateContractConsumption();
    persistJsonSync();
  }

  public static addContract(contractData: Partial<Contract>): Contract {
    const contracts = cachedState.contracts || [];
    const id = contractData.id || `cnt_${Date.now()}`;
    const now = new Date().toISOString();

    const materials: ContractMaterial[] = (contractData.materials || []).map(m => {
      const orderQty = Number(m.orderQty) || 0;
      const consumedQty = Number(m.consumedQty) || 0;
      return {
        materialId: m.materialId || '',
        materialCode: m.materialCode || '',
        materialName: m.materialName || '',
        unit: m.unit || 'MT',
        orderQty,
        consumedQty,
        remainQty: Math.max(0, Number((orderQty - consumedQty).toFixed(2))),
        unitPrice: m.unitPrice ? Number(m.unitPrice) : undefined
      };
    });

    const totalOrderQty = Number(materials.reduce((s, m) => s + m.orderQty, 0).toFixed(2));
    const totalConsumedQty = Number(materials.reduce((s, m) => s + m.consumedQty, 0).toFixed(2));
    const totalRemainQty = Math.max(0, Number((totalOrderQty - totalConsumedQty).toFixed(2)));

    const newContract: Contract = {
      id,
      contractCode: (contractData.contractCode || `CNT-${Date.now()}`).toUpperCase().trim(),
      contractTitle: contractData.contractTitle || 'Contract Agreement',
      contractType: contractData.contractType || 'Sales',
      companyId: contractData.companyId || '',
      companyName: contractData.companyName || '',
      companyType: contractData.companyType || (contractData.contractType === 'Purchase' ? 'Supplier' : 'Customer'),
      startDate: contractData.startDate || now.slice(0, 10),
      endDate: contractData.endDate || new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
      status: contractData.status || 'Active',
      materials,
      totalOrderQty,
      totalConsumedQty,
      totalRemainQty,
      remarks: contractData.remarks || '',
      createdAt: now,
      updatedAt: now
    };

    contracts.push(newContract);
    this.saveContracts(contracts);
    return newContract;
  }

  public static updateContract(id: string, updates: Partial<Contract>): Contract | undefined {
    const contracts = cachedState.contracts || [];
    const idx = contracts.findIndex(c => c.id === id || c.contractCode.toLowerCase() === id.toLowerCase());
    if (idx === -1) return undefined;

    const current = contracts[idx];
    const materials: ContractMaterial[] = updates.materials 
      ? updates.materials.map(m => {
          const orderQty = Number(m.orderQty) || 0;
          const consumedQty = Number(m.consumedQty) || 0;
          return {
            materialId: m.materialId || '',
            materialCode: m.materialCode || '',
            materialName: m.materialName || '',
            unit: m.unit || 'MT',
            orderQty,
            consumedQty,
            remainQty: Math.max(0, Number((orderQty - consumedQty).toFixed(2))),
            unitPrice: m.unitPrice ? Number(m.unitPrice) : undefined
          };
        })
      : current.materials;

    const totalOrderQty = Number(materials.reduce((s, m) => s + m.orderQty, 0).toFixed(2));
    const totalConsumedQty = Number(materials.reduce((s, m) => s + m.consumedQty, 0).toFixed(2));
    const totalRemainQty = Math.max(0, Number((totalOrderQty - totalConsumedQty).toFixed(2)));

    const updated: Contract = {
      ...current,
      ...updates,
      id: current.id, // Immutable ID
      materials,
      totalOrderQty,
      totalConsumedQty,
      totalRemainQty,
      updatedAt: new Date().toISOString()
    };

    contracts[idx] = updated;
    this.saveContracts(contracts);
    return updated;
  }

  public static deleteContract(id: string): boolean {
    const contracts = cachedState.contracts || [];
    const initialLen = contracts.length;
    cachedState.contracts = contracts.filter(c => c.id !== id && c.contractCode.toLowerCase() !== id.toLowerCase());
    if (cachedState.contracts.length !== initialLen) {
      persistJsonSync();
      return true;
    }
    return false;
  }

  public static getContractTransactions(contractIdOrCode: string): WeighmentTransaction[] {
    const txs = cachedState.weighment_transactions || [];
    const contract = this.getContractById(contractIdOrCode);
    const targetCode = contract ? contract.contractCode.toLowerCase() : contractIdOrCode.toLowerCase();
    const targetId = contract ? contract.id : contractIdOrCode;

    return txs.filter(t => 
      t.contractId === targetId ||
      (t.contractCode && t.contractCode.toLowerCase() === targetCode)
    );
  }

  // --- Weighment Transactions DB Access ---
  public static getTransactions() {
    return cachedState.weighment_transactions;
  }

  public static saveTransactions(txs: WeighmentTransaction[]) {
    cachedState.weighment_transactions = txs;
    this.recalculateContractConsumption();
    persistJsonSync();
    this.run('DELETE FROM weighment_transactions').then(() => {
      for (const item of txs) {
        this.run(`INSERT INTO weighment_transactions (id, transactionNo, vehicleNumber, rfidTag, customerName, materialName, transporterName, driverName, processType, weighingProcess, firstWeight, secondWeight, netWeight, firstWeightTime, secondWeightTime, status, operatorName, remarks, entryImagePath, exitImagePath, isCancelled, cancelReason, source, destination, udf1, udf2, udf3, udf4, udf5, udf6, udf7, contractId, contractCode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
          [item.id, item.transactionNo, item.vehicleNumber, item.rfidTag || null, item.customerName, item.materialName, item.transporterName, item.driverName, item.processType, item.weighingProcess || item.processType || 'Standard', item.firstWeight, item.secondWeight || null, item.netWeight, item.firstWeightTime, item.secondWeightTime || null, item.status, item.operatorName, item.remarks || null, item.entryImagePath || null, item.exitImagePath || null, item.isCancelled ? 1 : 0, item.cancelReason || null, item.source || null, item.destination || null, item.udf1 || null, item.udf2 || null, item.udf3 || null, item.udf4 || null, item.udf5 || null, item.udf6 || null, item.udf7 || null, item.contractId || null, item.contractCode || null]);
      }
    }).catch(() => {});
  }

  // --- Weighing Controller settings ---
  public static getControllerSettings() {
    return cachedState.weighing_controller_settings;
  }

  public static saveControllerSettings(settings: WeighingControllerSettings) {
    cachedState.weighing_controller_settings = settings;
    persistJsonSync();
    this.run('DELETE FROM weighing_controller_settings').then(() => {
      this.run(`INSERT INTO weighing_controller_settings (id, ipAddress, portNumber, connectionType, timeout, status, comPort, baudRate, dataBits, parity, stopBits, parsingMode, packetLength, weightStart, weightLength, statusPosition, stableChar, unstableChar) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
        [
          'ctrl_1', 
          settings.ipAddress, 
          settings.portNumber, 
          settings.connectionType, 
          settings.timeout, 
          settings.status,
          settings.comPort || 'COM1',
          settings.baudRate || 9600,
          settings.dataBits || 8,
          settings.parity || 'None',
          settings.stopBits || 1,
          settings.parsingMode || 'Auto',
          settings.packetLength || 18,
          settings.weightStart || 1,
          settings.weightLength || 6,
          settings.statusPosition || 15,
          settings.stableChar || 'S',
          settings.unstableChar || 'M'
        ]);
    }).catch(() => {});
  }

  // --- System Settings ---
  public static getSystemSettings() {
    return cachedState.system_settings;
  }

  public static async syncSystemSettingsToSQL() {
    const s = cachedState.system_settings;
    try {
      await this.run('DELETE FROM system_settings');
      await this.run(
        `INSERT INTO system_settings (
          id, companyName, weighbridgeName, ticketTitle, ticketFooter,
          showRfid, showDriver, showTransporter, showCctv, accentColor,
          logoUrl, showLogo, logoPosition, logoHeight, showLogoOnThermal,
          udfConfigs, printFormat, weighingProcesses, emailSettings, whatsappSettings
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'sys_1',
          s.companyName,
          s.weighbridgeName,
          s.ticketTitle || null,
          s.ticketFooter || null,
          s.showRfid ? 1 : 0,
          s.showDriver ? 1 : 0,
          s.showTransporter ? 1 : 0,
          s.showCctv ? 1 : 0,
          s.accentColor || 'orange',
          s.logoUrl || null,
          s.showLogo ? 1 : 0,
          s.logoPosition || 'left',
          s.logoHeight || 62,
          s.showLogoOnThermal ? 1 : 0,
          JSON.stringify(s.udfConfigs || []),
          JSON.stringify(s.printFormat || {}),
          JSON.stringify(s.weighingProcesses || DEFAULT_WEIGHING_PROCESSES),
          JSON.stringify(s.emailSettings || DEFAULT_EMAIL_SETTINGS),
          JSON.stringify(s.whatsappSettings || DEFAULT_WHATSAPP_SETTINGS)
        ]
      );
    } catch {
      try {
        await this.run(
          `INSERT INTO system_settings (id, companyName, weighbridgeName, ticketTitle, ticketFooter, showRfid, showDriver, showTransporter, showCctv, accentColor, udfConfigs, printFormat, weighingProcesses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'sys_1',
            s.companyName,
            s.weighbridgeName,
            s.ticketTitle || null,
            s.ticketFooter || null,
            s.showRfid ? 1 : 0,
            s.showDriver ? 1 : 0,
            s.showTransporter ? 1 : 0,
            s.showCctv ? 1 : 0,
            s.accentColor || 'orange',
            JSON.stringify(s.udfConfigs || []),
            JSON.stringify(s.printFormat || {}),
            JSON.stringify(s.weighingProcesses || DEFAULT_WEIGHING_PROCESSES)
          ]
        );
      } catch {}
    }
  }

  public static saveSystemSettings(settings: SystemSettings) {
    let masterFieldsConfig = settings.masterFieldsConfig || cachedState.system_settings.masterFieldsConfig || DEFAULT_MASTER_FIELDS_CONFIG;
    
    // Ensure two-way synchronization between individual flags and masterFieldsConfig
    if (settings.masterFieldsConfig && Array.isArray(settings.masterFieldsConfig)) {
      masterFieldsConfig = settings.masterFieldsConfig;
    } else {
      masterFieldsConfig = masterFieldsConfig.map(m => {
        let enabled = m.enabled;
        if (m.id === 'transporter' && settings.showTransporter !== undefined) enabled = settings.showTransporter;
        if (m.id === 'driver' && settings.showDriver !== undefined) enabled = settings.showDriver;
        if (m.id === 'destination' && settings.showDestination !== undefined) enabled = settings.showDestination;
        if (m.id === 'source' && settings.showSource !== undefined) enabled = settings.showSource;
        if (m.id === 'contract' && settings.showContract !== undefined) enabled = settings.showContract;
        return { ...m, enabled };
      });
    }

    const showTransporter = masterFieldsConfig.find(m => m.id === 'transporter')?.enabled ?? (settings.showTransporter ?? cachedState.system_settings.showTransporter);
    const showDriver = masterFieldsConfig.find(m => m.id === 'driver')?.enabled ?? (settings.showDriver ?? cachedState.system_settings.showDriver);
    const showDestination = masterFieldsConfig.find(m => m.id === 'destination')?.enabled ?? (settings.showDestination ?? cachedState.system_settings.showDestination);
    const showSource = masterFieldsConfig.find(m => m.id === 'source')?.enabled ?? (settings.showSource ?? cachedState.system_settings.showSource);
    const showContract = masterFieldsConfig.find(m => m.id === 'contract')?.enabled ?? (settings.showContract ?? cachedState.system_settings.showContract);

    cachedState.system_settings = {
      ...cachedState.system_settings,
      ...settings,
      masterFieldsConfig,
      showTransporter,
      showDriver,
      showDestination,
      showSource,
      showContract,
      emailSettings: settings.emailSettings 
        ? { ...cachedState.system_settings.emailSettings, ...settings.emailSettings }
        : cachedState.system_settings.emailSettings || DEFAULT_EMAIL_SETTINGS,
      whatsappSettings: settings.whatsappSettings
        ? { ...cachedState.system_settings.whatsappSettings, ...settings.whatsappSettings }
        : cachedState.system_settings.whatsappSettings || DEFAULT_WHATSAPP_SETTINGS,
      apiIntegration: settings.apiIntegration
        ? { ...cachedState.system_settings.apiIntegration, ...settings.apiIntegration }
        : cachedState.system_settings.apiIntegration || DEFAULT_API_INTEGRATION_SETTINGS
    };
    persistJsonSync();
    this.syncSystemSettingsToSQL().catch(() => {});
  }

  // --- CCTV Camera Settings ---
  public static getCCTVSettings(): CCTVSettings {
    return cachedState.cctv_settings || DEFAULT_STATE.cctv_settings;
  }

  public static saveCCTVSettings(settings: CCTVSettings) {
    cachedState.cctv_settings = settings;
    persistJsonSync();
  }

  // --- Email Settings & Logs ---
  public static getEmailSettings() {
    return cachedState.system_settings.emailSettings || DEFAULT_EMAIL_SETTINGS;
  }

  public static saveEmailSettings(emailSettings: any) {
    cachedState.system_settings.emailSettings = {
      ...(cachedState.system_settings.emailSettings || DEFAULT_EMAIL_SETTINGS),
      ...emailSettings
    };
    persistJsonSync();
    this.syncSystemSettingsToSQL().catch(() => {});
  }

  // --- WhatsApp Settings ---
  public static getWhatsAppSettings(): WhatsAppSettings {
    return cachedState.system_settings.whatsappSettings || DEFAULT_WHATSAPP_SETTINGS;
  }

  public static saveWhatsAppSettings(whatsappSettings: Partial<WhatsAppSettings>) {
    cachedState.system_settings.whatsappSettings = {
      ...(cachedState.system_settings.whatsappSettings || DEFAULT_WHATSAPP_SETTINGS),
      ...whatsappSettings
    };
    persistJsonSync();
    this.syncSystemSettingsToSQL().catch(() => {});
  }

  public static getEmailLogs(): EmailDispatchLog[] {
    return cachedState.email_logs || [];
  }

  public static addEmailLog(log: EmailDispatchLog) {
    if (!cachedState.email_logs) cachedState.email_logs = [];
    cachedState.email_logs.unshift(log);
    if (cachedState.email_logs.length > 500) {
      cachedState.email_logs = cachedState.email_logs.slice(0, 500);
    }
    persistJsonSync();
  }

  // --- Audit Logs ---
  public static getAuditLogs(): AuditLog[] {
    return cachedState.audit_logs || [];
  }

  // --- API Integration Settings & Logs ---
  public static getApiIntegrationSettings(): ApiIntegrationSettings {
    const defaultSettings = DEFAULT_API_INTEGRATION_SETTINGS;
    const current = cachedState.system_settings?.apiIntegration;
    if (!current) return defaultSettings;
    
    // Ensure all field mappings are populated even if older saved state had fewer
    const currentMappings = current.fieldMappings || [];
    const mergedMappings = DEFAULT_API_FIELD_MAPPINGS.map(def => {
      const existing = currentMappings.find(m => m.sourceField === def.sourceField);
      return existing ? existing : def;
    });

    return {
      ...defaultSettings,
      ...current,
      fieldMappings: mergedMappings,
      customHeaders: current.customHeaders || defaultSettings.customHeaders,
      staticFields: current.staticFields || defaultSettings.staticFields
    };
  }

  public static saveApiIntegrationSettings(settings: Partial<ApiIntegrationSettings>): ApiIntegrationSettings {
    const current = this.getApiIntegrationSettings();
    const updated: ApiIntegrationSettings = {
      ...current,
      ...settings,
      fieldMappings: settings.fieldMappings || current.fieldMappings,
      customHeaders: settings.customHeaders || current.customHeaders,
      staticFields: settings.staticFields || current.staticFields
    };

    if (!cachedState.system_settings) {
      cachedState.system_settings = DEFAULT_STATE.system_settings;
    }
    cachedState.system_settings.apiIntegration = updated;
    persistJsonSync();
    this.syncSystemSettingsToSQL().catch(() => {});
    return updated;
  }

  public static getApiIntegrationLogs(): ApiIntegrationLog[] {
    return cachedState.api_integration_logs || [];
  }

  public static addApiIntegrationLog(log: ApiIntegrationLog) {
    if (!cachedState.api_integration_logs) cachedState.api_integration_logs = [];
    cachedState.api_integration_logs.unshift(log);
    if (cachedState.api_integration_logs.length > 500) {
      cachedState.api_integration_logs = cachedState.api_integration_logs.slice(0, 500);
    }
    persistJsonSync();
  }

  public static clearApiIntegrationLogs() {
    cachedState.api_integration_logs = [];
    persistJsonSync();
  }

  public static updateTransactionApiStatus(txIdOrNo: string, status: 'pushed' | 'failed' | 'skipped', error?: string) {
    const txs = cachedState.weighment_transactions || [];
    const tx = txs.find(t => t.id === txIdOrNo || t.transactionNo === txIdOrNo);
    if (tx) {
      tx.apiPushStatus = status;
      tx.apiPushTime = new Date().toISOString();
      if (error) {
        tx.apiPushError = error;
      } else {
        delete tx.apiPushError;
      }
      persistJsonSync();
    }
  }
}
