import React, { useState, useEffect } from 'react';
import { 
  Play, Radio, Search, ShieldCheck, Check, AlertTriangle, RefreshCw, Layers,
  Camera, FileText, Printer, ChevronRight, User, Trash2, ShieldAlert, BadgeInfo, Sliders
} from 'lucide-react';
import { api } from '../utils/api';
import { 
  Vehicle, Customer, Material, Transporter, Driver, 
  WeighmentTransaction, WeighingControllerSettings, UserDefinedFieldConfig
} from '../types';
import CCTVStream from './CCTVStream';
import SearchableSelect from './SearchableSelect';

interface WeighmentScreenProps {
  onTicketSaved: (tx: WeighmentTransaction) => void;
  userPrivileges: string[];
}

export default function WeighmentScreen({ onTicketSaved, userPrivileges }: WeighmentScreenProps) {
  // Master Registries (loaded for dropdowns)
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [pendingTxs, setPendingTxs] = useState<WeighmentTransaction[]>([]);

  // Telemetry Setting
  const [controller, setController] = useState<WeighingControllerSettings | null>(null);

  // Active Terminal Form State
  const [rfidTagSearch, setRfidTagSearch] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [selectedTransporterId, setSelectedTransporterId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [processType, setProcessType] = useState<'Single' | 'Standard'>('Standard');
  const [remarks, setRemarks] = useState('');

  // Source & Destination State
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');

  // UDF Input States
  const [udf1, setUdf1] = useState('');
  const [udf2, setUdf2] = useState('');
  const [udf3, setUdf3] = useState('');
  const [udf4, setUdf4] = useState('');
  const [udf5, setUdf5] = useState('');
  const [udf6, setUdf6] = useState('');
  const [udf7, setUdf7] = useState('');

  // Suggestions extracted from historical transactions
  const [historicalSources, setHistoricalSources] = useState<string[]>([]);
  const [historicalDestinations, setHistoricalDestinations] = useState<string[]>([]);
  const [historicalUdfs, setHistoricalUdfs] = useState<Record<string, string[]>>({});

  // System settings UDF configurations
  const [udfConfigs, setUdfConfigs] = useState<UserDefinedFieldConfig[]>([]);
  
  // Selected pending transaction for Second Weight
  const [activePendingTx, setActivePendingTx] = useState<WeighmentTransaction | null>(null);

  // Live scale variables
  const [liveWeight, setLiveWeight] = useState(0);
  const [targetWeight, setTargetWeight] = useState(0); // Simulator target
  const [isStable, setIsStable] = useState(true);
  const [isPhysicalScaleConnected, setIsPhysicalScaleConnected] = useState(false);
  
  // Screen state
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Synchronize master datasets
  const syncMasters = async () => {
    try {
      const [v, c, m, t, d, p, settings, sysSettings, allTxs] = await Promise.all([
        api.getVehicles(),
        api.getCustomers(),
        api.getMaterials(),
        api.getTransporters(),
        api.getDrivers(),
        api.getPendingTransactions(),
        api.getControllerSettings(),
        api.getSystemSettings(),
        api.getTransactions()
      ]);
      setVehicles(v.filter(x => x.status === 'Active'));
      setCustomers(c.filter(x => x.status === 'Active'));
      setMaterials(m.filter(x => x.status === 'Active'));
      setTransporters(t.filter(x => x.status === 'Active'));
      setDrivers(d.filter(x => x.status === 'Active'));
      setPendingTxs(p);
      setController(settings);

      // Load UDF configurations from System Settings
      if (sysSettings && sysSettings.udfConfigs) {
        setUdfConfigs(sysSettings.udfConfigs);
      }

      // Extract unique previous entries to prevent retyping
      const uniqueSources = Array.from(new Set(allTxs.map(tx => tx.source).filter(Boolean))) as string[];
      const uniqueDestinations = Array.from(new Set(allTxs.map(tx => tx.destination).filter(Boolean))) as string[];
      setHistoricalSources(uniqueSources);
      setHistoricalDestinations(uniqueDestinations);

      const udfSugs: Record<string, string[]> = {};
      for (let i = 1; i <= 7; i++) {
        const key = `udf${i}`;
        udfSugs[key] = Array.from(new Set(allTxs.map(tx => tx[key]).filter(Boolean))) as string[];
      }
      setHistoricalUdfs(udfSugs);
    } catch (e: any) {
      setValidationError('Failed to sync system registries.');
    }
  };

  useEffect(() => {
    syncMasters();
  }, []);

  // Poll weighing controller weight periodically
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    const fetchWeight = async () => {
      try {
        const res = await api.getLiveWeight(targetWeight);
        setLiveWeight(res.weight);
        setIsStable(Math.random() > 0.1); // 90% stability simulation
        setIsPhysicalScaleConnected(!!(res as any).isSocketActive);
      } catch (err) {
        // controller disconnected
      }
    };

    timer = setInterval(fetchWeight, 1000);
    return () => clearInterval(timer);
  }, [targetWeight]);

  const hasWritePrivilege = () => {
    return userPrivileges.includes('create_transaction');
  };

  // RFID Automated Scan Lookups
  const handleRFIDLookup = async (tag: string) => {
    if (!tag.trim()) return;
    setLookupError('');
    setValidationError('');
    try {
      const details = await api.lookupRFID(tag.trim());
      
      // Auto populate
      setVehicleNumber(details.vehicleNumber);
      setRfidTagSearch(details.rfidTag || tag);

      // Match corresponding IDs
      const matchedCust = customers.find(c => c.customerName === details.customerName);
      if (matchedCust) setSelectedCustomerId(matchedCust.id);

      const matchedMat = materials.find(m => m.materialName === details.materialName);
      if (matchedMat) setSelectedMaterialId(matchedMat.id);

      const matchedTrans = transporters.find(t => t.transporterName === details.transporterName);
      if (matchedTrans) setSelectedTransporterId(matchedTrans.id);

      const matchedDriver = drivers.find(d => d.driverName === details.driverName);
      if (matchedDriver) setSelectedDriverId(matchedDriver.id || matchedDriver.driverName);

      setSuccessMessage(`RFID Scanned: Loaded vehicle ${details.vehicleNumber}`);
      setTimeout(() => setSuccessMessage(''), 4000);

    } catch (err: any) {
      setLookupError(err.message || 'RFID tag not registered in Master database');
      // Keep vehicle number empty but user can manually input if permitted
    }
  };

  // Vehicle Selection dropdown populator
  const handleVehicleChange = (num: string) => {
    setVehicleNumber(num);
    setLookupError('');
    setValidationError('');
    
    const vehicle = vehicles.find(v => v.vehicleNumber === num);
    if (vehicle) {
      setRfidTagSearch(vehicle.rfidTag || '');
      setSelectedCustomerId(vehicle.defaultCustomerId || '');
      setSelectedMaterialId(vehicle.defaultMaterialId || '');
      setSelectedTransporterId(vehicle.defaultTransporterId || '');
      
      const matchD = drivers.find(d => d.id === vehicle.defaultDriverId || d.driverName === vehicle.defaultDriverId);
      setSelectedDriverId(matchD ? matchD.id || matchD.driverName : '');
    }
  };

  // Load pending transaction for Second Weight
  const loadPendingTx = (tx: WeighmentTransaction) => {
    setValidationError('');
    setLookupError('');
    setActivePendingTx(tx);
    
    setVehicleNumber(tx.vehicleNumber);
    setRfidTagSearch(tx.rfidTag || '');
    setProcessType('Standard');

    // Auto find text match
    const cust = customers.find(c => c.customerName === tx.customerName);
    if (cust) setSelectedCustomerId(cust.id);

    const mat = materials.find(m => m.materialName === tx.materialName);
    if (mat) setSelectedMaterialId(mat.id);

    const trans = transporters.find(t => t.transporterName === tx.transporterName);
    if (trans) setSelectedTransporterId(trans.id);

    // driver match
    setSelectedDriverId(tx.driverName || '');
    setRemarks(tx.remarks || '');

    // Set source, destination, and UDFs
    setSource(tx.source || '');
    setDestination(tx.destination || '');
    setUdf1(tx.udf1 || '');
    setUdf2(tx.udf2 || '');
    setUdf3(tx.udf3 || '');
    setUdf4(tx.udf4 || '');
    setUdf5(tx.udf5 || '');
    setUdf6(tx.udf6 || '');
    setUdf7(tx.udf7 || '');

    setSuccessMessage(`Loaded standard ticket ${tx.transactionNo} for vehicle second weighment`);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Reset screen inputs
  const handleClearForm = () => {
    setActivePendingTx(null);
    setVehicleNumber('');
    setRfidTagSearch('');
    setSelectedCustomerId('');
    setSelectedMaterialId('');
    setSelectedTransporterId('');
    setSelectedDriverId('');
    setRemarks('');
    setSource('');
    setDestination('');
    setUdf1('');
    setUdf2('');
    setUdf3('');
    setUdf4('');
    setUdf5('');
    setUdf6('');
    setUdf7('');
    setValidationError('');
    setLookupError('');
  };

  const getUdfValue = (id: string): string => {
    switch (id) {
      case 'udf1': return udf1;
      case 'udf2': return udf2;
      case 'udf3': return udf3;
      case 'udf4': return udf4;
      case 'udf5': return udf5;
      case 'udf6': return udf6;
      case 'udf7': return udf7;
      default: return '';
    }
  };

  const getUdfSetter = (id: string) => {
    switch (id) {
      case 'udf1': return setUdf1;
      case 'udf2': return setUdf2;
      case 'udf3': return setUdf3;
      case 'udf4': return setUdf4;
      case 'udf5': return setUdf5;
      case 'udf6': return setUdf6;
      case 'udf7': return setUdf7;
      default: return () => {};
    }
  };

  // Save weighing transaction
  const handleSaveTransaction = async () => {
    setValidationError('');
    setLookupError('');

    if (!hasWritePrivilege()) {
      setValidationError('Access Denied: Your active role does not have weighing privileges.');
      return;
    }

    if (!vehicleNumber) {
      setValidationError('Vehicle registration number is required.');
      return;
    }

    if (liveWeight <= 0) {
      setValidationError('A positive, stable live weight load from the scale is required to save dockets.');
      return;
    }

    if (!selectedCustomerId) {
      setValidationError('Customer designation is required.');
      return;
    }

    if (!selectedMaterialId) {
      setValidationError('Material classification is required.');
      return;
    }

    // Validate enabled mandatory UDFs
    for (const config of udfConfigs) {
      if (config.enabled && config.mandatory) {
        const val = getUdfValue(config.id);
        if (!val || !val.trim()) {
          setValidationError(`Field "${config.label}" is required.`);
          return;
        }
      }
    }

    setLoading(true);

    try {
      const customerObj = customers.find(c => c.id === selectedCustomerId);
      const materialObj = materials.find(m => m.id === selectedMaterialId);
      const transporterObj = transporters.find(t => t.id === selectedTransporterId);

      // Driver can be string or ID
      const driverObj = drivers.find(d => d.id === selectedDriverId || d.driverName === selectedDriverId);
      const driverNameText = driverObj ? driverObj.driverName : selectedDriverId;

      const payload = {
        id: activePendingTx ? activePendingTx.id : undefined, // for second weight standard
        vehicleNumber,
        rfidTag: rfidTagSearch || undefined,
        customerName: customerObj ? customerObj.customerName : '',
        materialName: materialObj ? materialObj.materialName : '',
        transporterName: transporterObj ? transporterObj.transporterName : '',
        driverName: driverNameText || '',
        processType,
        capturedWeight: liveWeight,
        remarks,
        source,
        destination,
        udf1,
        udf2,
        udf3,
        udf4,
        udf5,
        udf6,
        udf7
      };

      const result = await api.saveTransaction(payload);
      
      setSuccessMessage(`Ticket Saved Successfully: ${result.transactionNo}`);
      handleClearForm();
      syncMasters();

      // Trigger callback (loads print dialog on parent)
      onTicketSaved(result);

      setTimeout(() => setSuccessMessage(''), 5000);

    } catch (err: any) {
      setValidationError(err.message || 'Failed to capture scale weighing.');
    } finally {
      setLoading(false);
    }
  };

  // Adjust simulation weight targets
  const handleSetTargetWeight = async (weight: number) => {
    setTargetWeight(weight);
    await api.setMockWeight(weight);
  };

  return (
    <div id="weighing-screen" className="grid grid-cols-1 xl:grid-cols-3 gap-6 font-sans">
      
      {/* Operating panel + Form Inputs (Left 2 Columns) */}
      <div className="xl:col-span-2 space-y-6">
        
        {/* LED INDICATOR DISPLAY */}
        <div className="bento-card-dark bg-slate-950 p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
          {/* Subtle neon grid background overlay */}
          <div className="absolute inset-0 bg-emerald-500/[0.01] pointer-events-none bg-[size:16px_16px]"></div>
          
          <div className="space-y-1.5 z-10 w-full md:w-auto">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-widest text-[#F97316] uppercase font-mono">
              <Radio className="w-3.5 h-3.5 animate-pulse text-[#F97316]" /> LIVE WEIGHBRIDGE SCALE INDICATOR
            </span>
            <div className="text-xs text-slate-400 font-bold uppercase font-mono">
              Hardware: <span className={isPhysicalScaleConnected ? "text-emerald-400" : "text-amber-500 animate-pulse"}>
                {isPhysicalScaleConnected ? "TCP/IP ACTIVE SCALE STREAM" : "CLOUD RUN LAN SIMULATOR FALLBACK"}
              </span>
            </div>
            {activePendingTx && (
              <div className="text-[10px] bg-amber-950 border-2 border-amber-500/50 px-2 py-1 rounded text-amber-300 font-bold uppercase mt-2 max-w-fit font-mono shadow-[2px_2px_0px_#000]">
                SECOND WEIGHT MODE // FIRST: {activePendingTx.firstWeight.toLocaleString()} kg
              </div>
            )}
          </div>

          {/* Core Weigh Indicator */}
          <div className="flex items-baseline gap-3 z-10 select-none bg-black/60 px-6 py-4 rounded-xl border-2 border-slate-950 shadow-inner w-full md:w-auto justify-end">
            <span className="text-6xl md:text-7xl font-black font-mono tracking-wider text-emerald-400 animate-pulse text-right min-w-[150px]">
              {liveWeight.toLocaleString()}
            </span>
            <span className="text-2xl font-black font-mono text-emerald-500">kg</span>
            
            <div className="flex flex-col gap-1.5 ml-4 border-l-2 border-slate-900 pl-4">
              <span className={`w-4 h-4 rounded border border-slate-950 flex items-center justify-center text-[9px] font-black ${isStable ? 'bg-emerald-500 text-black' : 'bg-slate-800 text-slate-500'}`} title="Stable">
                S
              </span>
              <span className={`w-4 h-4 rounded border border-slate-950 flex items-center justify-center text-[9px] font-black ${liveWeight === 0 ? 'bg-blue-500 text-black' : 'bg-slate-800 text-slate-500'}`} title="Zero">
                Z
              </span>
            </div>
          </div>
        </div>

        {/* OPERATION TERMINAL FORM */}
        <div className="bento-card p-6 bg-white space-y-6">
          <div className="flex items-center justify-between border-b-2 border-slate-950 pb-3">
            <h3 className="font-black text-slate-900 text-base tracking-tight font-display uppercase">Active Ingress Ticket formulation</h3>
            <button 
              onClick={handleClearForm}
              className="text-xs text-slate-500 hover:text-slate-900 font-bold uppercase tracking-wider hover:underline"
            >
              Clear Form [ESC]
            </button>
          </div>

          {/* Notifications banner */}
          {validationError && (
            <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 p-4 rounded-xl text-xs font-bold flex items-center gap-2 shadow-[3px_3px_0px_#0f172a]">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" /> {validationError}
            </div>
          )}
          {successMessage && (
            <div className="bg-emerald-50 border-2 border-slate-950 text-emerald-950 p-4 rounded-xl text-xs font-bold flex items-center gap-2 shadow-[3px_3px_0px_#0f172a]">
              <Check className="w-4 h-4 shrink-0 text-emerald-600" /> {successMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Col Form */}
            <div className="space-y-4">
              {/* RFID manual Lookup */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">RFID Tag Scan / Entry</label>
                <div className="flex gap-2 mt-1">
                  <input 
                    type="text" 
                    placeholder="Enter or scan RFID Tag..."
                    value={rfidTagSearch}
                    onChange={e => setRfidTagSearch(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleRFIDLookup(rfidTagSearch); }}
                    className="flex-1 p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold uppercase focus:ring-2 focus:ring-[#F97316] outline-none"
                  />
                  <button
                    onClick={() => handleRFIDLookup(rfidTagSearch)}
                    className="px-4 bg-[#F97316] text-white text-xs font-extrabold rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-[2px] active:shadow-none hover:bg-orange-600 transition-colors"
                  >
                    Lookup
                  </button>
                </div>
                {lookupError && <p className="text-[10px] text-amber-700 font-black mt-1 flex items-center gap-1"><AlertTriangle className="w-3 h-3 shrink-0" /> {lookupError}</p>}
              </div>

              {/* Vehicle registration */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Vehicle Number *</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={vehicles.map(v => ({ value: v.vehicleNumber, label: v.vehicleNumber, sublabel: v.rfidTag ? `RFID: ${v.rfidTag}` : undefined }))}
                    value={vehicleNumber}
                    onChange={handleVehicleChange}
                    placeholder="Search or type Vehicle..."
                    isCreatable={true}
                  />
                </div>
                <div className="mt-1 text-[9px] text-slate-500 font-bold uppercase">
                  Or type vehicle number if unregistered. Tag lookup links vehicle master profiles.
                </div>
              </div>

              {/* Process Type Selector */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Process Type *</label>
                <select
                  value={processType}
                  onChange={e => setProcessType(e.target.value as 'Single' | 'Standard')}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none text-slate-900"
                >
                  <option value="Standard">Standard Process (First & Second Weighment)</option>
                  <option value="Single">Single Process (Single Weighment vs. Master Tare)</option>
                </select>
                <div className="mt-1.5 text-[9px] text-slate-500 font-bold leading-normal flex items-start gap-1">
                  <BadgeInfo className="w-3.5 h-3.5 text-[#F97316] shrink-0 mt-0.5" />
                  {processType === 'Standard' 
                    ? "Saves gross weight to pending queue, then completes ticket when vehicle returns for final weight absolute difference." 
                    : "Processes ticket immediately using vehicle's recorded master tare weights to calculate net cargo payload."}
                </div>
              </div>

              {/* Source / Origin */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Source / Origin</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={historicalSources.map(s => ({ value: s, label: s }))}
                    value={source}
                    onChange={setSource}
                    placeholder="Select or type cargo source..."
                    isCreatable={true}
                  />
                </div>
              </div>
            </div>

            {/* Right Col Form */}
            <div className="space-y-4">
              {/* Customer designation */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Customer / Company *</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={customers.map(c => ({ value: c.id, label: c.customerName, sublabel: c.customerCode }))}
                    value={selectedCustomerId}
                    onChange={setSelectedCustomerId}
                    placeholder="Search Customer..."
                  />
                </div>
              </div>

              {/* Material Classification */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Material Cargo Type *</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={materials.map(m => ({ value: m.id, label: `${m.materialName} (${m.unit})`, sublabel: m.materialCode }))}
                    value={selectedMaterialId}
                    onChange={setSelectedMaterialId}
                    placeholder="Search Material cargo..."
                  />
                </div>
              </div>

              {/* Transporter */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Transporter Agency</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={transporters.map(t => ({ value: t.id, label: t.transporterName, sublabel: t.transporterCode }))}
                    value={selectedTransporterId}
                    onChange={setSelectedTransporterId}
                    placeholder="Search Transporter agency..."
                  />
                </div>
              </div>

              {/* Driver registry */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Active Driver</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={drivers.map(d => ({ value: d.id || d.driverName, label: d.driverName, sublabel: d.transporterName }))}
                    value={selectedDriverId}
                    onChange={setSelectedDriverId}
                    placeholder="Search Driver registry..."
                    isCreatable={true}
                  />
                </div>
              </div>

              {/* Destination */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Destination</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={historicalDestinations.map(d => ({ value: d, label: d }))}
                    value={destination}
                    onChange={setDestination}
                    placeholder="Select or type cargo destination..."
                    isCreatable={true}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Remarks/Notes */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Remarks / Operational Notes</label>
            <input 
              type="text" 
              placeholder="e.g. Driver verified, coal shipment, secure tarpaulin"
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
              className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
            />
          </div>

          {/* USER DEFINED FIELDS (DYNAMIC SECTION) */}
          {udfConfigs.some(u => u.enabled) && (
            <div className="border-t-2 border-dashed border-slate-200 pt-4 space-y-4">
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">
                CUSTOMER SPECIFIED FIELDS / REQUIREMENTS
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {udfConfigs.filter(u => u.enabled).map((udf) => {
                  const val = getUdfValue(udf.id);
                  const setVal = getUdfSetter(udf.id);
                  const pastChoices = historicalUdfs[udf.id] || [];
                  const combinedOptions = Array.from(new Set([...(udf.options || []), ...pastChoices]))
                    .map(opt => ({ value: opt, label: opt }));

                  return (
                    <div key={udf.id}>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                        {udf.label} {udf.mandatory ? '*' : ''}
                      </label>
                      {udf.type === 'dropdown' ? (
                        <div className="mt-1">
                          <SearchableSelect
                            options={combinedOptions}
                            value={val}
                            onChange={setVal}
                            placeholder={`Select or type ${udf.label}...`}
                            isCreatable={true}
                            dataType={udf.dataType}
                          />
                        </div>
                      ) : (
                        <input
                          type={udf.dataType === 'number' ? 'text' : 'text'} // use text to allow custom controls or numbers
                          placeholder={`Enter ${udf.label}...`}
                          value={val}
                          onChange={e => {
                            let inputVal = e.target.value;
                            if (udf.dataType === 'number') {
                              inputVal = inputVal.replace(/[^0-9.]/g, ''); // enforce numeric check dynamically
                            }
                            setVal(inputVal);
                          }}
                          className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Save Action bar */}
          <div className="pt-4 border-t-2 border-slate-950 flex items-center justify-between">
            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">
              STABLE_READ_OK // SECURE DIGITAL CERTIFICATE
            </span>
            <div className="flex items-center gap-3">
              <button 
                onClick={handleClearForm}
                className="px-4 py-2 bg-white text-slate-900 border-2 border-slate-950 font-bold rounded-lg hover:bg-slate-50 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none text-xs"
              >
                Clear Form
              </button>
              <button
                onClick={handleSaveTransaction}
                disabled={loading}
                className="bento-btn-primary px-6 py-2.5 text-xs flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> 
                    {activePendingTx ? 'Complete 2nd Weighment' : processType === 'Standard' ? 'Log 1st Weighment' : 'Complete Single Weighment'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* CCTV MONITOR VIEWER OVERLAYS */}
        <div className="bento-card p-6 bg-white space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-950 pb-2">
            <h3 className="font-black text-slate-900 text-sm tracking-tight flex items-center gap-1.5 uppercase font-display">
              <Camera className="w-4 h-4 text-[#F97316]" /> CCTV scale verification monitors
            </h3>
            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">Channels active</span>
          </div>

          <CCTVStream 
            entryImagePath={activePendingTx ? activePendingTx.entryImagePath : (vehicleNumber ? '/assets/mocks/cctv_entry_1.jpg' : undefined)}
            exitImagePath={activePendingTx ? '/assets/mocks/cctv_exit_1.jpg' : undefined}
            isWeighingActive={vehicleNumber !== ''}
            currentWeight={liveWeight}
            vehicleNo={vehicleNumber}
          />
        </div>

      </div>

      {/* Weighbridge simulator + Pending siding (Right Column) */}
      <div className="space-y-6">
        
        {/* PHYSICAL WEIGHT SIMULATOR PANEL */}
        <div className="bento-card-dark bg-slate-900 p-5 space-y-4">
          <div className="border-b-2 border-slate-950 pb-2.5 flex items-center gap-2 text-xs font-black text-slate-100 uppercase tracking-widest font-mono">
            <Sliders className="w-4 h-4 text-[#F97316]" /> Scale Simulation Cabinet
          </div>
          <p className="text-[11px] font-semibold text-slate-400 leading-relaxed font-sans">
            Since there is no physical serial connection inside the cloud container, use these toggles to mock heavy scale readings.
          </p>

          {/* Quick Weights buttons */}
          <div className="space-y-3">
            <label className="block text-[10px] font-mono font-black text-slate-500 uppercase">Pre-Loaded Scale Presets (kg)</label>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => handleSetTargetWeight(0)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 0 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                0 kg (Empty)
              </button>
              <button 
                onClick={() => handleSetTargetWeight(8500)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 8500 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                8,500 kg
              </button>
              <button 
                onClick={() => handleSetTargetWeight(14500)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 14500 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                14,500 kg
              </button>
              <button 
                onClick={() => handleSetTargetWeight(24500)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 24500 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                24,500 kg
              </button>
              <button 
                onClick={() => handleSetTargetWeight(32400)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 32400 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                32,400 kg
              </button>
              <button 
                onClick={() => handleSetTargetWeight(41800)}
                className={`py-1.5 rounded border-2 border-slate-950 text-xs font-mono font-bold tracking-wider transition-all ${targetWeight === 41800 ? 'bg-[#F97316] text-white shadow-[2px_2px_0px_rgba(0,0,0,0.5)]' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 shadow-[2px_2px_0px_rgba(0,0,0,0.5)]'}`}
              >
                41,800 kg
              </button>
            </div>
          </div>

          {/* Slider custom control */}
          <div className="space-y-2 pt-1 font-mono">
            <div className="flex justify-between text-[10px] font-bold text-slate-400">
              <span>MOCK SLIDER:</span>
              <span className="font-bold text-[#F97316]">{targetWeight.toLocaleString()} kg</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="50000" 
              step="500"
              value={targetWeight}
              onChange={e => handleSetTargetWeight(Number(e.target.value))}
              className="w-full accent-[#F97316] bg-slate-800 h-1 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* PENDING VEHICLES SIDELINE LIST */}
        <div className="bento-card p-5 bg-white space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-950 pb-2">
            <h3 className="font-black text-slate-950 text-xs uppercase tracking-widest flex items-center gap-1.5 font-mono">
              <Layers className="w-4 h-4 text-[#F97316]" /> Pending scale returns
            </h3>
            <span className="font-black text-[10px] bg-amber-100 text-amber-950 px-2 py-0.5 rounded-full font-mono border border-slate-950">
              {pendingTxs.length}
            </span>
          </div>

          <p className="text-[11px] font-semibold text-slate-500 leading-normal font-sans">
            Vehicles holding gross/tare first weights. Click to load automatically for second weight completion.
          </p>

          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
            {pendingTxs.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-bold italic text-xs border-2 border-dashed border-slate-200 rounded-lg">
                No vehicles awaiting second weight return.
              </div>
            ) : (
              pendingTxs.map((tx) => (
                <div 
                  key={tx.id}
                  onClick={() => loadPendingTx(tx)}
                  className={`p-3.5 border-2 border-slate-950 rounded-xl flex flex-col gap-1.5 relative overflow-hidden cursor-pointer transition-all ${
                    activePendingTx?.id === tx.id 
                      ? 'bg-orange-50/80 shadow-[2px_2px_0px_#0F172A] translate-y-[1px]' 
                      : 'bg-white shadow-[4px_4px_0px_#0F172A] hover:bg-slate-50 hover:translate-y-[-1px]'
                  }`}
                >
                  <div className="absolute top-0 right-0 h-full w-1.5 bg-[#F97316]"></div>
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-black text-slate-900">{tx.vehicleNumber}</span>
                    <span className="text-[10px] font-mono font-bold text-slate-400">{tx.transactionNo}</span>
                  </div>

                  <div className="grid grid-cols-2 text-[10px] text-slate-600 font-bold">
                    <div>
                      <p className="text-slate-400 uppercase tracking-wide text-[9px] font-black font-mono">First Weight</p>
                      <span className="font-bold font-mono text-slate-900">{tx.firstWeight.toLocaleString()} kg</span>
                    </div>
                    <div>
                      <p className="text-slate-400 uppercase tracking-wide text-[9px] font-black font-mono">Logged Time</p>
                      <span className="font-mono">{new Date(tx.firstWeightTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-900 font-bold truncate border-t border-slate-100 pt-1.5 flex items-center justify-between">
                    <span className="truncate max-w-[130px]">{tx.materialName}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#F97316] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
