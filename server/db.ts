import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { 
  User, Role, Vehicle, Customer, Material, Transporter, Driver, 
  WeighmentTransaction, WeighingControllerSettings, SystemSettings, AuditLog, UserRole
} from '../src/types';

const DATA_DIR = path.join(process.cwd(), 'data');

// Password hashing helper
const PASSWORD_SALT = 'weighbridge_salt_2026';
export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + PASSWORD_SALT).digest('hex');
}

// Ensure database directory exists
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
  weighment_transactions: WeighmentTransaction[];
  weighing_controller_settings: WeighingControllerSettings;
  system_settings: SystemSettings;
  audit_logs: AuditLog[];
}

const DEFAULT_STATE: DBState = {
  roles: [
    {
      id: 'r_admin',
      name: 'Admin',
      description: 'System administrator with full system controls and privilege assignments',
      privileges: [
        'view_dashboard', 'manage_vehicles', 'manage_customers', 'manage_materials',
        'manage_transporters', 'manage_drivers', 'create_transaction', 'edit_transaction',
        'delete_transaction', 'view_reports', 'export_reports', 'change_settings', 'manage_users'
      ]
    },
    {
      id: 'r_supervisor',
      name: 'Supervisor',
      description: 'Supervises operations, manages master data, views reports, and can edit transactions',
      privileges: [
        'view_dashboard', 'manage_vehicles', 'manage_customers', 'manage_materials',
        'manage_transporters', 'manage_drivers', 'create_transaction', 'edit_transaction',
        'view_reports', 'export_reports'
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
    { id: 'v1', vehicleNumber: 'MH-12-PQ-9876', rfidTag: 'RFID001', vehicleType: '10-Wheeler Truck', tareWeight: 8500, defaultCustomerId: 'c1', defaultMaterialId: 'm1', defaultTransporterId: 't1', defaultDriverId: 'd1', status: 'Active' },
    { id: 'v2', vehicleNumber: 'MH-14-XY-5544', rfidTag: 'RFID002', vehicleType: '12-Wheeler Tipper', tareWeight: 11200, defaultCustomerId: 'c2', defaultMaterialId: 'm2', defaultTransporterId: 't2', defaultDriverId: 'd2', status: 'Active' },
    { id: 'v3', vehicleNumber: 'KA-03-MN-1212', rfidTag: 'RFID003', vehicleType: '6-Wheeler Dumper', tareWeight: 6200, defaultCustomerId: 'c1', defaultMaterialId: 'm3', defaultTransporterId: 't1', defaultDriverId: 'd3', status: 'Active' },
    { id: 'v4', vehicleNumber: 'DL-01-AB-1234', rfidTag: 'RFID004', vehicleType: '18-Wheeler Trailer', tareWeight: 14500, status: 'Active' }
  ],
  customers: [
    { id: 'c1', customerCode: 'CUST-001', customerName: 'UltraTech Cement Ltd', address: 'Plot 45, Industrial Zone, Pune', contactPerson: 'Ramesh Kumar', phone: '9876543210', email: 'ramesh@ultratech.com', status: 'Active' },
    { id: 'c2', customerCode: 'CUST-002', customerName: 'Tata Steel Works', address: 'Gate No. 3, Sector 12, Jamshedpur', contactPerson: 'Sanjay Dutt', phone: '8765432109', email: 'sanjay.d@tatasteel.com', status: 'Active' },
    { id: 'c3', customerCode: 'CUST-003', customerName: 'JSW Steel Energy', address: 'Vasco, South Goa', contactPerson: 'Amitabh Sen', phone: '7654321098', email: 'amitabh@jsw.in', status: 'Active' }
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
      firstWeight: 24500,
      secondWeight: 8500,
      netWeight: 16000,
      firstWeightTime: '2026-07-06T09:15:00.000Z',
      secondWeightTime: '2026-07-06T10:30:00.000Z',
      status: 'Completed',
      operatorName: 'operator',
      remarks: 'Delivered in full',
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
      firstWeight: 32400, // Loaded weight
      netWeight: 21200, // Net weight based on stored tare (32400 - 11200)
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
    status: 'Connected'
  },
  system_settings: {
    companyName: 'Apex Cement & Minerals Corp',
    weighbridgeName: 'Weighbridge Gate No. 1'
  },
  audit_logs: [
    { id: 'log_1', timestamp: '2026-07-06T09:00:00.000Z', username: 'admin', role: 'Admin', action: 'System Init', module: 'System', details: 'Weighbridge Database Initialized successfully.' },
    { id: 'log_2', timestamp: '2026-07-06T09:15:00.000Z', username: 'operator', role: 'Operator', action: 'Weighment First Weight', module: 'Weighment', details: 'First weight (24500 kg) captured for MH-12-PQ-9876.' },
    { id: 'log_3', timestamp: '2026-07-06T10:30:00.000Z', username: 'operator', role: 'Operator', action: 'Weighment Second Weight', module: 'Weighment', details: 'Completed transaction WB-20260706-001 with net weight 16000 kg.' }
  ]
};

// JSON database file paths
const getFilePath = (table: string) => path.join(DATA_DIR, `${table}.json`);

export class DB {
  private static loadTable<T>(table: keyof DBState, defaultValue: T): T {
    const file = getFilePath(table);
    if (!fs.existsSync(file)) {
      this.saveTable(table, defaultValue);
      return defaultValue;
    }
    try {
      const data = fs.readFileSync(file, 'utf8');
      return JSON.parse(data);
    } catch (e) {
      console.error(`Error reading database table: ${table}. Resetting to default.`, e);
      this.saveTable(table, defaultValue);
      return defaultValue;
    }
  }

  private static saveTable<T>(table: keyof DBState, data: T): void {
    const file = getFilePath(table);
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  }

  // --- Initialize Database ---
  public static init(): void {
    console.log('Initializing JSON Database...');
    this.loadTable('roles', DEFAULT_STATE.roles);
    this.loadTable('users', DEFAULT_STATE.users);
    this.loadTable('vehicles', DEFAULT_STATE.vehicles);
    this.loadTable('customers', DEFAULT_STATE.customers);
    this.loadTable('materials', DEFAULT_STATE.materials);
    this.loadTable('transporters', DEFAULT_STATE.transporters);
    this.loadTable('drivers', DEFAULT_STATE.drivers);
    this.loadTable('weighment_transactions', DEFAULT_STATE.weighment_transactions);
    this.loadTable('weighing_controller_settings', DEFAULT_STATE.weighing_controller_settings);
    this.loadTable('system_settings', DEFAULT_STATE.system_settings);
    this.loadTable('audit_logs', DEFAULT_STATE.audit_logs);
    console.log('JSON Database Seeded Successfully.');
  }

  // --- Audit Logging helper ---
  public static logAction(username: string, role: string, action: string, module: string, details: string): void {
    const logs = this.loadTable<AuditLog[]>('audit_logs', []);
    const newLog: AuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toISOString(),
      username,
      role,
      action,
      module,
      details
    };
    logs.unshift(newLog); // Put latest logs first
    this.saveTable('audit_logs', logs);
  }

  // --- Users DB Access ---
  public static getUsers() {
    return this.loadTable<Array<User & { passwordHash: string }>>('users', []);
  }

  public static saveUsers(users: Array<User & { passwordHash: string }>) {
    this.saveTable('users', users);
  }

  // --- Roles DB Access ---
  public static getRoles() {
    return this.loadTable<Role[]>('roles', []);
  }

  public static saveRoles(roles: Role[]) {
    this.saveTable('roles', roles);
  }

  // --- Vehicles DB Access ---
  public static getVehicles() {
    return this.loadTable<Vehicle[]>('vehicles', []);
  }

  public static saveVehicles(vehicles: Vehicle[]) {
    this.saveTable('vehicles', vehicles);
  }

  // --- Customers DB Access ---
  public static getCustomers() {
    return this.loadTable<Customer[]>('customers', []);
  }

  public static saveCustomers(customers: Customer[]) {
    this.saveTable('customers', customers);
  }

  // --- Materials DB Access ---
  public static getMaterials() {
    return this.loadTable<Material[]>('materials', []);
  }

  public static saveMaterials(materials: Material[]) {
    this.saveTable('materials', materials);
  }

  // --- Transporters DB Access ---
  public static getTransporters() {
    return this.loadTable<Transporter[]>('transporters', []);
  }

  public static saveTransporters(transporters: Transporter[]) {
    this.saveTable('transporters', transporters);
  }

  // --- Drivers DB Access ---
  public static getDrivers() {
    return this.loadTable<Driver[]>('drivers', []);
  }

  public static saveDrivers(drivers: Driver[]) {
    this.saveTable('drivers', drivers);
  }

  // --- Weighment Transactions DB Access ---
  public static getTransactions() {
    return this.loadTable<WeighmentTransaction[]>('weighment_transactions', []);
  }

  public static saveTransactions(txs: WeighmentTransaction[]) {
    this.saveTable('weighment_transactions', txs);
  }

  // --- Weighing Controller settings ---
  public static getControllerSettings() {
    return this.loadTable<WeighingControllerSettings>('weighing_controller_settings', DEFAULT_STATE.weighing_controller_settings);
  }

  public static saveControllerSettings(settings: WeighingControllerSettings) {
    this.saveTable('weighing_controller_settings', settings);
  }

  // --- System Settings ---
  public static getSystemSettings() {
    return this.loadTable<SystemSettings>('system_settings', DEFAULT_STATE.system_settings);
  }

  public static saveSystemSettings(settings: SystemSettings) {
    this.saveTable('system_settings', settings);
  }

  // --- Audit Logs ---
  public static getAuditLogs() {
    return this.loadTable<AuditLog[]>('audit_logs', []);
  }
}
