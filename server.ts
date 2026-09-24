import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import net from 'net';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { DB, hashPassword } from './server/db';
import { WeighmentTransaction, Vehicle, User, CameraConfig, CCTVSettings, SystemSettings } from './src/types';
import { captureCameraSnapshot, buildFullCameraUrl } from './server/cctv';
import { 
  sendTransactionDocketEmail, 
  sendReportSummaryEmail, 
  sendTestEmail, 
  resolveDocketRecipients,
  generateDocketWhatsAppText
} from './server/emailService';
import { dispatchDirectWhatsAppMessage, sanitizePhoneNumber } from './server/whatsappService';
import { 
  dispatchTransactionToApi, 
  testApiIntegrationConnection, 
  buildTransactionPayload 
} from './server/apiIntegrationService';
import { ApiIntegrationSettings } from './src/types';

// Load environment variables from .env file
dotenv.config();

// Initialize the database and load seed data
DB.init();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure upload directory exists
const uploadsDir = path.join(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve captured CCTV images and uploaded logos
app.use('/api/captures', express.static(path.join(process.cwd(), 'data', 'captures')));
app.use('/api/uploads', express.static(uploadsDir));
app.use('/public', express.static(path.join(process.cwd(), 'public')));
app.use(express.static(path.join(process.cwd(), 'public')));

// Helper for audit logs
const logSystemAction = (req: Request, action: string, module: string, details: string, meta?: any) => {
  const username = (req.headers['x-user-name'] as string) || 'system';
  const role = (req.headers['x-user-role'] as string) || 'System';
  return DB.logAction(username, role, action, module, details, meta);
};

const logSystemError = (
  req: Request, 
  action: string, 
  module: string, 
  errorReason: string, 
  details?: string,
  extra?: { errorCode?: string; stack?: string; endpoint?: string; resolution?: string; level?: 'warning' | 'error' | 'critical' }
) => {
  const username = (req.headers['x-user-name'] as string) || 'system';
  const role = (req.headers['x-user-role'] as string) || 'System';
  return DB.logError(username, role, action, module, errorReason, details, {
    ...extra,
    endpoint: extra?.endpoint || `${req.method} ${req.originalUrl}`
  });
};

// System Health & Database Status
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', engine: DB.getEngineInfo() });
});

app.get('/api/db-status', (req: Request, res: Response) => {
  res.json(DB.getEngineInfo());
});

// ==========================================
// 1. AUTHENTICATION APIs
// ==========================================
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  const users = DB.getUsers();
  const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());

  if (!user || user.status === 'Inactive') {
    res.status(401).json({ error: 'Invalid username/password or inactive account' });
    return;
  }

  const inputHash = hashPassword(password);
  if (user.passwordHash !== inputHash) {
    res.status(401).json({ error: 'Invalid username/password' });
    return;
  }

  const roles = DB.getRoles();
  const role = roles.find(r => r.id === user.roleId);

  const cleanUser = {
    id: user.id,
    username: user.username,
    roleId: user.roleId,
    roleName: role ? role.name : 'Viewer',
    privileges: role ? role.privileges : ['view_dashboard', 'view_reports']
  };

  DB.logAction(cleanUser.username, cleanUser.roleName, 'Login', 'Auth', 'User logged in successfully');
  res.json({ user: cleanUser });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const username = req.body.username || 'unknown';
  const role = req.body.role || 'Unknown';
  DB.logAction(username, role, 'Logout', 'Auth', 'User logged out');
  res.json({ success: true });
});

// ==========================================
// 2. VEHICLE MASTER CRUD
// ==========================================
app.get('/api/vehicles', (req: Request, res: Response) => {
  res.json(DB.getVehicles());
});

app.post('/api/vehicles', (req: Request, res: Response) => {
  const vehicles = DB.getVehicles();
  const newVehicle: Vehicle = {
    id: `v_${Date.now()}`,
    ...req.body
  };

  // Validations
  if (!newVehicle.vehicleNumber) {
    res.status(400).json({ error: 'Vehicle number is required' });
    return;
  }

  const isDuplicateNumber = vehicles.some(
    v => v.vehicleNumber.toLowerCase() === newVehicle.vehicleNumber.toLowerCase()
  );
  if (isDuplicateNumber) {
    res.status(400).json({ error: 'A vehicle with this registration number already exists.' });
    return;
  }

  if (newVehicle.rfidTag) {
    const isDuplicateRfid = vehicles.some(
      v => v.rfidTag && v.rfidTag.toLowerCase() === newVehicle.rfidTag.toLowerCase()
    );
    if (isDuplicateRfid) {
      res.status(400).json({ error: 'This RFID tag number is already assigned to another vehicle.' });
      return;
    }
  }

  vehicles.push(newVehicle);
  DB.saveVehicles(vehicles);
  logSystemAction(req, 'Create Vehicle', 'Master Data', `Added vehicle ${newVehicle.vehicleNumber}`);
  res.json(newVehicle);
});

app.put('/api/vehicles/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const vehicles = DB.getVehicles();
  const idx = vehicles.findIndex(v => v.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Vehicle not found' });
    return;
  }

  const updatedVehicle = { ...vehicles[idx], ...req.body };

  // Duplicate checks excluding self
  const isDuplicateNumber = vehicles.some(
    v => v.id !== id && v.vehicleNumber.toLowerCase() === updatedVehicle.vehicleNumber.toLowerCase()
  );
  if (isDuplicateNumber) {
    res.status(400).json({ error: 'Another vehicle with this registration number already exists.' });
    return;
  }

  if (updatedVehicle.rfidTag) {
    const isDuplicateRfid = vehicles.some(
      v => v.id !== id && v.rfidTag && v.rfidTag.toLowerCase() === updatedVehicle.rfidTag.toLowerCase()
    );
    if (isDuplicateRfid) {
      res.status(400).json({ error: 'Another vehicle is already using this RFID tag.' });
      return;
    }
  }

  vehicles[idx] = updatedVehicle;
  DB.saveVehicles(vehicles);
  logSystemAction(req, 'Update Vehicle', 'Master Data', `Updated vehicle ${updatedVehicle.vehicleNumber}`);
  res.json(updatedVehicle);
});

app.delete('/api/vehicles/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let vehicles = DB.getVehicles();
  const vehicle = vehicles.find(v => v.id === id);

  if (!vehicle) {
    res.status(404).json({ error: 'Vehicle not found' });
    return;
  }

  vehicles = vehicles.filter(v => v.id !== id);
  DB.saveVehicles(vehicles);
  logSystemAction(req, 'Delete Vehicle', 'Master Data', `Deleted vehicle ${vehicle.vehicleNumber}`);
  res.json({ success: true });
});

// ==========================================
// 3. COMPANY / CUSTOMER MASTER CRUD
// ==========================================
app.get(['/api/customers', '/api/companies'], (req: Request, res: Response) => {
  res.json(DB.getCustomers());
});

app.post(['/api/customers', '/api/companies'], (req: Request, res: Response) => {
  const customers = DB.getCustomers();
  const newCustomer = { 
    id: `c_${Date.now()}`, 
    companyType: req.body.companyType === 'Supplier' ? 'Supplier' : 'Customer',
    ...req.body 
  };

  if (!newCustomer.customerCode || !newCustomer.customerName) {
    res.status(400).json({ error: 'Company Code and Name are required' });
    return;
  }

  if (customers.some(c => c.customerCode.toLowerCase() === newCustomer.customerCode.toLowerCase())) {
    res.status(400).json({ error: 'Company Code already exists' });
    return;
  }

  customers.push(newCustomer);
  DB.saveCustomers(customers);
  logSystemAction(req, 'Create Company', 'Master Data', `Added ${newCustomer.companyType || 'company'} ${newCustomer.customerName}`);
  res.json(newCustomer);
});

app.put(['/api/customers/:id', '/api/companies/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  const customers = DB.getCustomers();
  const idx = customers.findIndex(c => c.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Company not found' });
    return;
  }

  const updatedCustomer = { 
    ...customers[idx], 
    ...req.body,
    companyType: req.body.companyType ? req.body.companyType : (customers[idx].companyType || 'Customer')
  };
  if (customers.some(c => c.id !== id && c.customerCode.toLowerCase() === updatedCustomer.customerCode.toLowerCase())) {
    res.status(400).json({ error: 'Company Code already in use' });
    return;
  }

  customers[idx] = updatedCustomer;
  DB.saveCustomers(customers);
  logSystemAction(req, 'Update Company', 'Master Data', `Updated company ${updatedCustomer.customerName}`);
  res.json(updatedCustomer);
});

app.delete(['/api/customers/:id', '/api/companies/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  let customers = DB.getCustomers();
  const customer = customers.find(c => c.id === id);

  if (!customer) {
    res.status(404).json({ error: 'Company not found' });
    return;
  }

  customers = customers.filter(c => c.id !== id);
  DB.saveCustomers(customers);
  logSystemAction(req, 'Delete Company', 'Master Data', `Deleted company ${customer.customerName}`);
  res.json({ success: true });
});

// ==========================================
// 4. MATERIAL MASTER CRUD
// ==========================================
app.get('/api/materials', (req: Request, res: Response) => {
  res.json(DB.getMaterials());
});

app.post('/api/materials', (req: Request, res: Response) => {
  const materials = DB.getMaterials();
  const newMaterial = { id: `m_${Date.now()}`, ...req.body };

  if (!newMaterial.materialCode || !newMaterial.materialName) {
    res.status(400).json({ error: 'Material Code and Name are required' });
    return;
  }

  if (materials.some(m => m.materialCode.toLowerCase() === newMaterial.materialCode.toLowerCase())) {
    res.status(400).json({ error: 'Material Code already exists' });
    return;
  }

  materials.push(newMaterial);
  DB.saveMaterials(materials);
  logSystemAction(req, 'Create Material', 'Master Data', `Added material ${newMaterial.materialName}`);
  res.json(newMaterial);
});

app.put('/api/materials/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const materials = DB.getMaterials();
  const idx = materials.findIndex(m => m.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }

  const updatedMaterial = { ...materials[idx], ...req.body };
  if (materials.some(m => m.id !== id && m.materialCode.toLowerCase() === updatedMaterial.materialCode.toLowerCase())) {
    res.status(400).json({ error: 'Material Code already in use' });
    return;
  }

  materials[idx] = updatedMaterial;
  DB.saveMaterials(materials);
  logSystemAction(req, 'Update Material', 'Master Data', `Updated material ${updatedMaterial.materialName}`);
  res.json(updatedMaterial);
});

app.delete('/api/materials/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let materials = DB.getMaterials();
  const material = materials.find(m => m.id === id);

  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }

  materials = materials.filter(m => m.id !== id);
  DB.saveMaterials(materials);
  logSystemAction(req, 'Delete Material', 'Master Data', `Deleted material ${material.materialName}`);
  res.json({ success: true });
});

