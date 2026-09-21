import React, { useState, useEffect } from 'react';
import { 
  Database, Plus, Edit2, Trash2, Search, Filter, RefreshCw, X, Check, ShieldAlert,
  Truck, Building2, Package, TruckIcon, UserSquare2, Eye, Tag,
  Scale, Radio, MapPin, Navigation, Download, AlertTriangle, CheckCircle2, Sliders,
  ArrowUpRight, ArrowDownLeft
} from 'lucide-react';
import { api } from '../utils/api';
import { Vehicle, Customer, Material, Transporter, Driver, Source, Destination, WeighingControllerSettings } from '../types';
import SearchableSelect from './SearchableSelect';

interface MasterViewsProps {
  initialTab?: string;
  userPrivileges: string[];
}

export default function MasterViews({ initialTab = 'vehicles', userPrivileges }: MasterViewsProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Tables State
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);

  // Form Modals State
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'add' | 'edit'>('add');
  const [editId, setEditId] = useState<string | null>(null);

  // Individual record form values
  const [vehicleForm, setVehicleForm] = useState<Partial<Vehicle>>({
    vehicleNumber: '', rfidTag: '', vehicleType: '10-Wheeler Truck', tareWeight: 0,
    defaultCustomerId: '', defaultMaterialId: '', defaultTransporterId: '', defaultDriverId: '',
    defaultSource: '', defaultDestination: '', status: 'Active'
  });
  const [customerForm, setCustomerForm] = useState<Partial<Customer>>({
    customerCode: '', customerName: '', address: '', contactPerson: '', phone: '', email: '', companyType: 'Customer', status: 'Active'
  });
  const [companyTypeFilter, setCompanyTypeFilter] = useState<'All' | 'Customer' | 'Supplier'>('All');
  const [materialForm, setMaterialForm] = useState<Partial<Material>>({
    materialCode: '', materialName: '', unit: 'MT', description: '', status: 'Active'
  });
  const [transporterForm, setTransporterForm] = useState<Partial<Transporter>>({
    transporterCode: '', transporterName: '', phone: '', email: '', status: 'Active'
  });
  const [driverForm, setDriverForm] = useState<Partial<Driver>>({
    driverName: '', mobileNumber: '', licenseNumber: '', transporterName: '', status: 'Active'
  });
  const [sourceForm, setSourceForm] = useState<Partial<Source>>({
    sourceCode: '', sourceName: '', location: '', contactPerson: '', phone: '', status: 'Active'
  });
  const [destinationForm, setDestinationForm] = useState<Partial<Destination>>({
    destinationCode: '', destinationName: '', location: '', contactPerson: '', phone: '', status: 'Active'
  });

  // Weighing Controller & Live Tare Weight State
  const [controllerSettings, setControllerSettings] = useState<WeighingControllerSettings | null>(null);
  const [liveScaleWeight, setLiveScaleWeight] = useState<number>(0);
  const [isScaleConnected, setIsScaleConnected] = useState<boolean>(false);
  const [isScaleStable, setIsScaleStable] = useState<boolean>(true);
  const [scaleReadingLoading, setScaleReadingLoading] = useState<boolean>(false);
  const [tareCaptureFeedback, setTareCaptureFeedback] = useState<string>('');

  // Fetch all databases
  const fetchAllData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [v, c, m, t, d, s, dst] = await Promise.all([
        api.getVehicles(),
        api.getCustomers(),
        api.getMaterials(),
        api.getTransporters(),
        api.getDrivers(),
        api.getSources(),
        api.getDestinations()
      ]);
      setVehicles(v);
      setCustomers(c);
      setMaterials(m);
      setTransporters(t);
      setDrivers(d);
      setSources(s);
      setDestinations(dst);

      // Also check controller settings for weighing scale integration
      try {
        const ctrl = await api.getControllerSettings();
        if (ctrl) {
          setControllerSettings(ctrl);
          if (ctrl.status === 'Connected') {
            setIsScaleConnected(true);
          }
        }
      } catch (err) {
        // Controller settings optional
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to sync master databases');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [activeTab]);

  // Poll live weight from controller periodically when on vehicles tab
  useEffect(() => {
    let timer: NodeJS.Timeout;
    const fetchLiveScale = async () => {
      try {
        const scale = await api.getLiveWeight();
        setLiveScaleWeight(scale.weight || 0);
        const connected = Boolean((scale as any).isSocketActive || controllerSettings?.status === 'Connected');
        setIsScaleConnected(connected);
        if (scale.isStable !== undefined) {
          setIsScaleStable(scale.isStable);
        }
      } catch (err) {
        // scale offline
      }
    };

    if (activeTab === 'vehicles') {
      fetchLiveScale();
      timer = setInterval(fetchLiveScale, 1500);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeTab, controllerSettings?.status]);

  // Capture tare weight from controller into vehicle form
  const handleCaptureTareFromController = async () => {
    setScaleReadingLoading(true);
    setTareCaptureFeedback('');
    try {
      const scale = await api.getLiveWeight();
      const weight = scale.weight !== undefined ? scale.weight : liveScaleWeight;
      const connected = Boolean((scale as any).isSocketActive || controllerSettings?.status === 'Connected');
      setIsScaleConnected(connected);

      if (!connected && weight === 0) {
        setErrorMsg('Weighing controller is not connected. Please enter tare weight manually.');
        return;
      }

      setVehicleForm(prev => ({ ...prev, tareWeight: weight }));
      setTareCaptureFeedback(`Captured ${weight.toLocaleString()} kg from scale controller (${scale.isStable !== false ? 'STABLE' : 'MOTION'})`);
      setTimeout(() => setTareCaptureFeedback(''), 4000);
    } catch (err: any) {
      setErrorMsg('Failed to read from controller. Manual tare entry available.');
    } finally {
      setScaleReadingLoading(false);
    }
  };

  // Re-check / test controller connection
  const handleCheckControllerConnection = async () => {
    setScaleReadingLoading(true);
    try {
      const [ctrl, scale] = await Promise.all([
        api.getControllerSettings(),
        api.getLiveWeight()
      ]);
      setControllerSettings(ctrl);
      setLiveScaleWeight(scale.weight || 0);
      const connected = Boolean((scale as any).isSocketActive || ctrl.status === 'Connected');
      setIsScaleConnected(connected);
      if (connected) {
        showFeedback(`Controller Online (${ctrl.ipAddress || 'Scale'}:${ctrl.portNumber || ''}). Live weight: ${scale.weight.toLocaleString()} kg.`);
      } else {
        showFeedback('', 'Weighing controller is currently OFFLINE / Unreachable.');
      }
    } catch (err: any) {
      setIsScaleConnected(false);
      showFeedback('', 'Controller communication error. Manual entry active.');
    } finally {
      setScaleReadingLoading(false);
    }
  };

  // Unique suggestions for Data Source & Destination
  const uniqueSources = Array.from(new Set([
    ...sources.map(s => s.sourceName),
    'Quarry Pit #4', 'Mine Shaft North', 'Silo Yard A', 'Central Depot', 'Dock Berth 2',
    ...vehicles.map(v => v.defaultSource).filter(Boolean)
  ])) as string[];

  const uniqueDestinations = Array.from(new Set([
    ...destinations.map(d => d.destinationName),
    'Pune Plant Bay 2', 'Blast Furnace #1', 'Harbor Terminal 3', 'Warehouse East', 'Export Railhead',
    ...vehicles.map(v => v.defaultDestination).filter(Boolean)
  ])) as string[];

  const hasWritePrivilege = () => {
    if (activeTab === 'sources') return userPrivileges.includes('manage_sources') || userPrivileges.includes('manage_vehicles');
    if (activeTab === 'destinations') return userPrivileges.includes('manage_destinations') || userPrivileges.includes('manage_vehicles');
    return userPrivileges.includes('manage_vehicles'); // Unified write checks
  };

  const showFeedback = (success: string, error: string = '') => {
    if (success) {
      setSuccessMsg(success);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
    if (error) {
      setErrorMsg(error);
      setTimeout(() => setErrorMsg(''), 6000);
    }
  };

  // Delete Action
  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you absolutely sure you want to delete this master entry? This action is permanent.')) return;
    setErrorMsg('');
    try {
      if (activeTab === 'vehicles') {
        await api.deleteVehicle(id);
      } else if (activeTab === 'customers') {
        await api.deleteCustomer(id);
      } else if (activeTab === 'materials') {
        await api.deleteMaterial(id);
      } else if (activeTab === 'transporters') {
        await api.deleteTransporter(id);
      } else if (activeTab === 'drivers') {
        await api.deleteDriver(id);
      } else if (activeTab === 'sources') {
        await api.deleteSource(id);
      } else if (activeTab === 'destinations') {
        await api.deleteDestination(id);
      }
      showFeedback('Entry deleted successfully');
      fetchAllData();
    } catch (e: any) {
      showFeedback('', e.message);
    }
  };

  // Open Form Dialogs
  const openAddModal = () => {
    if (!hasWritePrivilege()) {
      alert('Access Denied: Your role does not possess permissions to edit master data.');
      return;
    }
    setErrorMsg('');
    setModalType('add');
    setEditId(null);
    
    // reset form builders
    setVehicleForm({ 
      vehicleNumber: '', 
      rfidTag: '', 
      vehicleType: '10-Wheeler Truck', 
      tareWeight: 0, 
      defaultCustomerId: '', 
      defaultMaterialId: '', 
      defaultTransporterId: '', 
      defaultDriverId: '', 
      defaultSource: '',
      defaultDestination: '',
      status: 'Active' 
    });
    setCustomerForm({ customerCode: '', customerName: '', address: '', contactPerson: '', phone: '', email: '', companyType: 'Customer', status: 'Active' });
    setMaterialForm({ materialCode: '', materialName: '', unit: 'MT', description: '', status: 'Active' });
    setTransporterForm({ transporterCode: '', transporterName: '', phone: '', email: '', status: 'Active' });
    setDriverForm({ driverName: '', mobileNumber: '', licenseNumber: '', transporterName: '', status: 'Active' });
    setSourceForm({ sourceCode: '', sourceName: '', location: '', contactPerson: '', phone: '', status: 'Active' });
    setDestinationForm({ destinationCode: '', destinationName: '', location: '', contactPerson: '', phone: '', status: 'Active' });

    setShowModal(true);
  };

  const openEditModal = (record: any) => {
    if (!hasWritePrivilege()) {
      alert('Access Denied: Your role does not possess permissions to edit master data.');
      return;
    }
    setErrorMsg('');
    setModalType('edit');
    setEditId(record.id || record.licenseNumber); // fallback driver primary

    if (activeTab === 'vehicles') {
      setVehicleForm({
        ...record,
        defaultSource: record.defaultSource || '',
        defaultDestination: record.defaultDestination || ''
      });
    } else if (activeTab === 'customers') {
      setCustomerForm({
        ...record,
        companyType: record.companyType || 'Customer'
      });
    } else if (activeTab === 'materials') {
      setMaterialForm(record);
    } else if (activeTab === 'transporters') {
      setTransporterForm(record);
    } else if (activeTab === 'drivers') {
      setDriverForm(record);
    } else if (activeTab === 'sources') {
      setSourceForm(record);
    } else if (activeTab === 'destinations') {
      setDestinationForm(record);
    }

    setShowModal(true);
  };

  // Submit master entry forms
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (activeTab === 'vehicles') {
        if (!vehicleForm.vehicleNumber) throw new Error('Vehicle Number is required');
        if (modalType === 'add') {
          await api.addVehicle(vehicleForm);
        } else {
          await api.updateVehicle(editId!, vehicleForm);
        }
      } else if (activeTab === 'customers') {
        if (!customerForm.customerCode || !customerForm.customerName) throw new Error('Company Code and Company Name are required');
        const companyPayload = {
          ...customerForm,
          companyType: customerForm.companyType || 'Customer'
        };
        if (modalType === 'add') {
          await api.addCustomer(companyPayload);
        } else {
          await api.updateCustomer(editId!, companyPayload);
        }
      } else if (activeTab === 'materials') {
        if (!materialForm.materialCode || !materialForm.materialName) throw new Error('Code and Name are required');
        if (modalType === 'add') {
          await api.addMaterial(materialForm);
        } else {
          await api.updateMaterial(editId!, materialForm);
        }
      } else if (activeTab === 'transporters') {
        if (!transporterForm.transporterCode || !transporterForm.transporterName) throw new Error('Code and Name are required');
        if (modalType === 'add') {
          await api.addTransporter(transporterForm);
        } else {
          await api.updateTransporter(editId!, transporterForm);
        }
      } else if (activeTab === 'drivers') {
        if (!driverForm.driverName || !driverForm.licenseNumber) throw new Error('Name and License Number are required');
        if (modalType === 'add') {
          await api.addDriver(driverForm);
        } else {
          await api.updateDriver(editId!, driverForm);
        }
      } else if (activeTab === 'sources') {
        if (!sourceForm.sourceCode || !sourceForm.sourceName) throw new Error('Source Code and Name are required');
        if (modalType === 'add') {
          await api.addSource(sourceForm);
        } else {
          await api.updateSource(editId!, sourceForm);
        }
      } else if (activeTab === 'destinations') {
        if (!destinationForm.destinationCode || !destinationForm.destinationName) throw new Error('Destination Code and Name are required');
        if (modalType === 'add') {
          await api.addDestination(destinationForm);
        } else {
          await api.updateDestination(editId!, destinationForm);
        }
      }

      showFeedback(`Entry ${modalType === 'add' ? 'created' : 'modified'} successfully`);
      setShowModal(false);
      fetchAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Validation Failed');
    }
  };

  // Render Forms Inside Modal
  const renderFormFields = () => {
    if (activeTab === 'vehicles') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Vehicle Registration Number *</label>
              <input 
                type="text" 
                required
                placeholder="MH-12-AB-1234"
                value={vehicleForm.vehicleNumber}
                onChange={e => setVehicleForm({...vehicleForm, vehicleNumber: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">RFID Tag Serial</label>
              <input 
                type="text" 
                placeholder="RFID0000X"
                value={vehicleForm.rfidTag}
                onChange={e => setVehicleForm({...vehicleForm, rfidTag: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Vehicle Chassis Type</label>
              <select 
                value={vehicleForm.vehicleType}
                onChange={e => setVehicleForm({...vehicleForm, vehicleType: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="6-Wheeler Dumper">6-Wheeler Dumper</option>
                <option value="10-Wheeler Truck">10-Wheeler Truck</option>
                <option value="12-Wheeler Tipper">12-Wheeler Tipper</option>
                <option value="14-Wheeler Trailer">14-Wheeler Trailer</option>
                <option value="18-Wheeler Trailer">18-Wheeler Trailer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Tare Weight Source</label>
              <div className="mt-1 p-2.5 bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>{isScaleConnected ? 'Scale Controller Detected' : 'Manual Entry Active'}</span>
                <span className={`w-2 h-2 rounded-full ${isScaleConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`}></span>
              </div>
            </div>
          </div>

          {/* Dedicated Tare Weight Controller & Entry Section */}
          <div className="bg-slate-50 border-2 border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-slate-900" />
                <span className="text-xs font-black text-slate-900 uppercase font-mono tracking-wider">
                  Tare Weight Configuration
                </span>
              </div>
              
              {/* Controller Connection Status Indicator */}
              <div className="flex items-center gap-2">
                {isScaleConnected ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black font-mono text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    CONTROLLER CONNECTED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black font-mono text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                    <Radio className="w-2.5 h-2.5 text-amber-600" />
                    CONTROLLER OFFLINE
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCheckControllerConnection}
                  disabled={scaleReadingLoading}
                  title="Check / Refresh Controller Connection"
                  className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scaleReadingLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Read Tare from Controller (if connected) */}
            {isScaleConnected ? (
              <div className="bg-white border border-emerald-200 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">
                    Scale Link: <strong className="font-mono text-slate-900">{controllerSettings?.ipAddress || 'Weighing Controller'}:{controllerSettings?.portNumber || '8001'}</strong>
                  </span>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${isScaleStable ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {isScaleStable ? '● SCALE STABLE' : '▲ SCALE MOTION'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 bg-slate-900 text-white rounded-lg px-3.5 py-2.5">
                  <div>
                    <span className="text-[10px] uppercase font-mono font-bold text-slate-400 block">Live Controller Weight</span>
                    <span className="text-xl font-black font-mono tracking-tight text-emerald-400">
                      {liveScaleWeight.toLocaleString()} <span className="text-xs text-slate-400">kg</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCaptureTareFromController}
                    disabled={scaleReadingLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#F97316] hover:bg-orange-600 active:scale-95 text-white text-xs font-black uppercase font-mono rounded shadow transition-all"
                  >
                    <Download className="w-3.5 h-3.5" /> Read Tare from Controller
                  </button>
                </div>

                {tareCaptureFeedback && (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 p-1.5 rounded border border-emerald-200">
                    <Check className="w-3.5 h-3.5 text-emerald-600" /> {tareCaptureFeedback}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Weighing Controller Disconnected</p>
                  <p className="text-[11px] text-amber-800">
                    No active controller link detected. Manual entry of tare weight is enabled below.
                  </p>
                </div>
              </div>
            )}

            {/* Tare Weight Input Field (allows manual entry or review of controller-read value) */}
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 uppercase">
                  Vehicle Tare Weight (kg) *
                </label>
                <span className="text-[10px] text-slate-500 font-medium">
                  {isScaleConnected ? 'Read from controller above or edit manually' : 'Enter known tare weight manually'}
                </span>
              </div>
              <div className="relative mt-1">
                <input 
                  type="number" 
                  required
                  min="0"
                  step="1"
                  value={vehicleForm.tareWeight !== undefined ? vehicleForm.tareWeight : ''}
                  placeholder="e.g. 8500"
                  onChange={e => setVehicleForm({...vehicleForm, tareWeight: Number(e.target.value)})}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono font-black text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none pr-12"
                />
                <span className="absolute right-3 top-2.5 text-xs font-black font-mono text-slate-400 pointer-events-none">
                  kg
                </span>
              </div>
            </div>
          </div>

          <div className="border-t-2 border-slate-200 pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-900 uppercase font-mono tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#F97316]" /> Vehicle Weighment Defaults
              </h4>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                Auto-fills terminal screen
              </span>
            </div>

            {/* Company Designation */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                Company (Customer / Supplier) (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...customers.map(c => ({ 
                      value: c.id, 
                      label: `${c.customerName}`, 
                      sublabel: `${c.customerCode} • [${c.companyType || 'Customer'}]` 
                    }))
                  ]}
                  value={vehicleForm.defaultCustomerId || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultCustomerId: val})}
                  placeholder="SEARCH COMPANY..."
                />
              </div>
            </div>

            {/* Material Classification */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                Material Cargo Type (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...materials.map(m => ({ value: m.id, label: `${m.materialName} (${m.unit})`, sublabel: m.materialCode }))
                  ]}
                  value={vehicleForm.defaultMaterialId || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultMaterialId: val})}
                  placeholder="SEARCH MATERIAL CARGO..."
                />
              </div>
            </div>

            {/* Transporter */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                Transporter Agency (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...transporters.map(t => ({ value: t.id, label: t.transporterName, sublabel: t.transporterCode }))
                  ]}
                  value={vehicleForm.defaultTransporterId || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultTransporterId: val})}
                  placeholder="SEARCH TRANSPORTER AGENCY..."
                />
              </div>
            </div>

            {/* Driver Registry */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                Active Driver (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...drivers.map(d => ({ value: d.id || d.driverName, label: d.driverName, sublabel: d.transporterName ? `${d.transporterName}${d.licenseNumber ? ` • ${d.licenseNumber}` : ''}` : (d.licenseNumber || '') }))
                  ]}
                  value={vehicleForm.defaultDriverId || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultDriverId: val})}
                  placeholder="SEARCH DRIVER REGISTRY..."
                  isCreatable={true}
                />
              </div>
            </div>

            {/* Cargo Source / Origin */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-emerald-600" /> Cargo Source / Origin (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...uniqueSources.map(s => ({ value: s, label: s }))
                  ]}
                  value={vehicleForm.defaultSource || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultSource: val})}
                  placeholder="SELECT OR TYPE CARGO SOURCE..."
                  isCreatable={true}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono">Origin site auto-populated during transaction</p>
            </div>

            {/* Destination */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Navigation className="w-3 h-3 text-blue-600" /> Destination (Default)
              </label>
              <div className="mt-1">
                <SearchableSelect
                  options={[
                    { value: '', label: '-- NONE (NO DEFAULT) --' },
                    ...uniqueDestinations.map(d => ({ value: d, label: d }))
                  ]}
                  value={vehicleForm.defaultDestination || ''}
                  onChange={val => setVehicleForm({...vehicleForm, defaultDestination: val})}
                  placeholder="SELECT OR TYPE CARGO DESTINATION..."
                  isCreatable={true}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono">Drop-off point auto-populated during transaction</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Registration Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={vehicleForm.status === 'Active'} 
                  onChange={() => setVehicleForm({...vehicleForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={vehicleForm.status === 'Inactive'} 
                  onChange={() => setVehicleForm({...vehicleForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'customers') {
      return (
        <div className="space-y-4">
          {/* Classification Selection: Customer vs Supplier */}
          <div className="bg-amber-50/70 border-2 border-slate-950 rounded-xl p-3.5 space-y-2 shadow-[2px_2px_0px_#000]">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-black text-slate-900 uppercase tracking-wider font-mono">
                Company Classification *
              </label>
              <span className="text-[10px] font-mono font-bold text-[#F97316] uppercase">
                Defines relationship
              </span>
            </div>
            <p className="text-[11px] text-slate-600 font-medium">
              Select whether this company buys material from our facility (Customer) or delivers supplies to us (Supplier).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label 
                className={`flex items-start gap-2.5 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  (customerForm.companyType || 'Customer') === 'Customer'
                    ? 'bg-white border-slate-950 shadow-[3px_3px_0px_#000] ring-1 ring-blue-500'
                    : 'bg-white/70 border-slate-300 hover:border-slate-600'
                }`}
              >
                <input 
                  type="radio" 
                  name="companyTypeRadio"
                  value="Customer"
                  checked={(customerForm.companyType || 'Customer') === 'Customer'} 
                  onChange={() => setCustomerForm({...customerForm, companyType: 'Customer'})} 
                  className="w-4 h-4 mt-0.5 accent-[#F97316]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-slate-950 uppercase font-mono">Customer</span>
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase font-mono px-1.5 py-0.2 bg-blue-100 text-blue-900 rounded border border-blue-300">
                      <ArrowUpRight className="w-2.5 h-2.5" /> Buyer
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium mt-1 leading-tight">
                    Buys products / dispatches from our plant (Outbound sales).
                  </p>
                </div>
              </label>

              <label 
                className={`flex items-start gap-2.5 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  customerForm.companyType === 'Supplier'
                    ? 'bg-white border-slate-950 shadow-[3px_3px_0px_#000] ring-1 ring-purple-500'
                    : 'bg-white/70 border-slate-300 hover:border-slate-600'
                }`}
              >
                <input 
                  type="radio" 
                  name="companyTypeRadio"
                  value="Supplier"
                  checked={customerForm.companyType === 'Supplier'} 
                  onChange={() => setCustomerForm({...customerForm, companyType: 'Supplier'})} 
                  className="w-4 h-4 mt-0.5 accent-[#F97316]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-slate-950 uppercase font-mono">Supplier</span>
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase font-mono px-1.5 py-0.2 bg-purple-100 text-purple-900 rounded border border-purple-300">
                      <ArrowDownLeft className="w-2.5 h-2.5" /> Vendor
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium mt-1 leading-tight">
                    Supplies raw materials / commodities to us (Inbound deliveries).
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Company Code *</label>
              <input 
                type="text" 
                required
                disabled={modalType === 'edit'}
                placeholder={customerForm.companyType === 'Supplier' ? 'SUP-001' : 'CUST-001'}
                value={customerForm.customerCode}
                onChange={e => setCustomerForm({...customerForm, customerCode: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase disabled:bg-slate-150 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Company Name *</label>
              <input 
                type="text" 
                required
                placeholder="Tata Steel Ltd"
                value={customerForm.customerName}
                onChange={e => setCustomerForm({...customerForm, customerName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Registered / Billing Office Address</label>
            <textarea 
              rows={2}
              placeholder="Gate No 4, Sector 12, Industrial Area"
              value={customerForm.address}
              onChange={e => setCustomerForm({...customerForm, address: e.target.value})}
              className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1">
              <label className="block text-xs font-medium text-slate-500">Contact Person</label>
              <input 
                type="text" 
                placeholder="Manager / Executive"
                value={customerForm.contactPerson}
                onChange={e => setCustomerForm({...customerForm, contactPerson: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div className="col-span-1">
              <label className="block text-xs font-medium text-slate-500">Phone No</label>
              <input 
                type="text" 
                placeholder="9876543210"
                value={customerForm.phone}
                onChange={e => setCustomerForm({...customerForm, phone: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div className="col-span-1">
              <label className="block text-xs font-medium text-slate-500 flex items-center justify-between">
                <span>Company Email Address</span>
                <span className="text-[10px] text-orange-600 font-bold">Docket Dispatch</span>
              </label>
              <input 
                type="email" 
                placeholder="dispatch@clientcompany.com"
                value={customerForm.email}
                onChange={e => setCustomerForm({...customerForm, email: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <p className="text-[10px] text-slate-400 mt-0.5">Weighment tickets can be automatically or manually emailed to this address.</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Company Registry Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={customerForm.status === 'Active'} 
                  onChange={() => setCustomerForm({...customerForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={customerForm.status === 'Inactive'} 
                  onChange={() => setCustomerForm({...customerForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'materials') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Material Code *</label>
              <input 
                type="text" 
                required
                disabled={modalType === 'edit'}
                placeholder="MAT-00"
                value={materialForm.materialCode}
                onChange={e => setMaterialForm({...materialForm, materialCode: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase disabled:bg-slate-150 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Material Name *</label>
              <input 
                type="text" 
                required
                placeholder="Portland Cement"
                value={materialForm.materialName}
                onChange={e => setMaterialForm({...materialForm, materialName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Weighment Unit *</label>
              <select 
                value={materialForm.unit}
                onChange={e => setMaterialForm({...materialForm, unit: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="MT">MT (Metric Ton)</option>
                <option value="kg">kg (Kilograms)</option>
                <option value="Bags">Bags</option>
                <option value="Tons">Tons</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Description</label>
              <input 
                type="text" 
                placeholder="Standard OPC 53 Grade"
                value={materialForm.description}
                onChange={e => setMaterialForm({...materialForm, description: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={materialForm.status === 'Active'} 
                  onChange={() => setMaterialForm({...materialForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={materialForm.status === 'Inactive'} 
                  onChange={() => setMaterialForm({...materialForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'transporters') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Transporter Code *</label>
              <input 
                type="text" 
                required
                disabled={modalType === 'edit'}
                placeholder="TRANS-00"
                value={transporterForm.transporterCode}
                onChange={e => setTransporterForm({...transporterForm, transporterCode: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase disabled:bg-slate-150 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Transporter Agency Name *</label>
              <input 
                type="text" 
                required
                placeholder="LogiExpress Carriers"
                value={transporterForm.transporterName}
                onChange={e => setTransporterForm({...transporterForm, transporterName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Contact Number</label>
              <input 
                type="text" 
                placeholder="9900112233"
                value={transporterForm.phone}
                onChange={e => setTransporterForm({...transporterForm, phone: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Booking Email Address</label>
              <input 
                type="email" 
                placeholder="booking@logi.com"
                value={transporterForm.email}
                onChange={e => setTransporterForm({...transporterForm, email: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={transporterForm.status === 'Active'} 
                  onChange={() => setTransporterForm({...transporterForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={transporterForm.status === 'Inactive'} 
                  onChange={() => setTransporterForm({...transporterForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'drivers') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Driver Name *</label>
              <input 
                type="text" 
                required
                placeholder="Harpreet Singh"
                value={driverForm.driverName}
                onChange={e => setDriverForm({...driverForm, driverName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Driver Mobile Number</label>
              <input 
                type="text" 
                placeholder="9112233445"
                value={driverForm.mobileNumber}
                onChange={e => setDriverForm({...driverForm, mobileNumber: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Commercial License No *</label>
              <input 
                type="text" 
                required
                placeholder="DL-552019"
                value={driverForm.licenseNumber}
                onChange={e => setDriverForm({...driverForm, licenseNumber: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono font-bold uppercase focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Agency Transporter Name *</label>
              <div className="mt-1">
                <SearchableSelect
                  options={transporters.map(t => ({ value: t.transporterName, label: t.transporterName, sublabel: t.transporterCode }))}
                  value={driverForm.transporterName || ''}
                  onChange={val => setDriverForm({...driverForm, transporterName: val})}
                  placeholder="SEARCH TRANSPORTER AGENCY..."
                  isCreatable={true}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={driverForm.status === 'Active'} 
                  onChange={() => setDriverForm({...driverForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={driverForm.status === 'Inactive'} 
                  onChange={() => setDriverForm({...driverForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'sources') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Source Code *</label>
              <input 
                type="text" 
                required
                disabled={modalType === 'edit'}
                placeholder="SRC-001"
                value={sourceForm.sourceCode}
                onChange={e => setSourceForm({...sourceForm, sourceCode: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase disabled:bg-slate-150 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Source / Origin Name *</label>
              <input 
                type="text" 
                required
                placeholder="Quarry Pit #4"
                value={sourceForm.sourceName}
                onChange={e => setSourceForm({...sourceForm, sourceName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Location / Yard Details</label>
            <input 
              type="text" 
              placeholder="North Ridge Extraction Site, Gate 2"
              value={sourceForm.location}
              onChange={e => setSourceForm({...sourceForm, location: e.target.value})}
              className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Site Contact Person</label>
              <input 
                type="text" 
                placeholder="Site Incharge"
                value={sourceForm.contactPerson}
                onChange={e => setSourceForm({...sourceForm, contactPerson: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Contact Phone Number</label>
              <input 
                type="text" 
                placeholder="9876543210"
                value={sourceForm.phone}
                onChange={e => setSourceForm({...sourceForm, phone: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={sourceForm.status === 'Active'} 
                  onChange={() => setSourceForm({...sourceForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={sourceForm.status === 'Inactive'} 
                  onChange={() => setSourceForm({...sourceForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'destinations') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Destination Code *</label>
              <input 
                type="text" 
                required
                disabled={modalType === 'edit'}
                placeholder="DEST-001"
                value={destinationForm.destinationCode}
                onChange={e => setDestinationForm({...destinationForm, destinationCode: e.target.value.toUpperCase()})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold uppercase disabled:bg-slate-150 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">Destination / Plant Name *</label>
              <input 
                type="text" 
                required
                placeholder="Pune Plant Bay 2"
                value={destinationForm.destinationName}
                onChange={e => setDestinationForm({...destinationForm, destinationName: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Destination Site / Address Details</label>
            <input 
              type="text" 
              placeholder="Plot 42, MIDC Industrial Area, Pune"
              value={destinationForm.location}
              onChange={e => setDestinationForm({...destinationForm, location: e.target.value})}
              className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Drop-off Contact Person</label>
              <input 
                type="text" 
                placeholder="Receiving Supervisor"
                value={destinationForm.contactPerson}
                onChange={e => setDestinationForm({...destinationForm, contactPerson: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Contact Phone Number</label>
              <input 
                type="text" 
                placeholder="9123456780"
                value={destinationForm.phone}
                onChange={e => setDestinationForm({...destinationForm, phone: e.target.value})}
                className="mt-1 w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase">Status</label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={destinationForm.status === 'Active'} 
                  onChange={() => setDestinationForm({...destinationForm, status: 'Active'})} 
                  className="w-4 h-4 text-blue-600"
                /> Active
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input 
                  type="radio" 
                  checked={destinationForm.status === 'Inactive'} 
                  onChange={() => setDestinationForm({...destinationForm, status: 'Inactive'})} 
                  className="w-4 h-4 text-blue-600"
                /> Inactive
              </label>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // Filter lists based on search
  const filteredVehicles = vehicles.filter(v => 
    v.vehicleNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (v.rfidTag && v.rfidTag.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (v.defaultSource && v.defaultSource.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (v.defaultDestination && v.defaultDestination.toLowerCase().includes(searchQuery.toLowerCase()))
  );
  const filteredCustomers = customers.filter(c => {
    const matchesQuery = c.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.customerCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.contactPerson && c.contactPerson.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.address && c.address.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (companyTypeFilter === 'All') return matchesQuery;
    return matchesQuery && (c.companyType || 'Customer') === companyTypeFilter;
  });
  const filteredMaterials = materials.filter(m => 
    m.materialName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.materialCode.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredTransporters = transporters.filter(t => 
    t.transporterName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.transporterCode.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredDrivers = drivers.filter(d => 
    d.driverName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.licenseNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredSources = sources.filter(s => 
    s.sourceName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.sourceCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.location && s.location.toLowerCase().includes(searchQuery.toLowerCase()))
  );
  const filteredDestinations = destinations.filter(dst => 
    dst.destinationName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    dst.destinationCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (dst.location && dst.location.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div id="master-views-main" className="space-y-6 font-sans">
      
      {/* Tab select bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b-2 border-slate-950 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase font-display">Master Registries</h1>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Add, edit, or search master weighment settings and credentials</p>
        </div>
        
        {/* Tab Headers */}
        <div className="flex flex-wrap bg-slate-200 p-1.5 rounded-xl border-2 border-slate-950 shadow-[3px_3px_0px_#000] gap-1">
          <button 
            onClick={() => { setActiveTab('vehicles'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'vehicles' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <Truck className="w-3.5 h-3.5" /> Vehicles
          </button>
          <button 
            onClick={() => { setActiveTab('customers'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'customers' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <Building2 className="w-3.5 h-3.5" /> Companies
          </button>
          <button 
            onClick={() => { setActiveTab('materials'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'materials' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <Package className="w-3.5 h-3.5" /> Materials
          </button>
          <button 
            onClick={() => { setActiveTab('transporters'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'transporters' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <TruckIcon className="w-3.5 h-3.5" /> Transporters
          </button>
          <button 
            onClick={() => { setActiveTab('drivers'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'drivers' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <UserSquare2 className="w-3.5 h-3.5" /> Drivers
          </button>
          <button 
            onClick={() => { setActiveTab('sources'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'sources' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <MapPin className="w-3.5 h-3.5" /> Sources
          </button>
          <button 
            onClick={() => { setActiveTab('destinations'); setSearchQuery(''); }}
            className={`px-3.5 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'destinations' ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] translate-y-[-1px]' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-350'}`}
          >
            <Navigation className="w-3.5 h-3.5" /> Destinations
          </button>
        </div>
      </div>
 
      {/* Operation Filters */}
      <div className="bento-card p-4 bg-white flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        
        {/* Search & classification filters */}
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input 
              type="text" 
              placeholder={activeTab === 'customers' ? 'Search companies (code, name, address)...' : `Search ${activeTab}...`}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-[#F97316]"
            />
          </div>

          {/* Quick classification toggle buttons for Companies tab */}
          {activeTab === 'customers' && (
            <div className="inline-flex bg-slate-100 border-2 border-slate-950 p-0.5 rounded-lg text-xs font-mono font-black">
              <button
                type="button"
                onClick={() => setCompanyTypeFilter('All')}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  companyTypeFilter === 'All'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setCompanyTypeFilter('Customer')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                  companyTypeFilter === 'Customer'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-blue-700'
                }`}
              >
                <ArrowUpRight className="w-3 h-3" />
                Customers ({customers.filter(c => (c.companyType || 'Customer') === 'Customer').length})
              </button>
              <button
                type="button"
                onClick={() => setCompanyTypeFilter('Supplier')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                  companyTypeFilter === 'Supplier'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-purple-700'
                }`}
              >
                <ArrowDownLeft className="w-3 h-3" />
                Suppliers ({customers.filter(c => c.companyType === 'Supplier').length})
              </button>
            </div>
          )}
        </div>
 
        {/* Action button */}
        <div className="flex items-center gap-3 shrink-0 justify-end">
          {activeTab === 'vehicles' && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-50 border-2 border-slate-950 rounded-lg text-[11px] font-mono font-bold shadow-[2px_2px_0px_#000]">
              <Scale className="w-3.5 h-3.5 text-slate-700" />
              <span>Scale Controller:</span>
              {isScaleConnected ? (
                <span className="text-emerald-700 font-black flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  ONLINE ({liveScaleWeight.toLocaleString()} kg)
                </span>
              ) : (
                <span className="text-amber-700 font-black flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  OFFLINE (Manual Entry)
                </span>
              )}
            </div>
          )}

          <button 
            onClick={fetchAllData}
            className="p-2 border-2 border-slate-950 bg-white rounded-lg text-slate-900 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none hover:bg-slate-50 transition"
            title="Sync Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          
          {hasWritePrivilege() && (
            <button
              onClick={openAddModal}
              className="bento-btn-primary py-2.5 px-4 text-xs flex items-center gap-1.5 font-mono uppercase"
            >
              <Plus className="w-4 h-4" /> {activeTab === 'customers' ? 'Register New Company' : 'Add New Registry'}
            </button>
          )}
        </div>
      </div>
 
      {/* Success / Error Banners */}
      {successMsg && (
        <div className="bg-emerald-50 border-2 border-slate-950 text-emerald-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
          <Check className="w-4 h-4 text-emerald-600" /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
          <ShieldAlert className="w-4 h-4 text-rose-600" /> {errorMsg}
        </div>
      )}

      {/* Master Data Grid display */}
      <div className="bento-card bg-white overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs flex flex-col items-center gap-2 font-mono font-bold uppercase">
            <RefreshCw className="w-6 h-6 animate-spin text-[#F97316]" />
            Syncing registry database...
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Tab 1: Vehicles */}
            {activeTab === 'vehicles' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Vehicle Registration</th>
                    <th className="py-3 px-5">RFID tag</th>
                    <th className="py-3 px-5">Chassis Type</th>
                    <th className="py-3 px-5">Tare weight</th>
                    <th className="py-3 px-5">Company Default</th>
                    <th className="py-3 px-5">Material Default</th>
                    <th className="py-3 px-5">Default Route</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredVehicles.length === 0 ? (
                    <tr><td colSpan={9} className="py-8 text-center text-slate-400 italic font-bold">No vehicle records found</td></tr>
                  ) : (
                    filteredVehicles.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{v.vehicleNumber}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-500">
                          {v.rfidTag ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-950 bg-slate-100 px-2 py-0.5 rounded border border-slate-950">
                              <Tag className="w-3 h-3 text-[#F97316]" /> {v.rfidTag}
                            </span>
                          ) : 'None'}
                        </td>
                        <td className="py-3.5 px-5 text-slate-700">{v.vehicleType}</td>
                        <td className="py-3.5 px-5 font-mono font-black text-slate-950">{v.tareWeight.toLocaleString()} kg</td>
                        <td className="py-3.5 px-5 text-slate-600 max-w-[170px]">
                          {customers.find(c => c.id === v.defaultCustomerId) ? (
                            <span className="flex items-center gap-1.5 truncate">
                              <span className="truncate">{customers.find(c => c.id === v.defaultCustomerId)?.customerName}</span>
                              <span className={`text-[9px] font-black uppercase font-mono px-1 py-0.2 rounded border shrink-0 ${
                                customers.find(c => c.id === v.defaultCustomerId)?.companyType === 'Supplier'
                                  ? 'bg-purple-100 text-purple-900 border-purple-300'
                                  : 'bg-blue-100 text-blue-900 border-blue-300'
                              }`}>
                                {customers.find(c => c.id === v.defaultCustomerId)?.companyType === 'Supplier' ? 'SUP' : 'CUST'}
                              </span>
                            </span>
                          ) : <span className="text-slate-300 italic">None</span>}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600 max-w-[150px] truncate">
                          {materials.find(m => m.id === v.defaultMaterialId)?.materialName || <span className="text-slate-300 italic">None</span>}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600 max-w-[180px]">
                          {v.defaultSource || v.defaultDestination ? (
                            <div className="flex flex-col text-[11px] leading-tight">
                              <span className="font-semibold text-slate-800 flex items-center gap-1 truncate">
                                <span className="text-[9px] font-black text-slate-400 font-mono">FROM:</span> {v.defaultSource || '-'}
                              </span>
                              <span className="text-slate-600 flex items-center gap-1 mt-0.5 truncate">
                                <span className="text-[9px] font-black text-slate-400 font-mono">TO:</span> {v.defaultDestination || '-'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 italic">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${v.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {v.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(v)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(v.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
 
            {/* Tab 2: Companies (Customer or Supplier) */}
            {activeTab === 'customers' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Code</th>
                    <th className="py-3 px-5">Company Name</th>
                    <th className="py-3 px-5">Classification</th>
                    <th className="py-3 px-5">Billing / Registered Address</th>
                    <th className="py-3 px-5">Contact Person</th>
                    <th className="py-3 px-5">Phone No</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredCustomers.length === 0 ? (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400 italic font-bold">No company records found</td></tr>
                  ) : (
                    filteredCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{c.customerCode}</td>
                        <td className="py-3.5 px-5 font-black text-slate-950">{c.customerName}</td>
                        <td className="py-3.5 px-5">
                          {c.companyType === 'Supplier' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black font-mono uppercase px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-300">
                              <ArrowDownLeft className="w-3 h-3 text-purple-700 shrink-0" />
                              Supplier
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black font-mono uppercase px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-300">
                              <ArrowUpRight className="w-3 h-3 text-blue-700 shrink-0" />
                              Customer
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600 truncate max-w-[200px]" title={c.address}>{c.address || 'N/A'}</td>
                        <td className="py-3.5 px-5 text-slate-700">{c.contactPerson || 'N/A'}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-600">{c.phone || 'N/A'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${c.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {c.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(c)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors" title="Edit Company"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(c.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors" title="Delete Company"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
 
            {/* Tab 3: Materials */}
            {activeTab === 'materials' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Code</th>
                    <th className="py-3 px-5">Material Name</th>
                    <th className="py-3 px-5">Unit</th>
                    <th className="py-3 px-5">Description</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredMaterials.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400 italic font-bold">No material records found</td></tr>
                  ) : (
                    filteredMaterials.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{m.materialCode}</td>
                        <td className="py-3.5 px-5 font-black text-slate-950">{m.materialName}</td>
                        <td className="py-3.5 px-5 font-black text-slate-900"><span className="bg-slate-100 px-2.5 py-1 rounded-md border border-slate-950 font-mono text-[11px]">{m.unit}</span></td>
                        <td className="py-3.5 px-5 text-slate-600">{m.description || 'N/A'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${m.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {m.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(m)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(m.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
 
            {/* Tab 4: Transporters */}
            {activeTab === 'transporters' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Code</th>
                    <th className="py-3 px-5">Transporter Agency</th>
                    <th className="py-3 px-5">Phone No</th>
                    <th className="py-3 px-5">Email Address</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredTransporters.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400 italic font-bold">No transporter records found</td></tr>
                  ) : (
                    filteredTransporters.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{t.transporterCode}</td>
                        <td className="py-3.5 px-5 font-black text-slate-950">{t.transporterName}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-600">{t.phone || 'N/A'}</td>
                        <td className="py-3.5 px-5 text-slate-600">{t.email || 'N/A'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${t.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {t.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(t)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(t.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
 
            {/* Tab 5: Drivers */}
            {activeTab === 'drivers' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Driver Name</th>
                    <th className="py-3 px-5">Mobile Phone</th>
                    <th className="py-3 px-5">License Number</th>
                    <th className="py-3 px-5">Assigned Transporter</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredDrivers.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400 italic font-bold">No driver records found</td></tr>
                  ) : (
                    filteredDrivers.map((d, index) => (
                      <tr key={d.id || index} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-black text-slate-950">{d.driverName}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-600">{d.mobileNumber || 'N/A'}</td>
                        <td className="py-3.5 px-5 font-mono font-black text-slate-950">{d.licenseNumber}</td>
                        <td className="py-3.5 px-5 text-slate-600">{d.transporterName}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${d.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {d.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(d)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(d.id || d.licenseNumber)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* Tab 6: Sources */}
            {activeTab === 'sources' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Source Code</th>
                    <th className="py-3 px-5">Source / Origin Name</th>
                    <th className="py-3 px-5">Location / Yard</th>
                    <th className="py-3 px-5">Contact Person</th>
                    <th className="py-3 px-5">Phone</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredSources.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400 italic font-bold">No source records found</td></tr>
                  ) : (
                    filteredSources.map((s, index) => (
                      <tr key={s.id || index} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-mono font-black text-slate-950">{s.sourceCode}</td>
                        <td className="py-3.5 px-5 font-black text-slate-950 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                          <span>{s.sourceName}</span>
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">{s.location || 'N/A'}</td>
                        <td className="py-3.5 px-5 text-slate-600">{s.contactPerson || 'N/A'}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-600">{s.phone || 'N/A'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${s.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {s.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(s)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* Tab 7: Destinations */}
            {activeTab === 'destinations' && (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Destination Code</th>
                    <th className="py-3 px-5">Destination / Plant Name</th>
                    <th className="py-3 px-5">Location / Address</th>
                    <th className="py-3 px-5">Contact Person</th>
                    <th className="py-3 px-5">Phone</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredDestinations.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400 italic font-bold">No destination records found</td></tr>
                  ) : (
                    filteredDestinations.map((dst, index) => (
                      <tr key={dst.id || index} className="hover:bg-slate-50">
                        <td className="py-3.5 px-5 font-mono font-black text-slate-950">{dst.destinationCode}</td>
                        <td className="py-3.5 px-5 font-black text-slate-950 flex items-center gap-2">
                          <Navigation className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>{dst.destinationName}</span>
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">{dst.location || 'N/A'}</td>
                        <td className="py-3.5 px-5 text-slate-600">{dst.contactPerson || 'N/A'}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-600">{dst.phone || 'N/A'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${dst.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-500'}`}>
                            {dst.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right space-x-1.5">
                          <button onClick={() => openEditModal(dst)} className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(dst.id)} className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* FORM DRAWER/MODAL POPUP */}
      {showModal && (
        <div id="master-drawer-modal" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Title */}
            <div className="bg-slate-950 text-white px-6 py-4.5 flex items-center justify-between border-b-4 border-slate-950 shrink-0">
              <h3 className="font-black text-xs tracking-wider uppercase font-mono">
                {modalType === 'add' ? 'Create Master Registry Entry' : 'Modify Master Registry Entry'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white transition p-1.5 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form body */}
            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-6 pb-28 space-y-4">
              
              {/* Context notification error inside modal */}
              {errorMsg && (
                <div className="bg-red-50 border-2 border-slate-950 text-red-950 p-3 rounded-xl text-xs font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4.5 h-4.5 shrink-0 text-red-600" /> {errorMsg}
                </div>
              )}

              <div className="text-slate-950 [&_input]:bento-input [&_select]:bento-input [&_textarea]:bento-input [&_label]:block [&_label]:text-[10px] [&_label]:font-black [&_label]:text-slate-500 [&_label]:uppercase [&_label]:tracking-wider [&_label]:font-mono">
                {renderFormFields()}
              </div>

              {/* Action Buttons */}
              <div className="pt-5 mt-2 border-t-2 border-slate-100 flex items-center justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-100 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="bento-btn-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider font-mono"
                >
                  {modalType === 'add' ? 'Add Entry' : 'Save Changes'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