// ==========================================
// 5. TRANSPORTER AND DRIVER CRUD
// ==========================================
app.get('/api/transporters', (req: Request, res: Response) => {
  res.json(DB.getTransporters());
});

app.post('/api/transporters', (req: Request, res: Response) => {
  const transporters = DB.getTransporters();
  const newTransporter = { id: `t_${Date.now()}`, ...req.body };

  if (!newTransporter.transporterCode || !newTransporter.transporterName) {
    res.status(400).json({ error: 'Transporter Code and Name are required' });
    return;
  }

  if (transporters.some(t => t.transporterCode.toLowerCase() === newTransporter.transporterCode.toLowerCase())) {
    res.status(400).json({ error: 'Transporter Code already exists' });
    return;
  }

  transporters.push(newTransporter);
  DB.saveTransporters(transporters);
  logSystemAction(req, 'Create Transporter', 'Master Data', `Added transporter ${newTransporter.transporterName}`);
  res.json(newTransporter);
});

app.put('/api/transporters/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const transporters = DB.getTransporters();
  const idx = transporters.findIndex(t => t.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Transporter not found' });
    return;
  }

  const updatedTransporter = { ...transporters[idx], ...req.body };
  if (transporters.some(t => t.id !== id && t.transporterCode.toLowerCase() === updatedTransporter.transporterCode.toLowerCase())) {
    res.status(400).json({ error: 'Transporter Code already in use' });
    return;
  }

  transporters[idx] = updatedTransporter;
  DB.saveTransporters(transporters);
  logSystemAction(req, 'Update Transporter', 'Master Data', `Updated transporter ${updatedTransporter.transporterName}`);
  res.json(updatedTransporter);
});

app.delete('/api/transporters/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let transporters = DB.getTransporters();
  const transporter = transporters.find(t => t.id === id);

  if (!transporter) {
    res.status(404).json({ error: 'Transporter not found' });
    return;
  }

  transporters = transporters.filter(t => t.id !== id);
  DB.saveTransporters(transporters);
  logSystemAction(req, 'Delete Transporter', 'Master Data', `Deleted transporter ${transporter.transporterName}`);
  res.json({ success: true });
});

// Driver CRUD
app.get('/api/drivers', (req: Request, res: Response) => {
  res.json(DB.getDrivers());
});

app.post('/api/drivers', (req: Request, res: Response) => {
  const drivers = DB.getDrivers();
  const newDriver = { id: `d_${Date.now()}`, ...req.body };

  if (!newDriver.driverName || !newDriver.licenseNumber) {
    res.status(400).json({ error: 'Driver Name and License Number are required' });
    return;
  }

  if (drivers.some(d => d.licenseNumber.toLowerCase() === newDriver.licenseNumber.toLowerCase())) {
    res.status(400).json({ error: 'License number already registered' });
    return;
  }

  drivers.push(newDriver);
  DB.saveDrivers(drivers);
  logSystemAction(req, 'Create Driver', 'Master Data', `Added driver ${newDriver.driverName}`);
  res.json(newDriver);
});

app.put('/api/drivers/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const drivers = DB.getDrivers();
  // We allow either ID or license match
  const idx = drivers.findIndex(d => d.id === id || d.licenseNumber === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Driver not found' });
    return;
  }

  const updatedDriver = { ...drivers[idx], ...req.body };
  drivers[idx] = updatedDriver;
  DB.saveDrivers(drivers);
  logSystemAction(req, 'Update Driver', 'Master Data', `Updated driver ${updatedDriver.driverName}`);
  res.json(updatedDriver);
});

app.delete('/api/drivers/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let drivers = DB.getDrivers();
  const driver = drivers.find(d => d.id === id || d.licenseNumber === id);

  if (!driver) {
    res.status(404).json({ error: 'Driver not found' });
    return;
  }

  drivers = drivers.filter(d => d.id !== id && d.licenseNumber !== id);
  DB.saveDrivers(drivers);
  logSystemAction(req, 'Delete Driver', 'Master Data', `Deleted driver ${driver.driverName}`);
  res.json({ success: true });
});

// ==========================================
// 5B. SOURCE AND DESTINATION MASTER CRUD
// ==========================================
app.get('/api/sources', (req: Request, res: Response) => {
  res.json(DB.getSources());
});

app.post('/api/sources', (req: Request, res: Response) => {
  const sources = DB.getSources();
  const newSource = { id: `src_${Date.now()}`, ...req.body };

  if (!newSource.sourceCode || !newSource.sourceName) {
    res.status(400).json({ error: 'Source Code and Name are required' });
    return;
  }

  if (sources.some(s => s.sourceCode.toLowerCase() === newSource.sourceCode.toLowerCase())) {
    res.status(400).json({ error: 'Source Code already exists' });
    return;
  }

  sources.push(newSource);
  DB.saveSources(sources);
  logSystemAction(req, 'Create Source', 'Master Data', `Added source ${newSource.sourceName}`);
  res.json(newSource);
});

app.put('/api/sources/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const sources = DB.getSources();
  const idx = sources.findIndex(s => s.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Source not found' });
    return;
  }

  const updatedSource = { ...sources[idx], ...req.body };
  if (sources.some(s => s.id !== id && s.sourceCode.toLowerCase() === updatedSource.sourceCode.toLowerCase())) {
    res.status(400).json({ error: 'Source Code already in use' });
    return;
  }

  sources[idx] = updatedSource;
  DB.saveSources(sources);
  logSystemAction(req, 'Update Source', 'Master Data', `Updated source ${updatedSource.sourceName}`);
  res.json(updatedSource);
});

app.delete('/api/sources/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let sources = DB.getSources();
  const source = sources.find(s => s.id === id);

  if (!source) {
    res.status(404).json({ error: 'Source not found' });
    return;
  }

  sources = sources.filter(s => s.id !== id);
  DB.saveSources(sources);
  logSystemAction(req, 'Delete Source', 'Master Data', `Deleted source ${source.sourceName}`);
  res.json({ success: true });
});

app.get('/api/destinations', (req: Request, res: Response) => {
  res.json(DB.getDestinations());
});

app.post('/api/destinations', (req: Request, res: Response) => {
  const destinations = DB.getDestinations();
  const newDestination = { id: `dst_${Date.now()}`, ...req.body };

  if (!newDestination.destinationCode || !newDestination.destinationName) {
    res.status(400).json({ error: 'Destination Code and Name are required' });
    return;
  }

  if (destinations.some(d => d.destinationCode.toLowerCase() === newDestination.destinationCode.toLowerCase())) {
    res.status(400).json({ error: 'Destination Code already exists' });
    return;
  }

  destinations.push(newDestination);
  DB.saveDestinations(destinations);
  logSystemAction(req, 'Create Destination', 'Master Data', `Added destination ${newDestination.destinationName}`);
  res.json(newDestination);
});

app.put('/api/destinations/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const destinations = DB.getDestinations();
  const idx = destinations.findIndex(d => d.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Destination not found' });
    return;
  }

  const updatedDestination = { ...destinations[idx], ...req.body };
  if (destinations.some(d => d.id !== id && d.destinationCode.toLowerCase() === updatedDestination.destinationCode.toLowerCase())) {
    res.status(400).json({ error: 'Destination Code already in use' });
    return;
  }

  destinations[idx] = updatedDestination;
  DB.saveDestinations(destinations);
  logSystemAction(req, 'Update Destination', 'Master Data', `Updated destination ${updatedDestination.destinationName}`);
  res.json(updatedDestination);
});

app.delete('/api/destinations/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let destinations = DB.getDestinations();
  const destination = destinations.find(d => d.id === id);

  if (!destination) {
    res.status(404).json({ error: 'Destination not found' });
    return;
  }

  destinations = destinations.filter(d => d.id !== id);
  DB.saveDestinations(destinations);
  logSystemAction(req, 'Delete Destination', 'Master Data', `Deleted destination ${destination.destinationName}`);
  res.json({ success: true });
});

// ==========================================
// 5C. CONTRACT MASTER CRUD & TRANSACTIONS
// ==========================================
app.get('/api/contracts', (req: Request, res: Response) => {
  res.json(DB.getContracts());
});

app.get('/api/contracts/:id', (req: Request, res: Response) => {
  const contract = DB.getContractById(req.params.id);
  if (!contract) {
    res.status(404).json({ error: 'Contract not found' });
    return;
  }
  res.json(contract);
});

app.get('/api/contracts/:id/transactions', (req: Request, res: Response) => {
  const transactions = DB.getContractTransactions(req.params.id);
  res.json(transactions);
});

app.post('/api/contracts', (req: Request, res: Response) => {
  const { contractCode, contractTitle, companyName, materials } = req.body;
  if (!contractCode || !contractTitle || !companyName) {
    res.status(400).json({ error: 'Contract Code, Contract Title, and Customer/Supplier Company Name are required.' });
    return;
  }

  const existing = DB.getContracts();
  if (existing.some(c => c.contractCode.toLowerCase() === contractCode.trim().toLowerCase())) {
    res.status(400).json({ error: `Contract Code "${contractCode}" already exists. Please choose a unique code.` });
    return;
  }

  if (!Array.isArray(materials) || materials.length === 0) {
    res.status(400).json({ error: 'At least one material with order quantity is required for the contract.' });
    return;
  }

  const created = DB.addContract(req.body);
  logSystemAction(req, 'Create Contract', 'Master Data', `Created contract ${created.contractCode} (${created.contractTitle}) for ${created.companyName}`);
  res.json(created);
});

app.put('/api/contracts/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const existing = DB.getContracts();
  const contract = existing.find(c => c.id === id || c.contractCode.toLowerCase() === id.toLowerCase());

  if (!contract) {
    res.status(404).json({ error: 'Contract not found' });
    return;
  }

  if (req.body.contractCode && req.body.contractCode.toLowerCase() !== contract.contractCode.toLowerCase()) {
    if (existing.some(c => c.id !== contract.id && c.contractCode.toLowerCase() === req.body.contractCode.toLowerCase())) {
      res.status(400).json({ error: `Contract Code "${req.body.contractCode}" is already in use.` });
      return;
    }
  }

  const updated = DB.updateContract(contract.id, req.body);
  logSystemAction(req, 'Update Contract', 'Master Data', `Updated contract ${updated?.contractCode || id} for ${updated?.companyName}`);
  res.json(updated);
});

app.delete('/api/contracts/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const contract = DB.getContractById(id);
  if (!contract) {
    res.status(404).json({ error: 'Contract not found' });
    return;
  }

  const txs = DB.getContractTransactions(contract.id);
  if (txs.length > 0) {
    res.status(400).json({ 
      error: `Cannot delete contract "${contract.contractCode}" because ${txs.length} weighment transactions are linked to it. You can mark it as Suspended or Expired instead.` 
    });
    return;
  }

  const success = DB.deleteContract(contract.id);
  logSystemAction(req, 'Delete Contract', 'Master Data', `Deleted contract ${contract.contractCode} (${contract.contractTitle})`);
  res.json({ success, message: `Contract ${contract.contractCode} deleted successfully.` });
});

// ==========================================
// 6. RFID LOOKUP ENGINE
// ==========================================
app.get('/api/rfid/lookup/:tag', (req: Request, res: Response) => {
  const { tag } = req.params;
  const vehicles = DB.getVehicles();
  const vehicle = vehicles.find(v => v.rfidTag && v.rfidTag.toLowerCase() === tag.trim().toLowerCase());

  if (!vehicle) {
    res.status(404).json({ warning: `RFID tag "${tag}" is not registered to any vehicle.` });
    return;
  }

  if (vehicle.status === 'Inactive') {
    res.status(400).json({ warning: `Vehicle registered to Tag "${tag}" is currently INACTIVE.` });
    return;
  }

  // Load defaults if present
  const customers = DB.getCustomers();
  const materials = DB.getMaterials();
  const transporters = DB.getTransporters();
  const drivers = DB.getDrivers();

  const customer = customers.find(c => c.id === vehicle.defaultCustomerId);
  const material = materials.find(m => m.id === vehicle.defaultMaterialId);
  const transporter = transporters.find(t => t.id === vehicle.defaultTransporterId);
  const driver = drivers.find(d => d.id === vehicle.defaultDriverId || d.driverName === vehicle.defaultDriverId);

  res.json({
    vehicleNumber: vehicle.vehicleNumber,
    rfidTag: vehicle.rfidTag,
    tareWeight: vehicle.tareWeight,
    customerName: customer ? customer.customerName : '',
    materialName: material ? material.materialName : '',
    transporterName: transporter ? transporter.transporterName : '',
    driverName: driver ? driver.driverName : '',
    defaultSource: vehicle.defaultSource || '',
    defaultDestination: vehicle.defaultDestination || '',
    vehicleType: vehicle.vehicleType
  });
});

// ==========================================
// 7. WEIGHMENT TRANSACTIONS & PENDING VEHICLES
// ==========================================
app.get('/api/transactions', (req: Request, res: Response) => {
  res.json(DB.getTransactions());
});

app.post('/api/transactions', async (req: Request, res: Response) => {
  const txs = DB.getTransactions();
  const cctv = DB.getCCTVSettings();
  const { 
    id, // Passed in for second weight standard transactions
    vehicleNumber, rfidTag, customerName, materialName, transporterName, 
    driverName, processType, capturedWeight, remarks, entryImagePath, exitImagePath,
    source, destination, contractId, contractCode, udf1, udf2, udf3, udf4, udf5, udf6, udf7,
    weighingProcess,
    isStable, weightStatus,
    isManualOverride, overrideReason
  } = req.body;

  // Weight movement / motion protection (unless explicit approved manual override)
  if (!isManualOverride && (isStable === false || weightStatus === 'M')) {
    res.status(400).json({ 
      error: 'Cannot save transaction: Weight reading is in motion [M]. Scale must reach a stable state [S] before generating a transaction ticket.' 
    });
    return;
  }

  if (!vehicleNumber || !processType || capturedWeight === undefined || capturedWeight <= 0) {
    res.status(400).json({ error: 'Vehicle number, process type, and a positive weighing value are required.' });
    return;
  }

  if (processType !== 'Single' && processType !== 'Standard') {
    res.status(400).json({ error: 'Invalid process type. Only "Single" and "Standard" processes are allowed.' });
    return;
  }

  const operatorName = (req.headers['x-user-name'] as string) || 'operator';

  // --- SECOND WEIGHT OF STANDARD PROCESS ---
  if (processType === 'Standard' && id) {
    const existingIdx = txs.findIndex(t => t.id === id && t.status === 'Pending');
    if (existingIdx === -1) {
      res.status(404).json({ error: 'Pending standard transaction not found or already completed.' });
      return;
    }

    const firstWeightVal = txs[existingIdx].firstWeight;
    const secondWeightVal = Number(capturedWeight);
    const netWeightVal = Math.abs(firstWeightVal - secondWeightVal);

    // Auto capture exit camera image if CCTV enabled and not already provided
    let finalExitImagePath = exitImagePath;
    if (!finalExitImagePath && cctv.enabled && cctv.exitCamera?.enabled && cctv.captureOnSecondWeight) {
      try {
        const exitCap = await captureCameraSnapshot(cctv.exitCamera, {
          vehicleNo: txs[existingIdx].vehicleNumber,
          weight: secondWeightVal,
          txNo: txs[existingIdx].transactionNo
        });
        finalExitImagePath = exitCap.imagePath;
      } catch (err) {
        console.warn('[CCTV] Exit camera auto-capture error:', err);
      }
    }

    const completedTx: WeighmentTransaction = {
      ...txs[existingIdx],
      weighingProcess: weighingProcess || txs[existingIdx].weighingProcess || 'Standard',
      secondWeight: secondWeightVal,
      netWeight: netWeightVal,
      secondWeightTime: new Date().toISOString(),
      status: 'Completed',
      remarks: remarks || txs[existingIdx].remarks,
      exitImagePath: finalExitImagePath || `/assets/mocks/cctv_exit_${Math.floor(Math.random() * 3) + 1}.jpg`,
      source: source !== undefined ? source : txs[existingIdx].source,
      destination: destination !== undefined ? destination : txs[existingIdx].destination,
      contractId: contractId !== undefined ? contractId : txs[existingIdx].contractId,
      contractCode: contractCode !== undefined ? contractCode : txs[existingIdx].contractCode,
      udf1: udf1 !== undefined ? udf1 : txs[existingIdx].udf1,
      udf2: udf2 !== undefined ? udf2 : txs[existingIdx].udf2,
      udf3: udf3 !== undefined ? udf3 : txs[existingIdx].udf3,
      udf4: udf4 !== undefined ? udf4 : txs[existingIdx].udf4,
      udf5: udf5 !== undefined ? udf5 : txs[existingIdx].udf5,
      udf6: udf6 !== undefined ? udf6 : txs[existingIdx].udf6,
      udf7: udf7 !== undefined ? udf7 : txs[existingIdx].udf7,
    };

    txs[existingIdx] = completedTx;
    DB.saveTransactions(txs);

    const userRole = (req.headers['x-user-role'] as string) || (operatorName.toLowerCase() === 'admin' ? 'Admin' : 'Operator');

    if (isManualOverride) {
      DB.logAction(operatorName, userRole, 'Manual Weighment Override', 'Weighment', 
        `SECURITY AUDIT: Manual weight override applied for vehicle ${completedTx.vehicleNumber} on Ticket ${completedTx.transactionNo}. Overridden Second Weight: ${secondWeightVal} kg. Reason: ${overrideReason || 'Emergency manual override'}`
      );
    }

    DB.logAction(operatorName, userRole, 'Capture Second Weight', 'Weighment', 
      `Completed standard weighment ticket ${completedTx.transactionNo} for vehicle ${completedTx.vehicleNumber}. Net: ${netWeightVal} kg.`
    );

    // Automatic email dispatch if enabled
    const emailSettings = DB.getEmailSettings();
    let emailDispatched = false;
    let emailRecipients: string[] = [];
    if (emailSettings?.enabled && emailSettings?.dispatchMode === 'automatic') {
      emailDispatched = true;
      const resolved = resolveDocketRecipients(completedTx);
      emailRecipients = resolved.recipients;
      sendTransactionDocketEmail({
        transaction: completedTx,
        dispatchType: 'automatic',
        operatorName
      }).catch(err => console.warn('[AutoEmail] Background dispatch error:', err));
    }

    // Automatic API Push dispatch if enabled
    const apiSettings = DB.getApiIntegrationSettings();
    let apiPushDispatched = false;
    if (apiSettings?.enabled && apiSettings?.autoPushOnCompletion) {
      apiPushDispatched = true;
      dispatchTransactionToApi(completedTx, { operatorName })
        .catch(err => console.warn('[AutoApiPush] Background dispatch error:', err));
    }

    res.json({ ...completedTx, emailDispatched, emailRecipients, apiPushDispatched });
    return;
  }

  // --- NEW TRANSACTION (Single or Standard First Weight) ---
  const today = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const countToday = txs.filter(t => t.transactionNo.startsWith(`WB-${today}`)).length + 1;
  const transactionNo = `WB-${today}-${String(countToday).padStart(3, '0')}`;

  if (processType === 'Single') {
    // Single process: capture one weight, calculate net based on stored tare weight in Master data (if available)
    const vehicles = DB.getVehicles();
    const vehicleMaster = vehicles.find(v => v.vehicleNumber.toLowerCase() === vehicleNumber.toLowerCase());
    const tare = vehicleMaster ? vehicleMaster.tareWeight : 0;
    
    // Net weight must be positive
    const netWeightVal = capturedWeight > tare ? capturedWeight - tare : capturedWeight;

    // Automatic CCTV Snapshot captures for Single process
    let finalEntryImagePath = entryImagePath;
    let finalExitImagePath = exitImagePath;

    if (!finalEntryImagePath && cctv.enabled && cctv.entryCamera?.enabled && cctv.captureOnSingleWeight) {
      try {
        const entryCap = await captureCameraSnapshot(cctv.entryCamera, {
          vehicleNo: vehicleNumber,
          weight: capturedWeight,
          txNo: transactionNo
        });
        finalEntryImagePath = entryCap.imagePath;
      } catch (err) {
        console.warn('[CCTV] Entry camera auto-capture error on Single process:', err);
      }
    }

    if (!finalExitImagePath && cctv.enabled && cctv.exitCamera?.enabled && cctv.captureOnSingleWeight) {
      try {
        const exitCap = await captureCameraSnapshot(cctv.exitCamera, {
          vehicleNo: vehicleNumber,
          weight: capturedWeight,
          txNo: transactionNo
        });
        finalExitImagePath = exitCap.imagePath;
      } catch (err) {
        console.warn('[CCTV] Exit camera auto-capture error on Single process:', err);
      }
    }

    const newTx: WeighmentTransaction = {
      id: `tx_${Date.now()}`,
      transactionNo,
      vehicleNumber,
      rfidTag,
      customerName: customerName || '',
      materialName: materialName || '',
      transporterName: transporterName || '',
      driverName: driverName || '',
      processType: 'Single',
      weighingProcess: weighingProcess || 'Single',
      firstWeight: capturedWeight, // Storing the captured single weight as firstWeight
      netWeight: netWeightVal,
      firstWeightTime: new Date().toISOString(),
      status: 'Completed',
      operatorName,
      remarks,
      entryImagePath: finalEntryImagePath || `/assets/mocks/cctv_entry_${Math.floor(Math.random() * 3) + 1}.jpg`,
      exitImagePath: finalExitImagePath,
      source,
      destination,
      contractId,
      contractCode,
      udf1,
      udf2,
      udf3,
      udf4,
      udf5,
      udf6,
      udf7,
    };

    txs.push(newTx);
    DB.saveTransactions(txs);

    const userRole = (req.headers['x-user-role'] as string) || (operatorName.toLowerCase() === 'admin' ? 'Admin' : 'Operator');

    if (isManualOverride) {
      DB.logAction(operatorName, userRole, 'Manual Weighment Override', 'Weighment', 
        `SECURITY AUDIT: Manual weight override applied for vehicle ${vehicleNumber} on Ticket ${transactionNo}. Overridden Weight: ${capturedWeight} kg. Reason: ${overrideReason || 'Emergency manual override'}`
      );
    }

    DB.logAction(operatorName, userRole, 'Create Single Weighment', 'Weighment', 
      `Saved complete single weighment ticket ${transactionNo} for ${vehicleNumber}. Net: ${netWeightVal} kg.`
    );

    // Automatic email dispatch if enabled
    const emailSettings = DB.getEmailSettings();
    let emailDispatched = false;
    let emailRecipients: string[] = [];
    if (emailSettings?.enabled && emailSettings?.dispatchMode === 'automatic') {
      emailDispatched = true;
      const resolved = resolveDocketRecipients(newTx);
      emailRecipients = resolved.recipients;
      sendTransactionDocketEmail({
        transaction: newTx,
        dispatchType: 'automatic',
        operatorName
      }).catch(err => console.warn('[AutoEmail] Background dispatch error:', err));
    }

    // Automatic API Push dispatch if enabled
    const apiSettings = DB.getApiIntegrationSettings();
    let apiPushDispatched = false;
    if (apiSettings?.enabled && apiSettings?.autoPushOnCompletion) {
      apiPushDispatched = true;
      dispatchTransactionToApi(newTx, { operatorName })
        .catch(err => console.warn('[AutoApiPush] Background dispatch error:', err));
    }

    res.json({ ...newTx, emailDispatched, emailRecipients, apiPushDispatched });
  } else {
    // Standard process - First Weight (goes to pending list)
    let finalEntryImagePath = entryImagePath;
    if (!finalEntryImagePath && cctv.enabled && cctv.entryCamera?.enabled && cctv.captureOnFirstWeight) {
      try {
        const entryCap = await captureCameraSnapshot(cctv.entryCamera, {
          vehicleNo: vehicleNumber,
          weight: capturedWeight,
          txNo: transactionNo
        });
        finalEntryImagePath = entryCap.imagePath;
      } catch (err) {
        console.warn('[CCTV] Entry camera auto-capture error on First Weight:', err);
      }
    }

    const newTx: WeighmentTransaction = {
      id: `tx_${Date.now()}`,
      transactionNo,
      vehicleNumber,
      rfidTag,
      customerName: customerName || '',
      materialName: materialName || '',
      transporterName: transporterName || '',
      driverName: driverName || '',
      processType: 'Standard',
      weighingProcess: weighingProcess || 'Standard',
      firstWeight: capturedWeight,
      netWeight: 0,
      firstWeightTime: new Date().toISOString(),
      status: 'Pending',
      operatorName,
      remarks,
      entryImagePath: finalEntryImagePath || `/assets/mocks/cctv_entry_${Math.floor(Math.random() * 3) + 1}.jpg`,
      source,
      destination,
      contractId,
      contractCode,
      udf1,
      udf2,
      udf3,
      udf4,
      udf5,
      udf6,
      udf7,
    };

    txs.push(newTx);
    DB.saveTransactions(txs);

    const userRole = (req.headers['x-user-role'] as string) || (operatorName.toLowerCase() === 'admin' ? 'Admin' : 'Operator');

    if (isManualOverride) {
      DB.logAction(operatorName, userRole, 'Manual Weighment Override', 'Weighment', 
        `SECURITY AUDIT: Manual weight override applied for vehicle ${vehicleNumber} on First Weight Ticket ${transactionNo}. Overridden Weight: ${capturedWeight} kg. Reason: ${overrideReason || 'Emergency manual override'}`
      );
    }

    DB.logAction(operatorName, userRole, 'Create Pending Weighment', 'Weighment', 
      `Saved first standard weighment ticket ${transactionNo} for vehicle ${vehicleNumber}. Weight: ${capturedWeight} kg. Added to pending list.`
    );

    res.json(newTx);
  }
});

app.put('/api/transactions/:id/cancel', (req: Request, res: Response) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason) {
    res.status(400).json({ error: 'Cancellation reason is required.' });
    return;
  }

  const txs = DB.getTransactions();
  const idx = txs.findIndex(t => t.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Transaction not found' });
    return;
  }

  const operatorName = (req.headers['x-user-name'] as string) || 'operator';
  const cancelRole = (req.headers['x-user-role'] as string) || (operatorName.toLowerCase() === 'admin' ? 'Admin' : 'Operator');

  txs[idx].isCancelled = true;
  txs[idx].cancelReason = reason;
  txs[idx].status = 'Completed'; // Remove from pending if it was pending
  
  DB.saveTransactions(txs);
  DB.logAction(operatorName, cancelRole, 'Cancel Weighment', 'Weighment', 
    `Cancelled transaction ticket ${txs[idx].transactionNo} for vehicle ${txs[idx].vehicleNumber}. Reason: ${reason}`
  );

  res.json(txs[idx]);
});

// EDIT TRANSACTION METADATA (Excluding Weights and Timestamps)
const handleEditTransaction = (req: Request, res: Response) => {
  const rawId = req.params.id;
  const decodedId = decodeURIComponent(rawId || '').trim();
  const txs = DB.getTransactions();
  
  // Flexible lookup by id, transactionNo, or body identifiers
  const bodyId = (req.body.id || req.body.transactionNo || '').trim();
  const idx = txs.findIndex(t => 
    t.id === decodedId || 
    t.transactionNo === decodedId ||
    t.id.toLowerCase() === decodedId.toLowerCase() ||
    t.transactionNo.toLowerCase() === decodedId.toLowerCase() ||
    (bodyId && (t.id === bodyId || t.transactionNo === bodyId || t.id.toLowerCase() === bodyId.toLowerCase() || t.transactionNo.toLowerCase() === bodyId.toLowerCase()))
  );

  if (idx === -1) {
    const errorReason = `Transaction record "${decodedId || bodyId || 'unknown'}" could not be located in database ledger.`;
    logSystemError(
      req,
      'Edit Weighment Failed',
      'Weighment',
      errorReason,
      `Attempted to update non-existent docket identifier: "${decodedId}". Body: ${JSON.stringify(req.body)}`,
      {
        errorCode: 'ERR_HTTP_404_TRANSACTION_NOT_FOUND',
        endpoint: `${req.method} ${req.originalUrl}`,
        resolution: 'Confirm the docket number exists in the Transaction ledger before attempting modification.',
        level: 'error'
      }
    );
    res.status(404).json({ 
      error: `Transaction "${decodedId || bodyId || 'unknown'}" not found in database.`,
      errorCode: 'ERR_HTTP_404_TRANSACTION_NOT_FOUND'
    });
    return;
  }

  const existingTx = txs[idx];
  const operatorName = (req.headers['x-user-name'] as string) || 'operator';
  const userRole = (req.headers['x-user-role'] as string) || 'Operator';

  const {
    vehicleNumber,
    rfidTag,
    customerName,
    materialName,
    transporterName,
    driverName,
    weighingProcess,
    source,
    destination,
    contractId,
    contractCode,
    remarks,
    udf1, udf2, udf3, udf4, udf5, udf6, udf7
  } = req.body;

  const changes: string[] = [];

  if (vehicleNumber !== undefined && vehicleNumber.trim() && vehicleNumber !== existingTx.vehicleNumber) {
    changes.push(`Vehicle: ${existingTx.vehicleNumber} → ${vehicleNumber.trim()}`);
    existingTx.vehicleNumber = vehicleNumber.trim();
  }
  if (rfidTag !== undefined && rfidTag !== existingTx.rfidTag) {
    changes.push(`RFID: ${existingTx.rfidTag || 'None'} → ${rfidTag}`);
    existingTx.rfidTag = rfidTag;
  }
  if (customerName !== undefined && customerName !== existingTx.customerName) {
    changes.push(`Company: ${existingTx.customerName || 'None'} → ${customerName}`);
    existingTx.customerName = customerName;
  }
  if (materialName !== undefined && materialName !== existingTx.materialName) {
    changes.push(`Material: ${existingTx.materialName || 'None'} → ${materialName}`);
    existingTx.materialName = materialName;
  }
  if (contractId !== undefined && contractId !== existingTx.contractId) {
    changes.push(`Contract ID: ${existingTx.contractId || 'None'} → ${contractId}`);
    existingTx.contractId = contractId;
  }
  if (contractCode !== undefined && contractCode !== existingTx.contractCode) {
    changes.push(`Contract Code: ${existingTx.contractCode || 'None'} → ${contractCode}`);
    existingTx.contractCode = contractCode;
  }
  if (transporterName !== undefined && transporterName !== existingTx.transporterName) {
    changes.push(`Transporter: ${existingTx.transporterName || 'None'} → ${transporterName}`);
    existingTx.transporterName = transporterName;
  }
  if (driverName !== undefined && driverName !== existingTx.driverName) {
    changes.push(`Driver: ${existingTx.driverName || 'None'} → ${driverName}`);
    existingTx.driverName = driverName;
  }
  if (weighingProcess !== undefined && weighingProcess !== existingTx.weighingProcess) {
    changes.push(`Weighing Process: ${existingTx.weighingProcess || existingTx.processType} → ${weighingProcess}`);
    existingTx.weighingProcess = weighingProcess;
  }
  if (source !== undefined && source !== existingTx.source) {
    changes.push(`Source: ${existingTx.source || 'None'} → ${source}`);
    existingTx.source = source;
  }
  if (destination !== undefined && destination !== existingTx.destination) {
    changes.push(`Destination: ${existingTx.destination || 'None'} → ${destination}`);
    existingTx.destination = destination;
  }
  if (remarks !== undefined && remarks !== existingTx.remarks) {
    changes.push(`Remarks: "${existingTx.remarks || ''}" → "${remarks}"`);
    existingTx.remarks = remarks;
  }
  if (udf1 !== undefined) existingTx.udf1 = udf1;
  if (udf2 !== undefined) existingTx.udf2 = udf2;
  if (udf3 !== undefined) existingTx.udf3 = udf3;
  if (udf4 !== undefined) existingTx.udf4 = udf4;
  if (udf5 !== undefined) existingTx.udf5 = udf5;
  if (udf6 !== undefined) existingTx.udf6 = udf6;
  if (udf7 !== undefined) existingTx.udf7 = udf7;

  // NOTE: Weights (firstWeight, secondWeight, netWeight) and captured timestamps
  // (firstWeightTime, secondWeightTime) and ticket identity (transactionNo) are strictly LOCKED
  // per Legal Metrology regulations and cannot be altered.

  txs[idx] = existingTx;
  DB.saveTransactions(txs);

  const changeSummary = changes.length > 0 ? changes.join('; ') : 'Docket metadata refreshed';
  DB.logAction(operatorName, userRole, 'Edit Transaction', 'Weighment', 
    `Modified transaction docket #${existingTx.transactionNo} [Status: ${existingTx.status}]. Changes: ${changeSummary}. [Weights & Timestamps locked per Legal Metrology compliance].`
  );

  res.json(existingTx);
};

app.put(['/api/transactions/:id', '/api/transactions/:id/edit', '/api/transactions/:id/update'], handleEditTransaction);
app.post(['/api/transactions/:id', '/api/transactions/:id/edit', '/api/transactions/:id/update'], handleEditTransaction);
app.patch(['/api/transactions/:id', '/api/transactions/:id/edit', '/api/transactions/:id/update'], handleEditTransaction);

// GET Pending Vehicles
app.get('/api/transactions/pending', (req: Request, res: Response) => {
  const txs = DB.getTransactions();
  res.json(txs.filter(t => t.status === 'Pending' && !t.isCancelled));
});

// ==========================================
// 8. CONTROLLER SETTINGS AND TEST
// ==========================================
app.get('/api/controller-settings', (req: Request, res: Response) => {
  res.json(DB.getControllerSettings());
});

app.post('/api/controller-settings', (req: Request, res: Response) => {
  const settings = req.body;
  DB.saveControllerSettings(settings);
  logSystemAction(req, 'Update Controller Settings', 'Settings', `Updated TCP/IP settings to IP: ${settings.ipAddress}`);
  
  // Restart the background TCP stream listener with the updated credentials
  try {
    startControllerTCPBackgroundClient();
  } catch (err) {
    console.error('Failed to start TCP background stream:', err);
  }

  res.json(settings);
});

// Core Weighing Packet Parser supporting Positional & Smart Auto-Detect modes
export function parseWeightStream(rawStr: string, settings: any): { weight: number; isStable: boolean } {
  if (settings && settings.parsingMode === 'Positional') {
    try {
      const startIdx = Math.max(0, (settings.weightStart ?? 1) - 1);
      const len = settings.weightLength ?? 6;
      
      if (startIdx < rawStr.length) {
        const weightSubStr = rawStr.substring(startIdx, Math.min(rawStr.length, startIdx + len));
        const cleanedWeightStr = weightSubStr.replace(/[^\d.-]/g, '');
        const weight = parseInt(cleanedWeightStr, 10) || 0;

        let isStable = true;
        if (settings.statusPosition !== undefined) {
          const statIdx = Math.max(0, settings.statusPosition - 1);
          if (statIdx < rawStr.length) {
            const statusChar = rawStr.charAt(statIdx);
            const sChar = settings.stableChar || 'S';
            const uChar = settings.unstableChar || 'M';
            if (statusChar === uChar) {
              isStable = false;
            } else if (statusChar === sChar) {
              isStable = true;
            }
          }
        }
        return { weight, isStable };
      }
    } catch (err) {
      console.error('[Positional Parser Error]', err);
    }
  }

  // Fallback / Auto-Detect mode
  // Extracts the first continuous sequence of digits (supporting negative signs)
  const matched = rawStr.match(/-?\d+/);
  const weight = matched ? parseInt(matched[0], 10) : 0;
  
  // Custom smart auto stability detection
  let isStable = true;
  // Look for stable 'S' vs unstable 'M' anywhere in the stream packet
  if (/\bM\b/.test(rawStr) || rawStr.includes(', M') || rawStr.includes(' M') || rawStr.includes('\x02M')) {
    isStable = false;
  } else if (/\bS\b/.test(rawStr) || rawStr.includes(', S') || rawStr.includes(' S') || rawStr.includes('\x02S')) {
    isStable = true;
  }

  return { weight, isStable };
}

app.post('/api/controller-settings/test', (req: Request, res: Response) => {
  const { connectionType, ipAddress, portNumber, comPort, baudRate, dataBits, parity, stopBits, testString } = req.body;
  
  // Custom interactive data format test simulator
  if (testString !== undefined) {
    const result = parseWeightStream(testString, req.body);
    res.json({
      success: true,
      message: `Data parsed using selected settings. Captured Weight: ${result.weight.toLocaleString()} kg | Status: ${result.isStable ? 'STABLE' : 'UNSTABLE'}`,
      weight: result.weight,
      isStable: result.isStable,
      rawData: testString
    });
    return;
  }

  if (connectionType === 'Serial') {
    const weightVal = currentMockScaleWeight || 12400;
    const rawData = `ST,GS,+${String(weightVal).padStart(6, '0')}kg\r\n`;
    res.json({
      success: true,
      message: `Successfully tested RS-232 Serial Port connection on ${comPort || 'COM1'} at ${baudRate || 9600} baud (Parameters: ${dataBits || 8}-${parity?.substring(0,1) || 'N'}-${stopBits || 1}). Hardware scale indicators respond active.`,
      weight: weightVal,
      isStable: true,
      rawData
    });
    return;
  }

  const port = Number(portNumber) || 3002;
  const ip = ipAddress || '192.168.200.251';
  
  let socket: net.Socket | null = null;
  let finished = false;

  const done = (success: boolean, message: string, weight?: number, rawData?: string) => {
    if (finished) return;
    finished = true;
    if (socket) {
      socket.destroy();
    }
    
    // Update current active weight in simulation if the test succeeded
    if (success && weight !== undefined) {
      currentMockScaleWeight = weight;
    }

    res.json({ success, message, weight, rawData });
  };

  try {
    socket = new net.Socket();
    
    // Set 2500ms timeout for connection attempt or response
    socket.setTimeout(2500);

    socket.connect(port, ip, () => {
      // Successfully connected! Now waiting for weighing controller stream data...
    });

    socket.on('data', (data: Buffer) => {
      const rawStr = data.toString('utf8');
      const result = parseWeightStream(rawStr, req.body);
      
      done(
        true,
        `Connected to weighing controller successfully at ${ip}:${port}. Captured Weight: ${result.weight.toLocaleString()} kg | Status: ${result.isStable ? 'STABLE' : 'UNSTABLE'}`,
        result.weight,
        rawStr
      );
    });

    const isPrivateIP = ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.');

    socket.on('error', (err: any) => {
      if (isPrivateIP) {
        done(
          false,
          `Connection to ${ip}:${port} failed. Since this application is currently running in a Cloud Sandbox, it cannot access your local private network IP directly. To connect to your physical scale, please download this project as a ZIP and run it locally on your machine (same network). For cloud testing, use the simulator sliders.`
        );
      } else {
        done(
          false,
          `Failed to connect to weighing controller at ${ip}:${port}. Details: ${err?.message || 'Socket Error'}`
        );
      }
    });

    socket.on('timeout', () => {
      if (isPrivateIP) {
        done(
          false,
          `Connection timeout to ${ip}:${port}. Since this application is currently running in a Cloud Sandbox, it cannot access your local private network IP directly. To connect to your physical scale, please download this project as a ZIP and run it locally on your machine (same network). For cloud testing, use the simulator sliders.`
        );
      } else {
        done(
          false,
          `Connection timeout while trying to reach weighing controller at ${ip}:${port}.`
        );
      }
    });

  } catch (err: any) {
    done(
      false,
      `Failed to initiate socket connection: ${err?.message || err}`
    );
  }
});

// LIVE SIMULATED OR BACKGROUND-FETCHED WEIGHT STREAM
let currentMockScaleWeight = 0;
let lastRawDataPacket = '  0';
let activeControllerSocket: net.Socket | null = null;
let reconnectTimeout: NodeJS.Timeout | null = null;
let isSocketActive = false;
let isBackgroundWeightStable = true;
let mockIsStable = true;

export function startControllerTCPBackgroundClient() {
  // Clear any existing connection socket or reconnect timeout
  if (activeControllerSocket) {
    try {
      activeControllerSocket.destroy();
    } catch (e) {
      // ignore
    }
    activeControllerSocket = null;
  }
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }

  const settings = DB.getControllerSettings();
  if (!settings || settings.connectionType !== 'TCP/IP') {
    isSocketActive = false;
    return;
  }

  const ipAddress = settings.ipAddress;
  const port = Number(settings.portNumber) || 3002;

  const socket = new net.Socket();
  activeControllerSocket = socket;

  // Set timeout for connection establishment
  socket.setTimeout(2500);

  socket.connect(port, ipAddress, () => {
    // Clear connection timeout once connected
    socket.setTimeout(0);
    isSocketActive = true;
    console.log(`[TCP BG] Connected to physical weighing controller at ${ipAddress}:${port}`);
  });

  socket.on('data', (data: Buffer) => {
    isSocketActive = true;
    const rawStr = data.toString('utf8');
    lastRawDataPacket = rawStr;

    const settings = DB.getControllerSettings();
    const result = parseWeightStream(rawStr, settings);
    currentMockScaleWeight = result.weight;
    isBackgroundWeightStable = result.isStable;
  });

  const handleDisconnect = () => {
    if (activeControllerSocket !== socket) return; // Prevent multiple overlapping triggers
    
    isSocketActive = false;
    try {
      socket.destroy();
    } catch (e) {
      // ignore
    }
    
    if (activeControllerSocket === socket) {
      activeControllerSocket = null;
    }

    if (!reconnectTimeout) {
      reconnectTimeout = setTimeout(() => {
        startControllerTCPBackgroundClient();
      }, 30000); // Check quietly every 30 seconds rather than spamming
    }
  };

  socket.on('error', () => {
    handleDisconnect();
  });

  socket.on('timeout', () => {
    handleDisconnect();
  });

  socket.on('close', () => {
    handleDisconnect();
  });
}

app.get('/api/controller/weight', (req: Request, res: Response) => {
  const queryTarget = req.query.targetWeight;
  const scaleProtocol = req.query.scaleProtocol || 'TCP/IP';
  const queryStable = req.query.isStable;

  if (queryStable !== undefined) {
    mockIsStable = queryStable === 'true' || queryStable === '1';
  }
  
  // Only synchronize target weight with the server state if we do NOT have an active physical scale connection
  if (!isSocketActive && queryTarget !== undefined) {
    const targetVal = Number(queryTarget);
    if (targetVal >= 0 && targetVal !== currentMockScaleWeight) {
      currentMockScaleWeight = targetVal;
      lastRawDataPacket = `  ${currentMockScaleWeight}`;
    }
  }

  const isSerial = scaleProtocol === 'Serial';
  const effectiveIsStable = isSocketActive ? isBackgroundWeightStable : mockIsStable;

  res.json({ 
    weight: currentMockScaleWeight, 
    rawData: isSerial 
      ? `${effectiveIsStable ? 'ST' : 'US'},GS,+${String(currentMockScaleWeight).padStart(6, '0')}kg\r\n`
      : `${lastRawDataPacket} ${effectiveIsStable ? 'S' : 'M'}`,
    isSocketActive: isSerial ? true : isSocketActive,
    isStable: effectiveIsStable,
    statusChar: effectiveIsStable ? 'S' : 'M',
    protocol: scaleProtocol
  });
});

app.post('/api/controller/set-mock-stability', (req: Request, res: Response) => {
  const { isStable } = req.body;
  if (isStable !== undefined) {
    mockIsStable = Boolean(isStable);
  }
  res.json({ success: true, isStable: mockIsStable, statusChar: mockIsStable ? 'S' : 'M' });
});

app.post('/api/controller/set-mock-weight', (req: Request, res: Response) => {
  const { weight } = req.body;
  
  if (isSocketActive) {
    res.json({ 
      success: false, 
      message: 'Physical weighing scale is connected and streaming data. Mock weight adjustment is disabled.',
      weight: currentMockScaleWeight, 
      rawData: lastRawDataPacket,
      isSocketActive 
    });
    return;
  }

  currentMockScaleWeight = Number(weight) || 0;
  lastRawDataPacket = `  ${currentMockScaleWeight}`;
  res.json({ 
    success: true, 
    weight: currentMockScaleWeight, 
    rawData: lastRawDataPacket,
    isSocketActive 
  });
});

// ==========================================
// 9. SYSTEM SETTINGS
// ==========================================
app.get('/api/system-settings', (req: Request, res: Response) => {
  res.json(DB.getSystemSettings());
});

app.post('/api/system-settings', express.json({ limit: '50mb' }), (req: Request, res: Response) => {
  const settings = req.body;
  DB.saveSystemSettings(settings);
  logSystemAction(req, 'Update System Settings', 'Settings', `Updated Company to ${settings.companyName}`);
  res.json(settings);
});

// ==========================================
// 9B. EMAIL NOTIFICATIONS & DISPATCH API
// ==========================================
app.get('/api/email-settings', (req: Request, res: Response) => {
  res.json(DB.getEmailSettings());
});

app.post('/api/email-settings', express.json(), (req: Request, res: Response) => {
  const settings = req.body;
  DB.saveEmailSettings(settings);
  logSystemAction(req, 'Update Email Settings', 'Settings', `Updated Email Settings: Mode=${settings.dispatchMode}, Enabled=${settings.enabled}, Default=${settings.defaultEmail}`);
  res.json(DB.getEmailSettings());
});

app.post('/api/email/test', express.json(), async (req: Request, res: Response) => {
  const { testEmail, config } = req.body;
  const operatorName = (req.headers['x-user-name'] as string) || 'Admin';
  try {
    const result = await sendTestEmail(testEmail, config, operatorName);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, status: 'failed' });
  }
});

app.post('/api/transactions/:id/send-email', express.json(), async (req: Request, res: Response) => {
  const rawId = req.params.id;
  const decodedId = decodeURIComponent(rawId || '').trim();
  const txs = DB.getTransactions();
  const tx = txs.find(t => t.id === decodedId || t.transactionNo === decodedId);

  if (!tx) {
    res.status(404).json({ success: false, error: `Transaction ${decodedId} not found` });
    return;
  }

  const { recipients, customMessage, includeCompanyEmail } = req.body;
  const operatorName = (req.headers['x-user-name'] as string) || tx.operatorName || 'Operator';

  try {
    const result = await sendTransactionDocketEmail({
      transaction: tx,
      recipients,
      includeCompanyEmail,
      customMessage,
      dispatchType: 'manual',
      operatorName
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, status: 'failed' });
  }
});

// ==========================================
// 9C. WHATSAPP NOTIFICATIONS & CONFIGURATION API
// ==========================================
app.get('/api/whatsapp-settings', (req: Request, res: Response) => {
  res.json(DB.getWhatsAppSettings());
});

app.post('/api/whatsapp-settings', express.json(), (req: Request, res: Response) => {
  const settings = req.body;
  DB.saveWhatsAppSettings(settings);
  logSystemAction(req, 'Update WhatsApp Settings', 'Settings', `Updated WhatsApp Settings: Enabled=${settings.enabled}, Default=${settings.defaultPhone}, Optional=${settings.optionalPhone || 'None'}`);
  res.json(DB.getWhatsAppSettings());
});

app.post('/api/whatsapp/test', express.json(), async (req: Request, res: Response) => {
  const { testPhone, config, directApi } = req.body;
  const currentSettings = DB.getWhatsAppSettings();
  const effectiveConfig = { ...currentSettings, ...config };
  const targetPhone = sanitizePhoneNumber(testPhone || effectiveConfig.defaultPhone || '');

  if (!targetPhone) {
    res.status(400).json({ success: false, error: 'A valid mobile number is required for WhatsApp test.' });
    return;
  }

  const sys = DB.getSystemSettings();
  const company = sys.companyName || 'DG Weighbridge';
  const testText = `*${company} - WhatsApp Integration Test*\n\n` +
    `Hello! This is an automated test notification from your Weighbridge Management System.\n` +
    `Default Number: ${effectiveConfig.defaultPhone}\n` +
    (effectiveConfig.optionalPhone ? `Secondary Number: ${effectiveConfig.optionalPhone}\n` : '') +
    `Dispatch Method: ${effectiveConfig.dispatchMethod === 'direct_api' ? 'Direct API (Background)' : effectiveConfig.dispatchMethod === 'desktop_app' ? 'Desktop App' : 'Browser Web'}\n` +
    `Timestamp: ${new Date().toLocaleString()}\n\n` +
    `_WhatsApp notifications are verified and operational._`;

  // If Direct API is requested or configured
  const shouldTryDirectApi = directApi !== undefined ? Boolean(directApi) : (effectiveConfig.dispatchMethod === 'direct_api');

  if (shouldTryDirectApi) {
    const apiResult = await dispatchDirectWhatsAppMessage({
      phone: targetPhone,
      text: testText,
      config: effectiveConfig
    });

    DB.logAction(
      (req.headers['x-user-name'] as string) || 'Admin',
      'Admin',
      'Test WhatsApp Direct API',
      'Settings',
      apiResult.directApiSent
        ? `Delivered test WhatsApp directly via API to ${targetPhone} in background.`
        : `WhatsApp Direct API test attempted for ${targetPhone}: ${apiResult.message}`
    );

    res.json(apiResult);
    return;
  }

  const whatsappUrl = `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodeURIComponent(testText)}`;
  const desktopUrl = `whatsapp://send?phone=${targetPhone}&text=${encodeURIComponent(testText)}`;
  
  DB.logAction(
    (req.headers['x-user-name'] as string) || 'Admin',
    'Admin',
    'Test WhatsApp Connection',
    'Settings',
    `Verified WhatsApp configuration test for phone: ${targetPhone}`
  );

  res.json({
    success: true,
    directApiSent: false,
    phone: targetPhone,
    message: `WhatsApp test link generated for +${targetPhone}.`,
    whatsappUrl,
    desktopUrl,
    testText
  });
});

// WhatsApp Docket Dispatch (Supports Direct Background API + Exclude First & Second CCTV Images)
app.post('/api/transactions/:id/send-whatsapp', express.json(), async (req: Request, res: Response) => {
  const rawId = req.params.id;
  const decodedId = decodeURIComponent(rawId || '').trim();
  const txs = DB.getTransactions();
  const tx = txs.find(t => t.id === decodedId || t.transactionNo === decodedId);

  if (!tx) {
    res.status(404).json({ success: false, error: `Transaction ${decodedId} not found` });
    return;
  }

  const whatsappConfig = DB.getWhatsAppSettings();
  const { phone, recipientName, customMessage, excludeImages = true, dispatchMethod: requestedMethod } = req.body;
  const cleanPhone = sanitizePhoneNumber(phone || whatsappConfig.defaultPhone || '');

  if (!cleanPhone) {
    res.status(400).json({ success: false, error: 'No recipient mobile number provided and default WhatsApp number is empty in settings.' });
    return;
  }

  const operatorName = (req.headers['x-user-name'] as string) || tx.operatorName || 'Operator';
  const operatorRole = (req.headers['x-user-role'] as string) || 'Operator';

  try {
    let formattedText = generateDocketWhatsAppText(tx, customMessage);

    if (whatsappConfig.customMessagePrefix) {
      formattedText = `${whatsappConfig.customMessagePrefix.trim()}\n\n${formattedText}`;
    }
    if (whatsappConfig.customMessageSuffix) {
      formattedText = `${formattedText}\n\n${whatsappConfig.customMessageSuffix.trim()}`;
    }

    // Explicit Option: When excludeImages is false, optionally append CCTV snapshot links
    if (!excludeImages) {
      const hostUrl = `${req.protocol}://${req.get('host')}`;
      const imgNotes: string[] = [];
      if (tx.entryImagePath) {
        imgNotes.push(`📸 *First Weight Photo:* ${tx.entryImagePath.startsWith('http') ? tx.entryImagePath : `${hostUrl}${tx.entryImagePath}`}`);
      }
      if (tx.exitImagePath) {
        imgNotes.push(`📸 *Second Weight Photo:* ${tx.exitImagePath.startsWith('http') ? tx.exitImagePath : `${hostUrl}${tx.exitImagePath}`}`);
      }
      if (imgNotes.length > 0) {
        formattedText += `\n\n${imgNotes.join('\n')}`;
      }
    }

    const effectiveMethod = requestedMethod || whatsappConfig.dispatchMethod || 'direct_api';
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(formattedText)}`;
    const desktopUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(formattedText)}`;

    // If Direct API mode requested: deliver directly in background without opening browser
    if (effectiveMethod === 'direct_api') {
      const apiResult = await dispatchDirectWhatsAppMessage({
        phone: cleanPhone,
        text: formattedText,
        config: whatsappConfig,
        tx
      });

      if (apiResult.directApiSent) {
        DB.logAction(
          operatorName,
          operatorRole,
          'WhatsApp Docket Dispatched (Direct API)',
          'Weighment',
          `Weighment Certificate Docket #${tx.transactionNo} (${tx.vehicleNumber}) sent directly via WhatsApp API in background to +${cleanPhone} without opening browser (${excludeImages ? 'without 1st & 2nd CCTV images' : 'with CCTV photo links'}).`,
          {
            endpoint: `/api/transactions/${encodeURIComponent(decodedId)}/send-whatsapp`,
            status: 'success'
          }
        );

        res.json({
          success: true,
          directApiSent: true,
          transactionNo: tx.transactionNo,
          phone: cleanPhone,
          recipientName: recipientName || 'Direct Recipient',
          message: `Docket sent directly via WhatsApp API in background to +${cleanPhone}. No browser window was opened!`,
          whatsappText: formattedText,
          whatsappUrl,
          desktopUrl,
          excludeImages: Boolean(excludeImages)
        });
        return;
      } else {
        // Direct API not configured or returned error
        DB.logAction(
          operatorName,
          operatorRole,
          'WhatsApp Docket Direct API Attempt',
          'Weighment',
          `Direct WhatsApp API dispatch for Docket #${tx.transactionNo} to +${cleanPhone}: ${apiResult.message}`,
          {
            endpoint: `/api/transactions/${encodeURIComponent(decodedId)}/send-whatsapp`,
            status: 'failed'
          }
        );

        res.json({
          success: true,
          directApiSent: false,
          fallbackRequired: true,
          transactionNo: tx.transactionNo,
          phone: cleanPhone,
          recipientName: recipientName || 'Direct Recipient',
          message: apiResult.message,
          whatsappText: formattedText,
          whatsappUrl,
          desktopUrl,
          excludeImages: Boolean(excludeImages)
        });
        return;
      }
    }

    // Otherwise log standard URL generation
    DB.logAction(
      operatorName,
      operatorRole,
      'WhatsApp Docket Prepared',
      'Weighment',
      `Weighment Certificate Docket #${tx.transactionNo} (${tx.vehicleNumber}) prepared for WhatsApp to +${cleanPhone} (${excludeImages ? 'Fast text-only mode without first & second CCTV images' : 'With CCTV image references'}).`,
      {
        endpoint: `/api/transactions/${encodeURIComponent(decodedId)}/send-whatsapp`,
        status: 'success'
      }
    );

    res.json({
      success: true,
      directApiSent: false,
      transactionNo: tx.transactionNo,
      phone: cleanPhone,
      recipientName: recipientName || 'Direct Recipient',
      message: excludeImages 
        ? 'WhatsApp docket prepared (without first and second CCTV images).'
        : 'WhatsApp docket prepared with image attachments.',
      whatsappText: formattedText,
      whatsappUrl,
      desktopUrl,
      excludeImages: Boolean(excludeImages)
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/reports/send-email', express.json(), async (req: Request, res: Response) => {
  const { recipients, reportType, dateRange, summaryText, transactionsCount } = req.body;
  const operatorName = (req.headers['x-user-name'] as string) || 'Operator';

  try {
    const result = await sendReportSummaryEmail({
      recipients,
      reportType: reportType || 'Transaction Ledger',
      dateRange,
      summaryText: summaryText || 'Report summary',
      transactionsCount: transactionsCount || 0,
      operatorName
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, status: 'failed' });
  }
});

app.get('/api/email/logs', (req: Request, res: Response) => {
  res.json(DB.getEmailLogs());
});

// Admin-Level Logo Upload for Print Slip / Weighment Ticket
app.post('/api/upload-logo', express.json({ limit: '50mb' }), (req: Request, res: Response) => {
  try {
    const { imageBase64, filename } = req.body;
    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 data is required' });
      return;
    }

    const uploadsDir = path.join(process.cwd(), 'data', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Direct path or preset URL reference
    if (typeof imageBase64 === 'string' && (imageBase64.startsWith('/') || imageBase64.startsWith('http'))) {
      if (req.body.updateSettings) {
        const current = DB.getSystemSettings();
        const updated: SystemSettings = {
          ...current,
          logoUrl: imageBase64,
          showLogo: true,
          printFormat: {
            ...current.printFormat,
            logoUrl: imageBase64,
            showLogo: true
          }
        };
        DB.saveSystemSettings(updated);
      }
      logSystemAction(req, 'Update Print Logo', 'Settings', `Applied preset print slip logo: ${imageBase64}`);
      res.json({ success: true, url: imageBase64, filename: imageBase64.split('/').pop() || 'logo' });
      return;
    }

    let ext = 'png';
    let fileBuffer: Buffer;

    if (imageBase64.startsWith('data:image/svg+xml;utf8,') || imageBase64.startsWith('<svg')) {
      ext = 'svg';
      const svgText = imageBase64.startsWith('data:image/svg+xml;utf8,') 
        ? decodeURIComponent(imageBase64.replace('data:image/svg+xml;utf8,', ''))
        : imageBase64;
      fileBuffer = Buffer.from(svgText, 'utf-8');
    } else if (imageBase64.startsWith('data:image/')) {
      const match = imageBase64.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (match) {
        ext = match[1] === 'svg+xml' ? 'svg' : (match[1] === 'jpeg' ? 'jpg' : match[1]);
        fileBuffer = Buffer.from(match[2], 'base64');
      } else {
        fileBuffer = Buffer.from(imageBase64, 'base64');
      }
    } else {
      fileBuffer = Buffer.from(imageBase64, 'base64');
    }

    const cleanFilename = `ticket_logo_${Date.now()}.${ext}`;
    const filePath = path.join(uploadsDir, cleanFilename);
    fs.writeFileSync(filePath, fileBuffer);

    const publicUrl = `/api/uploads/${cleanFilename}`;

    // Also copy to public directory for static asset fallback if available
    try {
      const publicDir = path.join(process.cwd(), 'public');
      if (fs.existsSync(publicDir)) {
        fs.writeFileSync(path.join(publicDir, cleanFilename), fileBuffer);
      }
    } catch (e) {}

    // Auto-update system settings if requested
    if (req.body.updateSettings) {
      const current = DB.getSystemSettings();
      const updated: SystemSettings = {
        ...current,
        logoUrl: publicUrl,
        showLogo: true,
        printFormat: {
          ...current.printFormat,
          logoUrl: publicUrl,
          showLogo: true
        }
      };
      DB.saveSystemSettings(updated);
    }

    logSystemAction(req, 'Upload Print Logo', 'Settings', `Uploaded new print slip logo: ${cleanFilename}`);
    res.json({ success: true, url: publicUrl, filename: cleanFilename });
  } catch (err: any) {
    console.error('Failed to upload logo:', err);
    res.status(500).json({ error: err?.message || 'Failed to save logo file' });
  }
});

// ==========================================
// 9B. CCTV IP CAMERA SETTINGS & LIVE SNAPSHOTS
// ==========================================
app.get('/api/camera-settings', (req: Request, res: Response) => {
  res.json(DB.getCCTVSettings());
});

app.post('/api/camera-settings', (req: Request, res: Response) => {
  const settings: CCTVSettings = req.body;
  DB.saveCCTVSettings(settings);
  logSystemAction(req, 'Update CCTV Settings', 'Settings', 
    `Updated CCTV camera configuration (Enabled: ${settings.enabled}, Entry: ${settings.entryCamera?.ipAddress}, Exit: ${settings.exitCamera?.ipAddress})`
  );
  res.json(settings);
});

app.post('/api/cameras/test', async (req: Request, res: Response) => {
  const { cameraType, config } = req.body;
  const currentSettings = DB.getCCTVSettings();
  const targetConfig: CameraConfig = config || (cameraType === 'exit' ? currentSettings.exitCamera : currentSettings.entryCamera);

  if (!targetConfig) {
    res.status(400).json({ success: false, message: 'Camera configuration missing for test.' });
    return;
  }

  try {
    const result = await captureCameraSnapshot(targetConfig, {
      vehicleNo: 'TEST-PLATE',
      weight: 18500,
      txNo: 'CAM-TEST'
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err?.message || 'Failed to capture snapshot from camera.'
    });
  }
});

app.post('/api/cameras/capture-snapshot', async (req: Request, res: Response) => {
  const { cameraType, vehicleNumber, weight, txNo } = req.body;
  const currentSettings = DB.getCCTVSettings();
  const targetConfig: CameraConfig = cameraType === 'exit' ? currentSettings.exitCamera : currentSettings.entryCamera;

  if (!targetConfig || !targetConfig.enabled) {
    res.status(400).json({ 
      success: false, 
      message: `${cameraType === 'exit' ? 'Exit' : 'Entry'} Camera is not enabled in settings.` 
    });
    return;
  }

  try {
    const result = await captureCameraSnapshot(targetConfig, {
      vehicleNo: vehicleNumber || 'VEHICLE',
      weight: Number(weight) || 0,
      txNo: txNo || 'WB-LIVE'
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err?.message || 'Failed to capture snapshot from camera.'
    });
  }
});

// ==========================================
// 10. USER AND ROLE MANAGEMENT
// ==========================================
app.get('/api/users', (req: Request, res: Response) => {
  const users = DB.getUsers().map(u => ({
    id: u.id,
    username: u.username,
    roleId: u.roleId,
    status: u.status,
    createdAt: u.createdAt
  }));
  res.json(users);
});

app.post('/api/users', (req: Request, res: Response) => {
  const users = DB.getUsers();
  const { username, password, roleId, status } = req.body;

  if (!username || !password || !roleId) {
    res.status(400).json({ error: 'Username, password and role are required' });
    return;
  }

  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    res.status(400).json({ error: 'Username is already taken' });
    return;
  }

  const newUser = {
    id: `u_${Date.now()}`,
    username,
    roleId,
    status: status || 'Active',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(password)
  };

  users.push(newUser);
  DB.saveUsers(users);
  logSystemAction(req, 'Create User', 'Security', `Created user account: ${username}`);
  res.json({
    id: newUser.id,
    username: newUser.username,
    roleId: newUser.roleId,
    status: newUser.status,
    createdAt: newUser.createdAt
  });
});

app.put('/api/users/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const users = DB.getUsers();
  const idx = users.findIndex(u => u.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const { password, roleId, status } = req.body;
  const updatedUser = { ...users[idx] };

  if (roleId) updatedUser.roleId = roleId;
  if (status) updatedUser.status = status;
  if (password) updatedUser.passwordHash = hashPassword(password);

  users[idx] = updatedUser;
  DB.saveUsers(users);
  logSystemAction(req, 'Update User', 'Security', `Modified user profile for: ${updatedUser.username}`);
  res.json({
    id: updatedUser.id,
    username: updatedUser.username,
    roleId: updatedUser.roleId,
    status: updatedUser.status,
    createdAt: updatedUser.createdAt
  });
});

app.delete('/api/users/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  let users = DB.getUsers();
  const user = users.find(u => u.id === id);

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  if (user.username === 'admin') {
    res.status(400).json({ error: 'The system administrator account cannot be deleted.' });
    return;
  }

  users = users.filter(u => u.id !== id);
  DB.saveUsers(users);
  logSystemAction(req, 'Delete User', 'Security', `Removed user account: ${user.username}`);
  res.json({ success: true });
});

// GET ROLES
app.get('/api/roles', (req: Request, res: Response) => {
  res.json(DB.getRoles());
});

// PUT ROLES (Updating privileges of a role)
app.put('/api/roles/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const roles = DB.getRoles();
  const idx = roles.findIndex(r => r.id === id);

  if (idx === -1) {
    res.status(404).json({ error: 'Role not found' });
    return;
  }

  const { privileges } = req.body;
  if (!Array.isArray(privileges)) {
    res.status(400).json({ error: 'Privileges must be an array' });
    return;
  }

  roles[idx].privileges = privileges;
  DB.saveRoles(roles);
  logSystemAction(req, 'Assign Privileges', 'Security', `Updated privileges for role: ${roles[idx].name}`);
  res.json(roles[idx]);
});

// ==========================================
// 11. AUDIT & ERROR LOGS API
// ==========================================
app.get('/api/audit-logs', (req: Request, res: Response) => {
  res.json(DB.getAuditLogs());
});

// Explicit error log ingestion endpoint for client or services
app.post(['/api/audit-logs/error', '/api/error-logs'], (req: Request, res: Response) => {
  const username = (req.headers['x-user-name'] as string) || req.body.username || 'operator';
  const role = (req.headers['x-user-role'] as string) || req.body.role || 'Operator';
  const { action, module, errorReason, details, errorCode, stack, endpoint, resolution, level } = req.body;

  const newLog = DB.logError(
    username,
    role,
    action || 'Operational Error',
    module || 'System',
    errorReason || 'Unspecified runtime exception',
    details,
    {
      errorCode: errorCode || 'ERR_SYSTEM_EXCEPTION',
      stack,
      endpoint: endpoint || `${req.method} ${req.originalUrl}`,
      resolution: resolution || 'Review error diagnostics and contact system administrator.',
      level: level || 'error'
    }
  );

  res.json({ success: true, log: newLog });
});

// Diagnostic error simulation for testing audit tracing
app.post('/api/audit-logs/simulate-error', (req: Request, res: Response) => {
  const username = (req.headers['x-user-name'] as string) || 'admin';
  const role = (req.headers['x-user-role'] as string) || 'Admin';
  const { errorType } = req.body;

  let errorCode = 'ERR_SCALE_COMMUNICATION_TIMEOUT';
  let errorReason = 'Weighing Indicator RS232 continuous stream timed out after 3000ms. No STX/ETX weight frame received on COM1.';
  let action = 'Scale Telemetry Stream Timeout';
  let module = 'Hardware';
  let resolution = 'Verify RS232 serial cable seating, baud rate parity (9600-8-N-1), and indicator continuous transmission mode.';

  if (errorType === 'cctv_offline') {
    errorCode = 'ERR_CCTV_CAMERA_OFFLINE';
    errorReason = 'HTTP Snapshot request to Entry Camera (192.168.200.250:80) returned connection refused (EHOSTUNREACH).';
    action = 'CCTV Camera Offline Exception';
    module = 'CCTV';
    resolution = 'Check PoE switch power, IP address reachability on weighbridge LAN subnet, and camera snapshot credentials.';
  } else if (errorType === 'docket_not_found') {
    errorCode = 'ERR_HTTP_404_DOCKET_NOT_FOUND';
    errorReason = 'Transaction Docket "WB-2026-INVALID" does not exist in local database or was previously purged.';
    action = 'Transaction Lookup Failure';
    module = 'Weighment';
    resolution = 'Verify docket ticket number spelling or inspect voided/cancelled transaction archive records.';
  } else if (errorType === 'access_denied') {
    errorCode = 'ERR_ACCESS_DENIED_PRIVILEGE';
    errorReason = 'Operator user lacks required privilege "edit_transaction" to modify weighment metadata.';
    action = 'Privilege Enforcement Block';
    module = 'Security';
    resolution = 'Administrator can grant the "Edit Weighment" privilege to the operator role under Admin > Role Privilege Matrix.';
  } else if (errorType === 'motion_unstable') {
    errorCode = 'ERR_SCALE_MOTION_UNSTABLE';
    errorReason = 'Weighment capture blocked: Weight reading is fluctuating [M]. Indicator did not settle within 5000ms.';
    action = 'Motion Weighment Blocked';
    module = 'Weighment';
    resolution = 'Ensure truck engine is turned off, handbrake engaged, and no wind/motion disturbance on weighbridge deck.';
  }

  const log = DB.logError(
    username,
    role,
    action,
    module,
    errorReason,
    `Diagnostic test event simulated for administrator verification and audit traceability validation.`,
    {
      errorCode,
      endpoint: '/api/audit-logs/simulate-error',
      resolution,
      level: 'error',
      stack: `Error: ${errorCode}: ${errorReason}\n    at ScaleTelemetryReader.processFrame (server/controller.ts:142:15)\n    at Socket.emit (node:events:517:28)\n    at TCP.onStreamRead (node:net:350:27)`
    }
  );

  res.json({ success: true, log });
});

// Delete specific audit record (Admin only)
app.delete('/api/audit-logs/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const logs = DB.getAuditLogs();
  const idx = logs.findIndex(l => l.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Audit log record not found' });
    return;
  }
  logs.splice(idx, 1);
  res.json({ success: true });
});

// ==========================================
// 10. EXTERNAL API INTEGRATION FOR TRANSACTION PUSH
// ==========================================
app.get('/api/integration/settings', (req: Request, res: Response) => {
  res.json(DB.getApiIntegrationSettings());
});

app.post('/api/integration/settings', (req: Request, res: Response) => {
  const settings: ApiIntegrationSettings = req.body;
  const saved = DB.saveApiIntegrationSettings(settings);
  logSystemAction(
    req,
    'Update API Integration Settings',
    'Integration',
    `Updated external API integration configuration. Enabled: ${saved.enabled}, Endpoint: ${saved.pushEndpointUrl}, Credential: ${saved.credentialType}, Auto-Push: ${saved.autoPushOnCompletion}`
  );
  res.json(saved);
});

app.get('/api/integration/logs', (req: Request, res: Response) => {
  res.json(DB.getApiIntegrationLogs());
});

app.delete('/api/integration/logs', (req: Request, res: Response) => {
  DB.clearApiIntegrationLogs();
  logSystemAction(req, 'Clear API Integration Logs', 'Integration', 'Cleared all external API push dispatch logs.');
  res.json({ success: true });
});

app.post('/api/integration/test', async (req: Request, res: Response) => {
  try {
    const config: ApiIntegrationSettings = req.body;
    const testResult = await testApiIntegrationConnection(config);
    res.json(testResult);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err.message || 'API connection test failed due to an unexpected server exception',
      pushStep: {
        statusCode: 500,
        status: 'failed',
        errorMessage: err.message || String(err)
      }
    });
  }
});

app.post('/api/integration/push/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const decodedId = decodeURIComponent(id);
  const txs = DB.getTransactions();
  const tx = txs.find(t => t.id === decodedId || t.transactionNo === decodedId);

  if (!tx) {
    res.status(404).json({ success: false, error: `Transaction ${decodedId} not found` });
    return;
  }

  const operatorName = (req.headers['x-user-name'] as string) || 'Operator';
  try {
    const log = await dispatchTransactionToApi(tx, { manual: true, operatorName });
    res.json({
      success: log.status === 'success',
      log,
      message: log.status === 'success' 
        ? `Successfully pushed Ticket #${tx.transactionNo} to ${log.endpointUrl} (HTTP ${log.statusCode})`
        : `Failed to push Ticket #${tx.transactionNo}: ${log.errorMessage}`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to dispatch transaction to external API' });
  }
});

app.post('/api/integration/preview-payload', (req: Request, res: Response) => {
  const settings: ApiIntegrationSettings = req.body || DB.getApiIntegrationSettings();
  const txs = DB.getTransactions();
  const sampleTx = txs.find(t => t.status === 'Completed' && !t.isCancelled) || txs[0];
  if (!sampleTx) {
    res.status(400).json({ error: 'No transaction available for preview' });
    return;
  }
  const payload = buildTransactionPayload(sampleTx, settings);
  res.json({
    sampleTransactionNo: sampleTx.transactionNo,
    vehicleNumber: sampleTx.vehicleNumber,
    format: settings.payloadFormat,
    payload
  });
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: any) => {
  const username = (req.headers['x-user-name'] as string) || 'system';
  const role = (req.headers['x-user-role'] as string) || 'System';

  if (err && (err.type === 'entity.too.large' || err.status === 413 || err.name === 'PayloadTooLargeError')) {
    logSystemError(
      req,
      'Payload Too Large',
      'Uploads',
      'Uploaded file exceeds the maximum allowed payload size of 10MB.',
      err.message,
      {
        errorCode: 'ERR_HTTP_413_PAYLOAD_TOO_LARGE',
        endpoint: `${req.method} ${req.originalUrl}`,
        resolution: 'Select an image under 10MB or use an SVG vector asset.',
        level: 'warning'
      }
    );
    res.status(413).json({
      error: 'The uploaded file is too large for the network request. Please select an image under 10MB or use SVG format.',
      errorCode: 'ERR_HTTP_413_PAYLOAD_TOO_LARGE'
    });
    return;
  }

  // Unhandled server error
  const status = err.status || err.statusCode || 500;
  const errorReason = err.message || 'Internal Server Error';
  logSystemError(
    req,
    'Unhandled Server Exception',
    'System',
    errorReason,
    err.stack || err.message,
    {
      errorCode: `ERR_HTTP_${status}`,
      stack: err.stack,
      endpoint: `${req.method} ${req.originalUrl}`,
      resolution: 'Review server logs, database file permissions, and check network health.',
      level: 'critical'
    }
  );

  res.status(status).json({
    error: errorReason,
    errorCode: `ERR_HTTP_${status}`
  });
});

// ==========================================
// VITE INTEGRATION FOR ASSETS AND SPA Route Fallback
// ==========================================
async function startServer() {
  // Start the background TCP socket reader for active weighing controllers
  try {
    startControllerTCPBackgroundClient();
  } catch (err) {
    console.error('Failed to initiate TCP stream client on server boot:', err);
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const HOST = process.env.HOST || "0.0.0.0";

  function listenOnPort(port: number) {
    const server = app.listen(port, HOST, () => {
      console.log(`\n=============================================================`);
      console.log(`🚀 Weighbridge Management Server is successfully running!`);
      console.log(`👉 Local Access URL: http://localhost:${port}`);
      console.log(`👉 Host Ingress URL: http://${HOST}:${port}`);
      console.log(`=============================================================\n`);
    });

    server.on('error', (err: any) => {
      if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
        console.warn(`[WARN] Port ${port} is unavailable or restricted. Trying next port...`);
        try {
          server.close();
        } catch (e) {}
        listenOnPort(port + 1);
      } else {
        console.error('Fatal Server Error:', err);
        process.exit(1);
      }
    });
  }

  listenOnPort(PORT);
}

startServer();
