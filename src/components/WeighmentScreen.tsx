import React, { useState, useEffect } from 'react';
import { 
  Play, Radio, Search, ShieldCheck, Check, AlertTriangle, RefreshCw, Layers,
  Camera, FileText, Printer, ChevronRight, User, Trash2, ShieldAlert, BadgeInfo, Sliders, GitBranch,
  Pencil, Lock, ScrollText, Package, Zap, Keyboard, Volume2, VolumeX, HelpCircle, RotateCcw, History, Sparkles, Clock, ArrowRight,
  Sun, Moon, Monitor
} from 'lucide-react';
import { api } from '../utils/api';
import { broadcastTelemetry, openDriverDisplayWindow } from '../utils/telemetryChannel';
import { 
  Vehicle, Customer, Material, Transporter, Driver, Source, Destination, Contract,
  WeighmentTransaction, WeighingControllerSettings, UserDefinedFieldConfig,
  WeighingProcessConfig, DEFAULT_WEIGHING_PROCESSES, WeighingProcessName,
  SystemSettings, MasterFieldControl, DEFAULT_MASTER_FIELDS_CONFIG
} from '../types';
import CCTVStream from './CCTVStream';
import SearchableSelect from './SearchableSelect';
import DriverScoreboardModal from './DriverScoreboardModal';

interface WeighmentScreenProps {
  onTicketSaved: (tx: WeighmentTransaction) => void;
  userPrivileges: string[];
  theme?: 'day' | 'night';
  onToggleTheme?: () => void;
}

export default function WeighmentScreen({ 
  onTicketSaved, 
  userPrivileges,
  theme = 'day',
  onToggleTheme
}: WeighmentScreenProps) {
  // Master Registries (loaded for dropdowns)
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [pendingTxs, setPendingTxs] = useState<WeighmentTransaction[]>([]);

  // Weighing Processes Configuration
  const [weighingProcesses, setWeighingProcesses] = useState<WeighingProcessConfig[]>(DEFAULT_WEIGHING_PROCESSES);

  // Telemetry Setting
  const [controller, setController] = useState<WeighingControllerSettings | null>(null);

  // Active Terminal Form State
  const [rfidTagSearch, setRfidTagSearch] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedContractId, setSelectedContractId] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [selectedTransporterId, setSelectedTransporterId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [selectedProcess, setSelectedProcess] = useState<WeighingProcessName>('Inbound');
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

  // System settings and UDF configurations
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [udfConfigs, setUdfConfigs] = useState<UserDefinedFieldConfig[]>([]);

  // Helpers for Master Fields Control (Transporter, Driver, Destination, Source, Contract)
  const getMasterConfig = (id: 'transporter' | 'driver' | 'destination' | 'source' | 'contract'): MasterFieldControl => {
    if (systemSettings?.masterFieldsConfig && Array.isArray(systemSettings.masterFieldsConfig)) {
      const found = systemSettings.masterFieldsConfig.find(m => m.id === id);
      if (found) return found;
    }
    let enabled = true;
    if (id === 'transporter') enabled = systemSettings?.showTransporter !== false;
    if (id === 'driver') enabled = systemSettings?.showDriver !== false;
    if (id === 'destination') enabled = systemSettings?.showDestination !== false;
    if (id === 'source') enabled = systemSettings?.showSource !== false;
    if (id === 'contract') enabled = systemSettings?.showContract !== false;
    const def = DEFAULT_MASTER_FIELDS_CONFIG.find(m => m.id === id);
    return {
      id,
      name: def?.name || id,
      enabled,
      label: def?.label || id,
      mandatory: false,
      description: def?.description || ''
    };
  };

  const isMasterEnabled = (id: 'transporter' | 'driver' | 'destination' | 'source' | 'contract'): boolean => {
    return getMasterConfig(id).enabled;
  };

  const isMasterMandatory = (id: 'transporter' | 'driver' | 'destination' | 'source' | 'contract'): boolean => {
    const cfg = getMasterConfig(id);
    return cfg.enabled && cfg.mandatory;
  };

  const getMasterLabel = (id: 'transporter' | 'driver' | 'destination' | 'source' | 'contract'): string => {
    return getMasterConfig(id).label;
  };
  
  // Selected pending transaction for Second Weight
  const [activePendingTx, setActivePendingTx] = useState<WeighmentTransaction | null>(null);

  // Dynamic CCTV camera live snapshots
  const [liveEntrySnapshot, setLiveEntrySnapshot] = useState<string | undefined>(undefined);
  const [liveExitSnapshot, setLiveExitSnapshot] = useState<string | undefined>(undefined);

  // Live scale variables
  const [liveWeight, setLiveWeight] = useState(0);
  const [targetWeight, setTargetWeight] = useState(0); // Simulator target
  const [isStable, setIsStable] = useState(true);
  const [isPhysicalScaleConnected, setIsPhysicalScaleConnected] = useState(false);
  const [selectedScaleProtocol, setSelectedScaleProtocol] = useState<'TCP/IP' | 'Serial'>('TCP/IP');
  const [motionTimer, setMotionTimer] = useState<NodeJS.Timeout | null>(null);

  // Manual Weight Override State (Audited for Security)
  const [isManualOverride, setIsManualOverride] = useState(false);
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [manualOverrideWeightInput, setManualOverrideWeightInput] = useState('');
  const [manualOverrideReasonInput, setManualOverrideReasonInput] = useState('');
  const [activeOverrideReason, setActiveOverrideReason] = useState('');

  // Operator Speed Weighing Mode & Keyboard Hotkeys State
  const [speedMode, setSpeedMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('weighbridge_speed_mode') !== 'false';
    } catch {
      return true;
    }
  });

  const [audioFeedback, setAudioFeedback] = useState<boolean>(() => {
    try {
      return localStorage.getItem('weighbridge_audio_beep') !== 'false';
    } catch {
      return true;
    }
  });

  const [showHotkeysModal, setShowHotkeysModal] = useState(false);
  const [showScoreboardModal, setShowScoreboardModal] = useState(false);
  const [lastCompletedTx, setLastCompletedTx] = useState<WeighmentTransaction | null>(null);
  const [recentSpeedHistory, setRecentSpeedHistory] = useState<WeighmentTransaction[]>([]);

  // Web Audio Terminal Beeper
  const playTerminalBeep = (type: 'success' | 'warning' | 'click' = 'success') => {
    if (!audioFeedback) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        // High industrial chime (A5 -> D6)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else if (type === 'warning') {
        // Low industrial error buzz
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else {
        // Crisp tactile click
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, ctx.currentTime);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      }
    } catch {
      // Audio autoplay restrictions before first user interaction
    }
  };

  // Helper to simulate weight movement / motion when vehicle boards scale
  const triggerMotionPeriod = (durationMs = 2800) => {
    setIsStable(false);
    api.setMockStability(false).catch(() => {});
    if (motionTimer) clearTimeout(motionTimer);
    const timer = setTimeout(() => {
      setIsStable(true);
      api.setMockStability(true).catch(() => {});
    }, durationMs);
    setMotionTimer(timer);
  };

  // Manual override for testing or clearing
  const setScaleStability = (stable: boolean) => {
    if (motionTimer) clearTimeout(motionTimer);
    setIsStable(stable);
    api.setMockStability(stable).catch(() => {});
  };

  useEffect(() => {
    return () => {
      if (motionTimer) clearTimeout(motionTimer);
    };
  }, [motionTimer]);

  // Automated Scale Weight Simulation based on active vehicle & weighment mode
  useEffect(() => {
    let mockWeight = 0;
    if (vehicleNumber) {
      const matchedVehicle = vehicles.find(v => v.vehicleNumber === vehicleNumber);
      const baseTare = matchedVehicle ? matchedVehicle.tareWeight : 8500;
      mockWeight = activePendingTx ? baseTare : baseTare + 16000;
      // When a vehicle is identified, simulate movement on the platform for 2.8s
      triggerMotionPeriod(2800);
    } else {
      mockWeight = 0;
      setScaleStability(true);
    }
    
    setTargetWeight(mockWeight);
    api.setMockWeight(mockWeight).catch(() => {});
  }, [vehicleNumber, activePendingTx, vehicles]);
  
  // Screen state
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Synchronize master datasets
  const syncMasters = async () => {
    try {
      const [v, c, m, t, d, p, settings, sysSettings, allTxs, srcList, dstList, cntList] = await Promise.all([
        api.getVehicles(),
        api.getCustomers(),
        api.getMaterials(),
        api.getTransporters(),
        api.getDrivers(),
        api.getPendingTransactions(),
        api.getControllerSettings(),
        api.getSystemSettings(),
        api.getTransactions(),
        api.getSources(),
        api.getDestinations(),
        api.getContracts()
      ]);
      setVehicles(v.filter(x => x.status === 'Active'));
      setCustomers(c.filter(x => x.status === 'Active'));
      setContracts(cntList.filter(x => x.status === 'Active'));
      setMaterials(m.filter(x => x.status === 'Active'));
      setTransporters(t.filter(x => x.status === 'Active'));
      setDrivers(d.filter(x => x.status === 'Active'));
      setSources(srcList.filter(x => x.status === 'Active'));
      setDestinations(dstList.filter(x => x.status === 'Active'));
      setPendingTxs(p);
      setController(settings);
      if (settings && (settings.connectionType === 'Serial' || settings.connectionType === 'TCP/IP')) {
        setSelectedScaleProtocol(settings.connectionType as 'TCP/IP' | 'Serial');
      }

      // Load Weighing Processes configuration from System Settings
      if (sysSettings && sysSettings.weighingProcesses && Array.isArray(sysSettings.weighingProcesses) && sysSettings.weighingProcesses.length > 0) {
        const merged = DEFAULT_WEIGHING_PROCESSES.map(def => {
          const existing = sysSettings.weighingProcesses?.find(x => x.id === def.id);
          return existing ? existing : def;
        });
        setWeighingProcesses(merged);
        
        // Auto select first enabled process if current selection is not enabled
        const enabledProcs = merged.filter(x => x.enabled);
        if (enabledProcs.length > 0) {
          const isCurrentEnabled = enabledProcs.some(x => x.name === selectedProcess);
          if (!isCurrentEnabled) {
            setSelectedProcess(enabledProcs[0].name);
            setProcessType(enabledProcs[0].weighingType);
          }
        }
      }

      // Load System Settings, UDF configurations, and Master Fields Controls
      if (sysSettings) {
        setSystemSettings(sysSettings);
        if (sysSettings.udfConfigs) {
          setUdfConfigs(sysSettings.udfConfigs);
        }
      }

      // Extract unique previous entries combining Master Data and historical logs
      const uniqueSources = Array.from(new Set([
        ...srcList.filter(s => s.status === 'Active').map(s => s.sourceName),
        'Quarry Pit #4', 'Mine Shaft North', 'Silo Yard A', 'Central Depot', 'Dock Berth 2',
        ...allTxs.map(tx => tx.source).filter(Boolean)
      ])) as string[];
      const uniqueDestinations = Array.from(new Set([
        ...dstList.filter(d => d.status === 'Active').map(d => d.destinationName),
        'Pune Plant Bay 2', 'Blast Furnace #1', 'Harbor Terminal 3', 'Warehouse East', 'Export Railhead',
        ...allTxs.map(tx => tx.destination).filter(Boolean)
      ])) as string[];
      setHistoricalSources(uniqueSources);
      setHistoricalDestinations(uniqueDestinations);

      const udfSugs: Record<string, string[]> = {};
      for (let i = 1; i <= 7; i++) {
        const key = `udf${i}`;
        udfSugs[key] = Array.from(new Set(allTxs.map(tx => tx[key]).filter(Boolean))) as string[];
      }
      setHistoricalUdfs(udfSugs);

      // Populate recent speed history and last completed docket
      if (allTxs && allTxs.length > 0) {
        const sorted = [...allTxs].sort((a, b) => new Date(b.firstWeightTime).getTime() - new Date(a.firstWeightTime).getTime());
        setRecentSpeedHistory(sorted.slice(0, 6));
        setLastCompletedTx(prev => prev || sorted[0]);
      }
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
        const res = await api.getLiveWeight(targetWeight, selectedScaleProtocol, isStable);
        
        const socketConnected = !!res.isSocketActive;
        setIsPhysicalScaleConnected(socketConnected);
        
        if (socketConnected && res.isStable !== undefined) {
          setIsStable(res.isStable);
          setLiveWeight(res.weight);
        } else {
          // Simulation mode: if in motion, simulate weight fluctuating on the deck
          if (!isStable && targetWeight > 0) {
            const jitter = Math.floor((Math.random() - 0.5) * 50);
            setLiveWeight(Math.max(0, targetWeight + jitter));
          } else {
            setLiveWeight(res.weight);
          }
        }
      } catch (err) {
        // controller disconnected
      }
    };

    timer = setInterval(fetchWeight, 1000);
    return () => clearInterval(timer);
  }, [targetWeight, selectedScaleProtocol, isStable]);

  // Real-Time Telemetry Broadcast to 2nd Monitor / Driver Outdoor Display
  useEffect(() => {
    broadcastTelemetry({
      liveWeight,
      isStable,
      vehicleNumber,
      customerName: customers.find(c => c.id === selectedCustomerId)?.customerName || '',
      materialName: materials.find(m => m.id === selectedMaterialId)?.materialName || '',
      firstWeight: activePendingTx ? activePendingTx.firstWeight : undefined,
      secondWeight: activePendingTx ? liveWeight : undefined,
      netWeight: activePendingTx ? Math.abs(liveWeight - activePendingTx.firstWeight) : undefined,
      transactionNo: activePendingTx ? activePendingTx.transactionNo : undefined,
      weighbridgeName: systemSettings?.weighbridgeName,
      companyName: systemSettings?.companyName,
      timestamp: Date.now()
    });
  }, [
    liveWeight, isStable, vehicleNumber, selectedCustomerId, selectedMaterialId,
    activePendingTx, customers, materials, systemSettings
  ]);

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

      if (details.defaultSource) setSource(details.defaultSource);
      if (details.defaultDestination) setDestination(details.defaultDestination);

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
      setSelectedContractId('');
      setSelectedMaterialId(vehicle.defaultMaterialId || '');
      setSelectedTransporterId(vehicle.defaultTransporterId || '');
      
      const matchD = drivers.find(d => d.id === vehicle.defaultDriverId || d.driverName === vehicle.defaultDriverId);
      setSelectedDriverId(matchD ? matchD.id || matchD.driverName : '');

      if (vehicle.defaultSource) setSource(vehicle.defaultSource);
      if (vehicle.defaultDestination) setDestination(vehicle.defaultDestination);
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
    if (tx.weighingProcess) {
      setSelectedProcess(tx.weighingProcess as WeighingProcessName);
    }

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

    if (tx.entryImagePath) setLiveEntrySnapshot(tx.entryImagePath);
    if (tx.exitImagePath) setLiveExitSnapshot(tx.exitImagePath);
    if (tx.contractId) setSelectedContractId(tx.contractId);
    else setSelectedContractId('');

    setSuccessMessage(`Loaded standard ticket ${tx.transactionNo} for vehicle second weighment`);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Update Pending Docket Metadata (Weights and Timestamps remain locked)
  const handleUpdatePendingDocket = async () => {
    if (!activePendingTx) return;
    if (!vehicleNumber.trim()) {
      setValidationError('Vehicle Registration is mandatory.');
      return;
    }
    const custObj = customers.find(c => c.id === selectedCustomerId);
    let matObj = materials.find(m => m.id === selectedMaterialId);
    const transObj = transporters.find(t => t.id === selectedTransporterId);
    const cntObj = contracts.find(cnt => cnt.id === selectedContractId || cnt.contractCode === selectedContractId);

    if (!matObj && cntObj && cntObj.materials) {
      const cMat = cntObj.materials.find(m => 
        (m.materialId && m.materialId === selectedMaterialId) || 
        m.materialName.toLowerCase() === selectedMaterialId.toLowerCase() || 
        `cnt_mat_${m.materialName}` === selectedMaterialId
      );
      if (cMat) {
        matObj = {
          id: cMat.materialId || selectedMaterialId,
          materialCode: cMat.materialCode || 'CNT-MAT',
          materialName: cMat.materialName,
          unit: cMat.unit || 'MT',
          density: 1,
          status: 'Active'
        };
      }
    }

    setLoading(true);
    setValidationError('');
    try {
      const updated = await api.updateTransaction(activePendingTx.id, {
        vehicleNumber: vehicleNumber.toUpperCase().trim(),
        rfidTag: rfidTagSearch.trim() || undefined,
        customerName: custObj ? custObj.customerName : (activePendingTx.customerName || ''),
        materialName: matObj ? matObj.materialName : (activePendingTx.materialName || ''),
        transporterName: transObj ? transObj.transporterName : (activePendingTx.transporterName || ''),
        driverName: selectedDriverId || activePendingTx.driverName || '',
        weighingProcess: selectedProcess,
        contractId: cntObj ? cntObj.id : (selectedContractId ? selectedContractId : undefined),
        contractCode: cntObj ? cntObj.contractCode : undefined,
        source: source || undefined,
        destination: destination || undefined,
        remarks: remarks || undefined,
        udf1, udf2, udf3, udf4, udf5, udf6, udf7
      });

      setActivePendingTx(updated);
      setSuccessMessage(`Pending docket #${updated.transactionNo} metadata updated. Scale weights remain tamper-proof.`);
      const pTxs = await api.getPendingTransactions();
      setPendingTxs(pTxs);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err: any) {
      setValidationError(err.message || 'Failed to update docket info.');
    } finally {
      setLoading(false);
    }
  };

  // Speed Repeat / Shuttle Trip Handler
  const handleRepeatLastTrip = (targetTx?: WeighmentTransaction) => {
    const tx = targetTx || lastCompletedTx;
    if (!tx) {
      setValidationError('No previous transaction available to repeat.');
      playTerminalBeep('warning');
      return;
    }
    
    handleClearForm();

    // Auto-fill from transaction
    handleVehicleChange(tx.vehicleNumber);
    setRfidTagSearch(tx.rfidTag || '');

    // Match customer
    const cust = customers.find(c => c.customerName.toLowerCase() === tx.customerName.toLowerCase());
    if (cust) setSelectedCustomerId(cust.id);

    // Match contract
    if (tx.contractId) {
      setSelectedContractId(tx.contractId);
    }

    // Match material
    const mat = materials.find(m => m.materialName.toLowerCase() === tx.materialName.toLowerCase());
    if (mat) setSelectedMaterialId(mat.id);
    else if (tx.contractId) setSelectedMaterialId(`cnt_mat_${tx.materialName}`);

    // Match transporter & driver
    const trans = transporters.find(t => t.transporterName.toLowerCase() === tx.transporterName.toLowerCase());
    if (trans) setSelectedTransporterId(trans.id);
    setSelectedDriverId(tx.driverName || '');

    // Route & Process
    if (tx.source) setSource(tx.source);
    if (tx.destination) setDestination(tx.destination);
    if (tx.weighingProcess) {
      setSelectedProcess(tx.weighingProcess as WeighingProcessName);
      const procCfg = weighingProcesses.find(p => p.name === tx.weighingProcess);
      if (procCfg) setProcessType(procCfg.weighingType);
    }

    setSuccessMessage(`⚡ Speed Shuttle: Loaded repeat parameters for Vehicle ${tx.vehicleNumber} (${tx.materialName}) [F10]`);
    playTerminalBeep('click');
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Cycle through weighing processes via hotkey F6
  const handleCycleProcess = () => {
    const enabledProcs = weighingProcesses.filter(p => p.enabled);
    if (enabledProcs.length <= 1) return;
    const currentIndex = enabledProcs.findIndex(p => p.name === selectedProcess);
    const nextIndex = (currentIndex + 1) % enabledProcs.length;
    const nextProc = enabledProcs[nextIndex];
    setSelectedProcess(nextProc.name);
    setProcessType(nextProc.weighingType);
    playTerminalBeep('click');
    setSuccessMessage(`Process Cycled: ${nextProc.name} [${nextProc.weighingType}] [F6]`);
    setTimeout(() => setSuccessMessage(''), 2500);
  };

  // Instant Focus on Vehicle Input [F7]
  const handleFocusVehicleInput = () => {
    const el = document.querySelector('#scale-vehicle-input input') as HTMLInputElement | null;
    if (el) {
      el.focus();
      el.select();
      playTerminalBeep('click');
    }
  };

  // Global Operator Keyboard Hotkeys Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      // F1 or ? (outside text input) -> Toggle Cheatsheet
      if (e.key === 'F1' || (e.key === '?' && !isInput)) {
        e.preventDefault();
        setShowHotkeysModal(prev => !prev);
        return;
      }

      // Escape -> Close modal if open, otherwise clear form
      if (e.key === 'Escape') {
        if (showScoreboardModal) {
          e.preventDefault();
          setShowScoreboardModal(false);
          return;
        }
        if (showHotkeysModal) {
          e.preventDefault();
          setShowHotkeysModal(false);
          return;
        }
        if (showOverrideModal) {
          e.preventDefault();
          setShowOverrideModal(false);
          return;
        }
        e.preventDefault();
        handleClearForm();
        playTerminalBeep('click');
        return;
      }

      // F11 -> Toggle Driver Remote Scoreboard Display
      if (e.key === 'F11') {
        e.preventDefault();
        setShowScoreboardModal(prev => !prev);
        playTerminalBeep('click');
        return;
      }

      // F3 -> Toggle Day / Night High-Contrast Booth Mode
      if (e.key === 'F3') {
        e.preventDefault();
        if (onToggleTheme) {
          onToggleTheme();
          playTerminalBeep('click');
        }
        return;
      }

      // F2 or Ctrl+Enter -> Capture & Save Weighment Docket
      if (e.key === 'F2' || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        handleSaveTransaction();
        return;
      }

      // Space -> Quick certify / stabilize if outside text inputs
      if (e.key === ' ' && !isInput) {
        e.preventDefault();
        if (!isStable) {
          setScaleStability(true);
        } else if (vehicleNumber && selectedCustomerId && selectedMaterialId) {
          handleSaveTransaction();
        } else {
          handleFocusVehicleInput();
        }
        return;
      }

      // F4 -> Reprint / Print Docket
      if (e.key === 'F4') {
        e.preventDefault();
        if (lastCompletedTx) {
          onTicketSaved(lastCompletedTx);
        } else {
          setValidationError('No recent docket available to print. Complete a weighment first [F4].');
          playTerminalBeep('warning');
          setTimeout(() => setValidationError(''), 4000);
        }
        return;
      }

      // F5 -> Refresh telemetry and masters
      if (e.key === 'F5' && !e.ctrlKey) {
        e.preventDefault();
        syncMasters();
        playTerminalBeep('click');
        setSuccessMessage('Scale Telemetry & Masters Synchronized [F5]');
        setTimeout(() => setSuccessMessage(''), 2500);
        return;
      }

      // F6 -> Cycle Process
      if (e.key === 'F6') {
        e.preventDefault();
        handleCycleProcess();
        return;
      }

      // F7 -> Focus Vehicle Input
      if (e.key === 'F7') {
        e.preventDefault();
        handleFocusVehicleInput();
        return;
      }

      // F8 -> Next Pending Vehicle Return
      if (e.key === 'F8') {
        e.preventDefault();
        if (pendingTxs.length > 0) {
          const nextTx = activePendingTx
            ? pendingTxs.find(tx => tx.id !== activePendingTx.id) || pendingTxs[0]
            : pendingTxs[0];
          loadPendingTx(nextTx);
          playTerminalBeep('click');
        } else {
          setValidationError('No pending return vehicles in queue [F8].');
          playTerminalBeep('warning');
          setTimeout(() => setValidationError(''), 3000);
        }
        return;
      }

      // F9 -> Manual Weight Override Modal
      if (e.key === 'F9') {
        e.preventDefault();
        handleOpenOverrideModal();
        return;
      }

      // F10 or Alt+R -> Speed Repeat Last Trip
      if (e.key === 'F10' || (e.altKey && (e.key === 'r' || e.key === 'R'))) {
        e.preventDefault();
        handleRepeatLastTrip();
        return;
      }

      // Alt + 1..5 -> Quick Pick Pending Vehicle by Index
      if (e.altKey && e.key >= '1' && e.key <= '5') {
        const idx = parseInt(e.key, 10) - 1;
        if (pendingTxs[idx]) {
          e.preventDefault();
          loadPendingTx(pendingTxs[idx]);
          playTerminalBeep('click');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showHotkeysModal, showOverrideModal, showScoreboardModal, isStable, vehicleNumber, 
    selectedCustomerId, selectedMaterialId, lastCompletedTx, 
    weighingProcesses, selectedProcess, pendingTxs, activePendingTx,
    audioFeedback, onToggleTheme
  ]);

  // Reset screen inputs
  const handleClearForm = () => {
    setActivePendingTx(null);
    setVehicleNumber('');
    setRfidTagSearch('');
    setSelectedCustomerId('');
    setSelectedContractId('');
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
    setLiveEntrySnapshot(undefined);
    setLiveExitSnapshot(undefined);
    setValidationError('');
    setLookupError('');
    setScaleStability(true);
    setIsManualOverride(false);
    setActiveOverrideReason('');

    const enabledProcs = weighingProcesses.filter(p => p.enabled);
    if (enabledProcs.length > 0) {
      setSelectedProcess(enabledProcs[0].name);
      setProcessType(enabledProcs[0].weighingType);
    }
  };

  const handleOpenOverrideModal = () => {
    setManualOverrideWeightInput(liveWeight > 0 ? String(liveWeight) : '');
    setManualOverrideReasonInput('');
    setShowOverrideModal(true);
  };

  const handleApplyManualOverride = (e: React.FormEvent) => {
    e.preventDefault();
    const weightNum = parseFloat(manualOverrideWeightInput);
    if (isNaN(weightNum) || weightNum <= 0) {
      setValidationError('Please specify a positive valid weight value for manual override.');
      return;
    }
    if (!manualOverrideReasonInput.trim()) {
      setValidationError('A mandatory security override reason is required for administrative auditing.');
      return;
    }
    setLiveWeight(weightNum);
    setIsManualOverride(true);
    setActiveOverrideReason(manualOverrideReasonInput.trim());
    setIsStable(true);
    setShowOverrideModal(false);
    setSuccessMessage(`Manual weight override calibrated to ${weightNum.toLocaleString()} kg (Reason: ${manualOverrideReasonInput.trim()})`);
    setTimeout(() => setSuccessMessage(''), 5000);
  };

  const handleCancelManualOverride = () => {
    setIsManualOverride(false);
    setActiveOverrideReason('');
    setSuccessMessage('Restored digital scale telemetry mode.');
    setTimeout(() => setSuccessMessage(''), 3000);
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

    // Motion protection - block saving when weight is moving
    if (!isStable) {
      setValidationError('CANNOT SAVE TRANSACTION: Scale reading is currently in motion [Status: M]. Weighbridge safety regulations require the scale to reach a stable state [Status: S] before saving.');
      setSuccessMessage('');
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

    // Validate enabled mandatory Master Data Fields
    if (isMasterEnabled('source') && isMasterMandatory('source') && !source.trim()) {
      setValidationError(`Field "${getMasterLabel('source')}" is mandatory.`);
      return;
    }
    if (isMasterEnabled('contract') && isMasterMandatory('contract') && !selectedContractId) {
      setValidationError(`Field "${getMasterLabel('contract')}" is mandatory.`);
      return;
    }
    if (isMasterEnabled('transporter') && isMasterMandatory('transporter') && !selectedTransporterId) {
      setValidationError(`Field "${getMasterLabel('transporter')}" is mandatory.`);
      return;
    }
    if (isMasterEnabled('driver') && isMasterMandatory('driver') && !selectedDriverId) {
      setValidationError(`Field "${getMasterLabel('driver')}" is mandatory.`);
      return;
    }
    if (isMasterEnabled('destination') && isMasterMandatory('destination') && !destination.trim()) {
      setValidationError(`Field "${getMasterLabel('destination')}" is mandatory.`);
      return;
    }

    setLoading(true);

    try {
      const customerObj = customers.find(c => c.id === selectedCustomerId);
      let materialObj = materials.find(m => m.id === selectedMaterialId);
      const transporterObj = transporters.find(t => t.id === selectedTransporterId);
      const contractObj = contracts.find(cnt => cnt.id === selectedContractId || cnt.contractCode === selectedContractId);

      if (!materialObj && contractObj && contractObj.materials) {
        const cMat = contractObj.materials.find(m => 
          (m.materialId && m.materialId === selectedMaterialId) || 
          m.materialName.toLowerCase() === selectedMaterialId.toLowerCase() || 
          `cnt_mat_${m.materialName}` === selectedMaterialId
        );
        if (cMat) {
          materialObj = {
            id: cMat.materialId || selectedMaterialId,
            materialCode: cMat.materialCode || 'CNT-MAT',
            materialName: cMat.materialName,
            unit: cMat.unit || 'MT',
            density: 1,
            status: 'Active'
          };
        }
      }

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
        weighingProcess: selectedProcess,
        contractId: contractObj ? contractObj.id : (selectedContractId ? selectedContractId : undefined),
        contractCode: contractObj ? contractObj.contractCode : undefined,
        capturedWeight: liveWeight,
        remarks: selectedProcess === 'Tare Update' 
          ? (remarks ? `${remarks} (Tare calibrated to ${liveWeight.toLocaleString()} kg)` : `Tare calibrated to ${liveWeight.toLocaleString()} kg`)
          : remarks,
        source,
        destination,
        udf1,
        udf2,
        udf3,
        udf4,
        udf5,
        udf6,
        udf7,
        isStable: true,
        weightStatus: 'S',
        isManualOverride,
        overrideReason: isManualOverride ? activeOverrideReason : undefined
      };

      const result = await api.saveTransaction(payload);

      // If this is a Tare Update process, update the vehicle's registered tare weight
      if (selectedProcess === 'Tare Update') {
        const vehicleMatch = vehicles.find(v => v.vehicleNumber.toLowerCase() === vehicleNumber.toLowerCase());
        if (vehicleMatch && vehicleMatch.id) {
          try {
            await api.updateVehicle(vehicleMatch.id, {
              ...vehicleMatch,
              tareWeight: liveWeight
            });
          } catch (vehErr) {
            console.warn('Vehicle master tare update notice:', vehErr);
          }
        }
      }
      
      let note = `Ticket Saved Successfully: ${result.transactionNo}${selectedProcess === 'Tare Update' ? ' (Master Tare Updated)' : ''}`;
      if ((result as any).emailDispatched && (result as any).emailRecipients?.length > 0) {
        note += ` | Email sent to ${(result as any).emailRecipients.join(', ')}`;
      }
      if ((result as any).apiPushDispatched) {
        note += ` | Auto-pushed to External ERP API`;
      }
      setSuccessMessage(note);
      handleClearForm();
      if (result.entryImagePath) setLiveEntrySnapshot(result.entryImagePath);
      if (result.exitImagePath) setLiveExitSnapshot(result.exitImagePath);
      syncMasters();

      // Trigger callback (loads print dialog on parent)
      onTicketSaved(result);

      // Record last completed docket for speed shuttle & audio feedback
      setLastCompletedTx(result);
      setRecentSpeedHistory(prev => [result, ...prev.filter(x => x.id !== result.id)].slice(0, 6));
      playTerminalBeep('success');

      setTimeout(() => setSuccessMessage(''), 5000);

    } catch (err: any) {
      setValidationError(err.message || 'Failed to capture scale weighing.');
      playTerminalBeep('warning');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="weighing-screen" className="grid grid-cols-1 xl:grid-cols-3 gap-6 font-sans">
      
      {/* Operating panel + Form Inputs (Left 2 Columns) */}
      <div className="xl:col-span-2 space-y-6">
        
        {/* OPERATOR SPEED WEIGHING & HOTKEYS COMMAND BAR */}
        <div className="bg-slate-900 border-2 border-slate-950 rounded-2xl p-3.5 text-white flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-[4px_4px_0px_#000]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !speedMode;
                setSpeedMode(next);
                try { localStorage.setItem('weighbridge_speed_mode', String(next)); } catch {}
                playTerminalBeep('click');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black font-mono uppercase tracking-wider flex items-center gap-1.5 border-2 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none ${
                speedMode
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-300 ring-2 ring-orange-500/50'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Toggle Speed Weighing Mode (Quick Shuttle, Hotkeys & Express Queue)"
            >
              <Zap className={`w-3.5 h-3.5 ${speedMode ? 'text-amber-200 animate-pulse fill-amber-200' : 'text-slate-500'}`} />
              Speed Mode: {speedMode ? 'ACTIVE' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setShowHotkeysModal(true)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-black font-mono uppercase tracking-wider flex items-center gap-1.5 transition"
              title="View full keyboard hotkeys guide [F1 or ?]"
            >
              <Keyboard className="w-3.5 h-3.5 text-orange-400" />
              Hotkeys <kbd className="bg-slate-900 px-1 py-0.2 rounded text-[9px] border border-slate-700">F1 / ?</kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !audioFeedback;
                setAudioFeedback(next);
                try { localStorage.setItem('weighbridge_audio_beep', String(next)); } catch {}
                if (next) playTerminalBeep('success');
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-mono font-bold flex items-center gap-1 transition"
              title={audioFeedback ? "Terminal Acoustic Beeper Enabled" : "Terminal Acoustic Beeper Muted"}
            >
              {audioFeedback ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[10px] hidden sm:inline font-mono">Beeper ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[10px] hidden sm:inline text-slate-500 font-mono">Muted</span>
                </>
              )}
            </button>

            {/* Driver Remote Scoreboard Display Launch [F11] */}
            <button
              type="button"
              onClick={() => {
                setShowScoreboardModal(true);
                playTerminalBeep('click');
              }}
              className="px-3 py-1.5 bg-[#F97316] hover:bg-orange-600 text-white border-2 border-slate-950 rounded-xl text-xs font-black font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none transition-all"
              title="Launch Outdoor Driver Remote LED Scoreboard Display [F11]"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Scoreboard</span>
              <kbd className="bg-black/30 px-1 py-0.2 rounded text-[9px] border border-white/20">F11</kbd>
            </button>

            {/* Direct 2nd Monitor Pop-Out Button */}
            <button
              type="button"
              onClick={async () => {
                playTerminalBeep('click');
                await openDriverDisplayWindow();
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border-2 border-slate-700 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none transition-all"
              title="Pop-out Live Driver Display onto Secondary Monitor (HDMI / Extended Display)"
            >
              <Monitor className="w-3.5 h-3.5 text-[#F97316]" />
              <span className="hidden sm:inline">2nd Monitor</span>
            </button>

            {/* Day / Night High-Contrast Booth Mode Toggle [F3] */}
            {onToggleTheme && (
              <button
                type="button"
                onClick={() => {
                  onToggleTheme();
                  playTerminalBeep('click');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border-2 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none ${
                  theme === 'night'
                    ? 'bg-slate-800 text-amber-300 border-amber-500/60 hover:bg-slate-700'
                    : 'bg-white text-slate-800 border-slate-950 hover:bg-slate-100'
                }`}
                title={`Toggle Day / Night High-Contrast Booth Mode [F3] (Current: ${theme === 'night' ? 'Night Mode' : 'Day Mode'})`}
              >
                {theme === 'night' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden sm:inline">Night Booth</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-600" />
                    <span className="hidden sm:inline">Day Booth</span>
                  </>
                )}
                <kbd className="bg-slate-950 text-slate-300 px-1 py-0.2 rounded text-[9px] border border-slate-700">F3</kbd>
              </button>
            )}
          </div>

          {/* Quick Repeat Last Trip Action Button */}
          {lastCompletedTx && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRepeatLastTrip()}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border-2 border-orange-500/70 hover:border-orange-500 text-orange-400 hover:text-orange-300 rounded-xl text-xs font-black font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm active:translate-y-[1px]"
                title={`Quick Repeat Shuttle Trip: ${lastCompletedTx.vehicleNumber} (${lastCompletedTx.materialName}) [F10]`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Repeat Last <span className="text-white font-bold hidden sm:inline">[{lastCompletedTx.vehicleNumber}]</span>
                <kbd className="bg-slate-950 text-orange-400 px-1 py-0.2 rounded text-[9px] border border-orange-500/50">F10</kbd>
              </button>
            </div>
          )}
        </div>

        {/* SPEED MODE EXPRESS RETURN QUEUE (When Speed Mode is Active) */}
        {speedMode && (
          <div className="bg-amber-50 border-2 border-slate-950 p-3 rounded-2xl space-y-2 shadow-[3px_3px_0px_#000]">
            <div className="flex items-center justify-between text-xs font-mono font-black text-amber-950">
              <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5 text-[#F97316] fill-[#F97316]" />
                Express Return Queue & Shuttle Shortcuts
              </span>
              <span className="text-[10px] text-slate-500 font-normal">
                Press hotkey or click chip to auto-load scale
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Pending Return Chips (Alt+1 to Alt+5) */}
              {pendingTxs.length > 0 ? (
                pendingTxs.slice(0, 5).map((tx, idx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => loadPendingTx(tx)}
                    className={`px-2.5 py-1 rounded-lg border-2 text-xs font-mono font-black flex items-center gap-1.5 transition-all shadow-[1px_1px_0px_#000] active:translate-y-[1px] ${
                      activePendingTx?.id === tx.id
                        ? 'bg-amber-400 text-slate-950 border-slate-950 ring-2 ring-amber-500'
                        : 'bg-white text-slate-900 border-slate-950 hover:bg-orange-50'
                    }`}
                  >
                    <span className="px-1 py-0.2 bg-slate-900 text-amber-300 rounded text-[9px]">
                      Alt+{idx + 1}
                    </span>
                    <span>{tx.vehicleNumber}</span>
                    <span className="text-[10px] text-slate-500 font-normal">({tx.firstWeight} kg)</span>
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-slate-500 font-mono italic">
                  No return trucks in pending queue &bull; Scale ready for new arrivals [F7]
                </span>
              )}
            </div>
          </div>
        )}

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
                {isPhysicalScaleConnected 
                  ? `${selectedScaleProtocol} ACTIVE SCALE STREAM` 
                  : `CLOUD RUN ${selectedScaleProtocol} SIMULATOR`}
              </span>
            </div>
            
            <div className="flex flex-wrap items-center gap-2 mt-2 z-10 relative">
              <span className="text-[10px] font-black text-slate-400 uppercase font-mono">Channel:</span>
              <div className="inline-flex bg-slate-900 border border-slate-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSelectedScaleProtocol('TCP/IP')}
                  className={`px-2 py-1 text-[9px] font-black uppercase font-mono rounded-md transition-all ${
                    selectedScaleProtocol === 'TCP/IP'
                      ? 'bg-[#F97316] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  TCP/IP Port
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedScaleProtocol('Serial')}
                  className={`px-2 py-1 text-[9px] font-black uppercase font-mono rounded-md transition-all ${
                    selectedScaleProtocol === 'Serial'
                      ? 'bg-[#F97316] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Serial COM
                </button>
              </div>

              {/* Quick Motion / Stability testing buttons */}
              <div className="inline-flex bg-slate-900 border border-slate-800 p-0.5 rounded-lg ml-1">
                <button
                  type="button"
                  onClick={() => setScaleStability(true)}
                  className={`px-2 py-1 text-[9px] font-black uppercase font-mono rounded-md transition-all flex items-center gap-1 ${
                    isStable
                      ? 'bg-emerald-500 text-slate-950 shadow-sm font-black'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Lock reading as Stable [S]"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isStable ? 'bg-black' : 'bg-slate-500'}`}></span>
                  Stable [S]
                </button>
                <button
                  type="button"
                  onClick={() => setScaleStability(false)}
                  className={`px-2 py-1 text-[9px] font-black uppercase font-mono rounded-md transition-all flex items-center gap-1 ${
                    !isStable
                      ? 'bg-amber-400 text-slate-950 shadow-sm font-black animate-pulse'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Simulate weight movement / motion [M]"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${!isStable ? 'bg-black' : 'bg-slate-500'}`}></span>
                  Motion [M]
                </button>
              </div>
            </div>

            {/* Live Status and Mode Indicator */}
            <div className="pt-1">
              {isStable ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-400 font-mono text-[10px] font-black tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  STATUS: [S] STABLE WEIGHT LOCKED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-950 border border-amber-500 text-amber-300 font-mono text-[10px] font-black tracking-wider animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  STATUS: [M] WEIGHT IN MOTION — CANNOT SAVE
                </span>
              )}
            </div>

            {activePendingTx && (
              <div className="text-[10px] bg-amber-950 border-2 border-amber-500/50 px-2 py-1 rounded text-amber-300 font-bold uppercase mt-2 max-w-fit font-mono shadow-[2px_2px_0px_#000]">
                SECOND WEIGHT MODE // FIRST: {activePendingTx.firstWeight.toLocaleString()} kg
              </div>
            )}
          </div>

          {/* Core Weigh Indicator */}
          <div className="flex flex-col items-end gap-1.5 z-10 select-none bg-black/70 px-6 py-4 rounded-xl border-2 border-slate-950 shadow-inner w-full md:w-auto">
            <div className="flex items-baseline gap-3">
              <span className={`text-6xl md:text-7xl font-black font-mono tracking-wider text-right min-w-[150px] transition-colors ${
                isStable ? 'text-emerald-400' : 'text-amber-400 animate-pulse'
              }`}>
                {liveWeight.toLocaleString()}
              </span>
              <span className={`text-2xl font-black font-mono ${isStable ? 'text-emerald-500' : 'text-amber-500'}`}>kg</span>
              
              {/* Annunciator LED Panel: S (Stable), M (Motion), Z (Zero) */}
              <div className="flex flex-col gap-1.5 ml-4 border-l-2 border-slate-900 pl-4">
                {/* S: Stable */}
                <button
                  type="button"
                  onClick={() => setScaleStability(true)}
                  className={`w-5 h-5 rounded border border-slate-950 flex items-center justify-center text-[10px] font-black transition-all ${
                    isStable 
                      ? 'bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.9)] ring-1 ring-emerald-300' 
                      : 'bg-slate-900 text-slate-600 hover:text-slate-400'
                  }`} 
                  title={isStable ? "Scale is Stable [S]" : "Click to lock Stable [S]"}
                >
                  S
                </button>
                {/* M: Motion */}
                <button
                  type="button"
                  onClick={() => setScaleStability(false)}
                  className={`w-5 h-5 rounded border border-slate-950 flex items-center justify-center text-[10px] font-black transition-all ${
                    !isStable 
                      ? 'bg-amber-400 text-slate-950 font-black animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.9)] ring-1 ring-amber-300' 
                      : 'bg-slate-900 text-slate-600 hover:text-slate-400'
                  }`} 
                  title={!isStable ? "Weight in Motion [M]" : "Click to simulate Motion [M]"}
                >
                  M
                </button>
                {/* Z: Zero */}
                <span 
                  className={`w-5 h-5 rounded border border-slate-950 flex items-center justify-center text-[10px] font-black ${
                    liveWeight === 0 
                      ? 'bg-blue-400 text-slate-950 shadow-[0_0_8px_rgba(96,165,250,0.9)]' 
                      : 'bg-slate-900 text-slate-600'
                  }`} 
                  title="Center of Zero [Z]"
                >
                  Z
                </span>
              </div>
            </div>

            {/* Micro status ticker under digits */}
            <div className="text-[9px] font-mono font-black uppercase tracking-wider flex flex-wrap items-center justify-between gap-1.5 w-full pt-1">
              {isStable ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> STABLE WEIGHT LOCKED [S]
                </span>
              ) : (
                <span className="text-amber-400 flex items-center gap-1 animate-pulse">
                  <AlertTriangle className="w-3 h-3 text-amber-400" /> SCALE IN MOTION [M] — CANNOT SAVE
                </span>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowScoreboardModal(true);
                    playTerminalBeep('click');
                  }}
                  className="inline-flex items-center gap-1 text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-orange-400 border border-orange-500/50 transition-colors"
                  title="Launch Outdoor Driver Remote LED Scoreboard Mirror [F11]"
                >
                  <Radio className="w-2.5 h-2.5 text-orange-400" />
                  Scoreboard [F11]
                </button>

                <button
                  type="button"
                  onClick={handleOpenOverrideModal}
                  className="inline-flex items-center gap-1 text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/50 transition-colors"
                  title="Manually override live scale weight (audited in security log)"
                >
                  <Sliders className="w-2.5 h-2.5 text-[#F97316]" />
                  {isManualOverride ? 'Edit Override' : 'Manual Override'}
                </button>
              </div>
            </div>

            {/* Warning banner when Manual Override is Active */}
            {isManualOverride && (
              <div className="w-full mt-1 bg-amber-950/90 border border-amber-500 rounded p-1.5 flex items-center justify-between gap-2 text-[9px] font-mono text-amber-200">
                <span className="flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>OVERRIDE ACTIVE: <strong className="text-white">{activeOverrideReason}</strong></span>
                </span>
                <button
                  type="button"
                  onClick={handleCancelManualOverride}
                  className="underline text-amber-300 hover:text-white shrink-0 font-bold"
                >
                  Reset Scale
                </button>
              </div>
            )}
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
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center justify-between">
                  <span>Vehicle Number *</span>
                  <kbd className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded text-[9px] font-mono border border-slate-400 font-black">
                    F7
                  </kbd>
                </label>
                <div className="mt-1">
                  <SearchableSelect
                    id="scale-vehicle-input"
                    options={vehicles.map(v => ({ value: v.vehicleNumber, label: v.vehicleNumber, sublabel: v.rfidTag ? `RFID: ${v.rfidTag}` : undefined }))}
                    value={vehicleNumber}
                    onChange={handleVehicleChange}
                    placeholder="Search or type Vehicle... [F7]"
                    isCreatable={true}
                  />
                </div>
                <div className="mt-1 text-[9px] text-slate-500 font-bold uppercase">
                  Or type vehicle number if unregistered. Tag lookup links vehicle master profiles.
                </div>
              </div>

              {/* Weighing Process Main Option */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#F97316]" />
                    Weighing Process *
                  </label>
                  <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
                    processType === 'Single' 
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-400' 
                      : 'bg-blue-100 text-blue-900 border-blue-400'
                  }`}>
                    {processType} Workflow
                  </span>
                </div>

                <div className="mt-1">
                  {weighingProcesses.filter(p => p.enabled).length === 0 ? (
                    <div className="p-3 bg-rose-50 border-2 border-rose-300 rounded-lg text-xs text-rose-900 font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>No weighing processes enabled. Enable them in Settings &gt; Weighing Processes.</span>
                    </div>
                  ) : (
                    <select
                      value={selectedProcess}
                      disabled={!!activePendingTx}
                      onChange={e => {
                        const newProcessName = e.target.value as WeighingProcessName;
                        setSelectedProcess(newProcessName);
                        const match = weighingProcesses.find(p => p.name === newProcessName);
                        if (match) {
                          setProcessType(match.weighingType);
                        }
                      }}
                      className={`w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-black uppercase focus:ring-2 focus:ring-[#F97316] outline-none text-slate-900 ${
                        activePendingTx ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : ''
                      }`}
                    >
                      {weighingProcesses.filter(p => p.enabled).map(proc => (
                        <option key={proc.id} value={proc.name}>
                          {proc.name} — [{proc.weighingType} Weighment]
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Workflow purpose and execution details */}
                {(() => {
                  const activeConfig = weighingProcesses.find(p => p.name === selectedProcess);
                  if (!activeConfig) return null;
                  return (
                    <div className="mt-1.5 p-2.5 bg-slate-50 border border-slate-300 rounded-lg space-y-1 text-left">
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                        <span className="text-slate-800 flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-[#F97316] inline-block" />
                          Purpose: <strong className="text-slate-950">{activeConfig.name}</strong>
                        </span>
                        <span className="text-slate-500 font-normal">
                          Workflow: <strong className="text-slate-800">{activeConfig.weighingType}</strong>
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-600 font-sans leading-tight">
                        {activeConfig.description}
                      </p>
                      
                      {selectedProcess === 'Tare Update' && (
                        <div className="mt-1 p-1.5 bg-amber-50 border border-amber-300 rounded text-[10px] text-amber-900 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          Tare Calibration: Platform weight will update vehicle's master tare record.
                        </div>
                      )}
                      
                      {activePendingTx && (
                        <div className="mt-1 p-1.5 bg-blue-50 border border-blue-300 rounded text-[10px] text-blue-900 font-bold flex items-center gap-1">
                          <BadgeInfo className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          Second weight return ticket ({activePendingTx.transactionNo}).
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Source / Origin */}
              {isMasterEnabled('source') && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                      {getMasterLabel('source')} {isMasterMandatory('source') ? '*' : ''}
                    </label>
                    <span className="text-[9px] font-mono text-slate-400">
                      {isMasterMandatory('source') ? 'Required' : 'Optional Master'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <SearchableSelect
                      options={[
                        ...sources.map(s => ({ value: s.sourceName, label: s.sourceName, sublabel: s.sourceCode + (s.location ? ` • ${s.location}` : '') })),
                        ...historicalSources
                          .filter(hs => !sources.some(s => s.sourceName.toLowerCase() === hs.toLowerCase()))
                          .map(s => ({ value: s, label: s }))
                      ]}
                      value={source}
                      onChange={setSource}
                      placeholder={`SELECT OR TYPE ${getMasterLabel('source').toUpperCase()}...`}
                      isCreatable={true}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right Col Form */}
            <div className="space-y-4">
              {/* Company designation */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Company (Customer / Supplier) *</label>
                <div className="mt-1">
                  <SearchableSelect
                    options={customers.map(c => ({ 
                      value: c.id, 
                      label: c.customerName, 
                      sublabel: `${c.customerCode} • [${(c.companyType || 'Customer').toUpperCase()}]` 
                    }))}
                    value={selectedCustomerId}
                    onChange={(val) => {
                      setSelectedCustomerId(val);
                      const newCust = customers.find(c => c.id === val);

                      if (!val) {
                        // Clear contract and synthetic material if company cleared
                        setSelectedContractId('');
                        if (selectedMaterialId.startsWith('cnt_mat_')) {
                          setSelectedMaterialId('');
                        }
                        return;
                      }

                      // If selected contract does not belong to this newly selected company, clear contract
                      if (selectedContractId) {
                        const cnt = contracts.find(c => c.id === selectedContractId);
                        const belongs = cnt && (
                          cnt.companyId === val || 
                          (newCust && cnt.companyName.toLowerCase() === newCust.customerName.toLowerCase())
                        );
                        if (!belongs) {
                          setSelectedContractId('');
                          if (selectedMaterialId.startsWith('cnt_mat_')) {
                            setSelectedMaterialId('');
                          }
                        }
                      }
                    }}
                    placeholder="SEARCH COMPANY (CUSTOMER / SUPPLIER)..."
                  />
                </div>
              </div>

              {/* Commercial Contract / Quota Tracking */}
              {isMasterEnabled('contract') && (() => {
                const selectedCustObj = customers.find(c => c.id === selectedCustomerId);
                // When company is selected, show ONLY contracts against that company!
                // When no company is selected yet, show all contracts so user can pick contract directly.
                const companyContracts = selectedCustomerId
                  ? contracts.filter(cnt => 
                      cnt.companyId === selectedCustomerId || 
                      (selectedCustObj && cnt.companyName.toLowerCase() === selectedCustObj.customerName.toLowerCase())
                    )
                  : contracts;

                const contractOptions = selectedCustomerId
                  ? [
                      { 
                        value: '', 
                        label: companyContracts.length > 0 
                          ? '-- None (Ad-hoc Dispatch / Receipt) --' 
                          : '-- No Contracts Registered for this Company --' 
                      },
                      ...companyContracts.map(cnt => ({
                        value: cnt.id,
                        label: `${cnt.contractCode} • ${cnt.contractTitle}`,
                        sublabel: `[${cnt.contractType}] • ${(cnt.materials || []).map(m => `${m.materialName} (${m.remainQty !== undefined ? m.remainQty : m.orderQty} ${m.unit})`).join(', ')}`
                      }))
                    ]
                  : [
                      { value: '', label: '-- None (Select Contract to Auto-Select Company) --' },
                      ...contracts.map(cnt => ({
                        value: cnt.id,
                        label: `${cnt.contractCode} • ${cnt.contractTitle}`,
                        sublabel: `${cnt.companyName} [${cnt.contractType}] • ${(cnt.materials || []).map(m => `${m.materialName} (${m.remainQty !== undefined ? m.remainQty : m.orderQty} ${m.unit})`).join(', ')}`
                      }))
                    ];

                return (
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                        <ScrollText className="w-3.5 h-3.5 text-[#F97316]" />
                        {getMasterLabel('contract')} {isMasterMandatory('contract') ? '*' : ''}
                      </label>
                      <div className="flex items-center gap-2">
                        {selectedCustomerId && (
                          <span className="text-[9px] font-bold font-mono text-blue-800 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                            {companyContracts.length > 0 
                              ? `${companyContracts.length} contract${companyContracts.length > 1 ? 's' : ''} available` 
                              : 'No active contracts'}
                          </span>
                        )}
                        {selectedContractId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedContractId('');
                              if (selectedMaterialId.startsWith('cnt_mat_')) {
                                setSelectedMaterialId('');
                              }
                            }}
                            className="text-[10px] font-bold text-rose-600 hover:underline"
                          >
                            Clear Contract
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1">
                      <SearchableSelect
                        options={contractOptions}
                        value={selectedContractId}
                        onChange={(val) => {
                          setSelectedContractId(val);

                          if (!val) {
                            if (selectedMaterialId.startsWith('cnt_mat_')) {
                              setSelectedMaterialId('');
                            }
                            return;
                          }

                          const picked = contracts.find(c => c.id === val);
                          if (picked) {
                            // 1. When contract is selected: Auto-select company against this contract
                            const matchedCust = customers.find(c => 
                              (picked.companyId && c.id === picked.companyId) ||
                              (picked.companyName && c.customerName.toLowerCase() === picked.companyName.toLowerCase())
                            );
                            if (matchedCust) {
                              setSelectedCustomerId(matchedCust.id);
                            } else if (picked.companyId) {
                              setSelectedCustomerId(picked.companyId);
                            }

                            // 2. Material list only against this contract: Auto-select single material or reset to contract material
                            if (picked.materials && picked.materials.length === 1) {
                              const singleMat = picked.materials[0];
                              const matchInMaster = materials.find(m => 
                                (singleMat.materialId && m.id === singleMat.materialId) ||
                                m.materialName.toLowerCase() === singleMat.materialName.toLowerCase()
                              );
                              setSelectedMaterialId(matchInMaster ? matchInMaster.id : (singleMat.materialId || `cnt_mat_${singleMat.materialName}`));
                            } else if (picked.materials && picked.materials.length > 1) {
                              // If currently selected material is not in this contract, select first contract material
                              const isCurrentInContract = picked.materials.some(cm => {
                                const curMatObj = materials.find(m => m.id === selectedMaterialId);
                                return (cm.materialId && cm.materialId === selectedMaterialId) ||
                                       (curMatObj && curMatObj.materialName.toLowerCase() === cm.materialName.toLowerCase()) ||
                                       (selectedMaterialId === `cnt_mat_${cm.materialName}`);
                              });

                              if (!isCurrentInContract) {
                                const firstMat = picked.materials[0];
                                const matchFirst = materials.find(m => 
                                  (firstMat.materialId && m.id === firstMat.materialId) ||
                                  m.materialName.toLowerCase() === firstMat.materialName.toLowerCase()
                                );
                                setSelectedMaterialId(matchFirst ? matchFirst.id : (firstMat.materialId || `cnt_mat_${firstMat.materialName}`));
                              }
                            }
                          }
                        }}
                        placeholder={
                          selectedCustomerId
                            ? companyContracts.length > 0 
                              ? `SELECT FROM ${companyContracts.length} CONTRACT(S)...` 
                              : 'NO CONTRACTS AVAILABLE FOR THIS COMPANY'
                            : 'SELECT CONTRACT (AUTO-FILLS COMPANY & MATERIALS)...'
                        }
                      />
                    </div>

                    {/* Contract Live Quota HUD Widget */}
                    {(() => {
                      const activeContract = contracts.find(c => c.id === selectedContractId);
                      if (!activeContract) return null;
                      return (
                        <div className="mt-2 p-3 bg-amber-50/70 border-2 border-slate-900 rounded-xl space-y-2.5 shadow-[2px_2px_0px_#000]">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="font-black text-slate-900 flex items-center gap-1.5">
                              <ScrollText className="w-3.5 h-3.5 text-[#F97316]" /> {activeContract.contractCode}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                activeContract.contractType === 'Sales' ? 'bg-blue-100 text-blue-900 border-blue-300' : 'bg-purple-100 text-purple-900 border-purple-300'
                              }`}>
                                {activeContract.contractType}
                              </span>
                              <span className="text-[9px] text-slate-500 font-bold">
                                Valid to {activeContract.endDate || 'N/A'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block font-mono">
                              Live Quota Balances (Click to Select Material):
                            </span>
                            <div className="grid grid-cols-1 gap-1.5">
                              {(activeContract.materials || []).map((m, idx) => {
                                const isCurrentMat = materials.some(mat => mat.id === selectedMaterialId && ((m.materialId && mat.id === m.materialId) || mat.materialName.toLowerCase() === m.materialName.toLowerCase())) ||
                                  selectedMaterialId === m.materialId ||
                                  selectedMaterialId === `cnt_mat_${m.materialName}`;
                                const pct = m.orderQty > 0 ? Math.min(100, Math.round(((m.consumedQty || 0) / m.orderQty) * 100)) : 0;
                                const remain = m.remainQty !== undefined ? m.remainQty : Math.max(0, m.orderQty - (m.consumedQty || 0));

                                return (
                                  <div 
                                    key={idx}
                                    onClick={() => {
                                      const match = materials.find(mat => (m.materialId && mat.id === m.materialId) || mat.materialName.toLowerCase() === m.materialName.toLowerCase());
                                      if (match) setSelectedMaterialId(match.id);
                                      else setSelectedMaterialId(m.materialId || `cnt_mat_${m.materialName}`);
                                    }}
                                    className={`p-2 rounded-lg border cursor-pointer transition-all ${
                                      isCurrentMat 
                                        ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/50' 
                                        : 'bg-white border-slate-300 hover:border-slate-500'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] font-bold">
                                      <span className="flex items-center gap-1 text-slate-900">
                                        <Package className="w-3 h-3 text-slate-600" />
                                        {m.materialName}
                                        {isCurrentMat && <span className="text-[8px] bg-emerald-600 text-white font-black px-1.5 py-0.2 rounded uppercase">Selected</span>}
                                      </span>
                                      <span className="font-mono text-slate-600 font-bold">
                                        {remain.toLocaleString()} {m.unit} left
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                                      <div 
                                        className={`h-full ${pct >= 100 ? 'bg-rose-500' : isCurrentMat ? 'bg-emerald-500' : 'bg-[#F97316]'}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <div className="flex justify-between text-[8px] font-mono text-slate-400 mt-0.5">
                                      <span>Order: {m.orderQty.toLocaleString()} {m.unit}</span>
                                      <span>Consumed: {(m.consumedQty || 0).toLocaleString()} {m.unit} ({pct}%)</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* Material Classification */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#F97316]" />
                    Material Cargo Type *
                  </label>
                  {(() => {
                    const activeContract = isMasterEnabled('contract') ? contracts.find(c => c.id === selectedContractId) : undefined;
                    if (activeContract) {
                      return (
                        <span className="text-[9px] font-black text-blue-900 bg-blue-100 px-2 py-0.5 rounded border border-blue-300 font-mono">
                          Contract Only ({activeContract.materials?.length || 0} cargo lines)
                        </span>
                      );
                    }
                    return null;
                  })()}
                </div>
                <div className="mt-1">
                  <SearchableSelect
                    options={(() => {
                      const activeContract = isMasterEnabled('contract') ? contracts.find(c => c.id === selectedContractId) : undefined;
                      // STRICT CONTRACT RESTRICTION:
                      // If a contract is selected, ONLY the materials linked against that contract are shown!
                      // Any materials not linked with the contract are excluded.
                      if (activeContract && activeContract.materials && activeContract.materials.length > 0) {
                        return activeContract.materials.map(cMat => {
                          const masterMat = materials.find(m => 
                            (cMat.materialId && m.id === cMat.materialId) ||
                            (m.materialName.toLowerCase() === cMat.materialName.toLowerCase())
                          );
                          const val = masterMat ? masterMat.id : (cMat.materialId || `cnt_mat_${cMat.materialName}`);
                          const rem = cMat.remainQty !== undefined ? cMat.remainQty : Math.max(0, cMat.orderQty - (cMat.consumedQty || 0));
                          return {
                            value: val,
                            label: `${cMat.materialName} (${cMat.unit || masterMat?.unit || 'MT'})`,
                            sublabel: `Contract Quota: ${rem.toLocaleString()} ${cMat.unit || 'MT'} remaining (Ordered: ${cMat.orderQty.toLocaleString()} ${cMat.unit || 'MT'})`
                          };
                        });
                      }

                      // When no contract is selected, all master materials are shown
                      return materials.map(m => ({ 
                        value: m.id, 
                        label: `${m.materialName} (${m.unit})`, 
                        sublabel: m.materialCode 
                      }));
                    })()}
                    value={selectedMaterialId}
                    onChange={setSelectedMaterialId}
                    placeholder={
                      isMasterEnabled('contract') && selectedContractId
                        ? 'SELECT CONTRACT MATERIAL CARGO...'
                        : 'SEARCH MATERIAL CARGO...'
                    }
                  />
                </div>
                {(() => {
                  const activeContract = isMasterEnabled('contract') ? contracts.find(c => c.id === selectedContractId) : undefined;
                  if (activeContract) {
                    return (
                      <p className="mt-1 text-[10px] text-blue-800 font-mono font-medium flex items-center gap-1">
                        <span>ℹ️</span> Materials strictly limited to <strong>Contract {activeContract.contractCode}</strong>.
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* Transporter */}
              {isMasterEnabled('transporter') && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                      {getMasterLabel('transporter')} {isMasterMandatory('transporter') ? '*' : ''}
                    </label>
                    <span className="text-[9px] font-mono text-slate-400">
                      {isMasterMandatory('transporter') ? 'Required' : 'Optional Master'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <SearchableSelect
                      options={transporters.map(t => ({ value: t.id, label: t.transporterName, sublabel: t.transporterCode }))}
                      value={selectedTransporterId}
                      onChange={setSelectedTransporterId}
                      placeholder={`SEARCH ${getMasterLabel('transporter').toUpperCase()}...`}
                    />
                  </div>
                </div>
              )}

              {/* Driver registry */}
              {isMasterEnabled('driver') && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                      {getMasterLabel('driver')} {isMasterMandatory('driver') ? '*' : ''}
                    </label>
                    <span className="text-[9px] font-mono text-slate-400">
                      {isMasterMandatory('driver') ? 'Required' : 'Optional Master'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <SearchableSelect
                      options={drivers.map(d => ({ value: d.id || d.driverName, label: d.driverName, sublabel: d.transporterName ? `${d.transporterName}${d.licenseNumber ? ` • ${d.licenseNumber}` : ''}` : (d.licenseNumber || '') }))}
                      value={selectedDriverId}
                      onChange={setSelectedDriverId}
                      placeholder={`SEARCH ${getMasterLabel('driver').toUpperCase()}...`}
                      isCreatable={true}
                    />
                  </div>
                </div>
              )}

              {/* Destination */}
              {isMasterEnabled('destination') && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">
                      {getMasterLabel('destination')} {isMasterMandatory('destination') ? '*' : ''}
                    </label>
                    <span className="text-[9px] font-mono text-slate-400">
                      {isMasterMandatory('destination') ? 'Required' : 'Optional Master'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <SearchableSelect
                      options={[
                        ...destinations.map(d => ({ value: d.destinationName, label: d.destinationName, sublabel: d.destinationCode + (d.location ? ` • ${d.location}` : '') })),
                        ...historicalDestinations
                          .filter(hd => !destinations.some(d => d.destinationName.toLowerCase() === hd.toLowerCase()))
                          .map(d => ({ value: d, label: d }))
                      ]}
                      value={destination}
                      onChange={setDestination}
                      placeholder={`SELECT OR TYPE ${getMasterLabel('destination').toUpperCase()}...`}
                      isCreatable={true}
                    />
                  </div>
                </div>
              )}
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

          {/* Motion Alert Banner when weight is in movement */}
          {!isStable && (
            <div className="bg-amber-50 border-2 border-amber-500 rounded-xl p-3.5 text-amber-950 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[2px_2px_0px_#000]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 animate-bounce" />
                <div>
                  <p className="font-black text-amber-950 uppercase tracking-wide">
                    SCALE READING IN MOTION [STATUS: M] — SAVE BLOCKED
                  </p>
                  <p className="text-[11px] text-amber-900 font-medium">
                    The weighbridge platform is undergoing weight movement. Transaction details cannot be saved until the weight stabilizes and status indicator shows <strong>[Status: S]</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScaleStability(true)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black uppercase font-mono shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none shrink-0"
              >
                Stabilize Scale [S]
              </button>
            </div>
          )}

          {/* Save Action bar */}
          <div className="pt-4 border-t-2 border-slate-950 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${isStable ? 'bg-emerald-500 ring-2 ring-emerald-300' : 'bg-amber-500 animate-ping'}`}></span>
              <span className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-600">
                {isStable ? 'SCALE STATUS: [S] STABLE READING LOCKED' : 'SCALE STATUS: [M] WEIGHT IN MOTION'}
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end flex-wrap">
              <button 
                onClick={handleClearForm}
                className="px-4 py-2.5 bg-white text-slate-900 border-2 border-slate-950 font-bold rounded-lg hover:bg-slate-50 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none text-xs font-mono uppercase"
              >
                Clear Form
              </button>

              {activePendingTx && (
                <button
                  type="button"
                  onClick={handleUpdatePendingDocket}
                  disabled={loading}
                  className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none text-xs font-mono uppercase flex items-center gap-1.5 transition-all"
                  title="Update docket metadata without completing 2nd weighment (Scale Weights Locked)"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Update Docket Info
                </button>
              )}

              <button
                onClick={handleSaveTransaction}
                disabled={loading}
                title={!isStable ? "Weight is in motion [Status: M]. Must wait for stable reading [Status: S]." : "Save transaction [F2]"}
                className={`px-6 py-2.5 text-xs font-black uppercase tracking-wider font-mono rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-2 transition-all ${
                  !isStable 
                    ? 'bg-amber-400 hover:bg-amber-500 text-amber-950 border-amber-950 cursor-pointer' 
                    : 'bento-btn-primary'
                }`}
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                  </>
                ) : !isStable ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-950 animate-pulse" />
                    Weight In Motion [M] — Wait for [S]
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> 
                    <span>{activePendingTx ? 'Complete 2nd Weighment' : processType === 'Standard' ? 'Log 1st Weighment' : 'Complete Single Weighment'}</span>
                    <kbd className="ml-1 px-1.5 py-0.5 bg-black/40 text-white rounded text-[10px] font-mono border border-white/30">
                      F2
                    </kbd>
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
            entryImagePath={liveEntrySnapshot || (activePendingTx ? activePendingTx.entryImagePath : undefined)}
            exitImagePath={liveExitSnapshot || (activePendingTx ? activePendingTx.exitImagePath : undefined)}
            isWeighingActive={vehicleNumber !== '' || liveWeight > 0}
            currentWeight={liveWeight}
            vehicleNo={vehicleNumber}
            onSnapshotUpdated={(type, path) => {
              if (type === 'entry') setLiveEntrySnapshot(path);
              else setLiveExitSnapshot(path);
            }}
          />
        </div>

      </div>

      {/* Weighbridge simulator + Pending siding (Right Column) */}
      <div className="space-y-6">

        {/* PENDING VEHICLES SIDELINE LIST */}
        <div className="bento-card p-5 bg-white space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-950 pb-2">
            <h3 className="font-black text-slate-950 text-xs uppercase tracking-widest flex items-center gap-1.5 font-mono">
              <Layers className="w-4 h-4 text-[#F97316]" /> Pending scale returns
              <kbd className="px-1.5 py-0.2 bg-amber-100 text-amber-950 rounded text-[9px] font-mono border border-amber-400 font-bold">
                F8
              </kbd>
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
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-black text-slate-900">{tx.vehicleNumber}</span>
                      {tx.contractCode && (
                        <span className="text-[9px] font-mono font-black bg-blue-100 text-blue-900 border border-blue-300 px-1 py-0.2 rounded">
                          {tx.contractCode}
                        </span>
                      )}
                    </div>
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

      {/* Manual Weight Override Security Modal */}
      {showOverrideModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-950 rounded-xl max-w-md w-full shadow-[8px_8px_0px_#0F172A] p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b-2 border-slate-950 pb-3">
              <div className="flex items-center gap-2 text-rose-600">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider font-mono">
                  Manual Weight Override
                </h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowOverrideModal(false)}
                className="text-slate-400 hover:text-slate-900 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-amber-50 border-2 border-amber-300 p-3 rounded-lg text-[11px] text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                Security Audit Warning
              </p>
              <p className="text-slate-700">
                Manual weight overrides bypass digital scale telemetry. This action will be permanently logged in the 
                <strong> System Security Audit Trail</strong> with your operator ID, timestamp, and mandatory justification.
              </p>
            </div>

            <form onSubmit={handleApplyManualOverride} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 font-mono mb-1">
                  Overridden Weight Value (kg) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={manualOverrideWeightInput}
                    onChange={e => setManualOverrideWeightInput(e.target.value)}
                    placeholder="e.g. 28540"
                    required
                    className="w-full border-2 border-slate-950 rounded-lg px-3 py-2 text-lg font-mono font-black text-slate-900 focus:bg-amber-50/50"
                  />
                  <span className="absolute right-3 top-2.5 text-sm font-mono font-bold text-slate-400">kg</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700 font-mono mb-1">
                  Mandatory Override Justification *
                </label>
                <textarea
                  value={manualOverrideReasonInput}
                  onChange={e => setManualOverrideReasonInput(e.target.value)}
                  placeholder="e.g., Load cell 2 telemetry cable fault; verified via certified auxiliary axle scale."
                  rows={3}
                  required
                  className="w-full border-2 border-slate-950 rounded-lg p-2.5 text-xs text-slate-900 focus:bg-amber-50/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowOverrideModal(false)}
                  className="px-4 py-2 border-2 border-slate-950 rounded-lg text-xs font-mono font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white border-2 border-slate-950 rounded-lg text-xs font-mono font-black shadow-[3px_3px_0px_#0F172A] flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Apply & Log Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OPERATOR KEYBOARD HOTKEYS & SPEED WEIGHING CHEATSHEET MODAL */}
      {showHotkeysModal && (
        <div id="hotkeys-cheatsheet-modal" className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[10px_10px_0px_#0F172A] w-full max-w-2xl overflow-hidden flex flex-col my-auto max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-slate-950 text-white px-6 py-4 border-b-4 border-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#F97316] text-white rounded-lg border-2 border-white shadow-[2px_2px_0px_#fff]">
                  <Keyboard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wider font-mono">
                    Operator Keyboard Hotkeys & Speed Guide
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Industrial scale command shortcuts for rapid, hands-on-keyboard weighment throughput
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowHotkeysModal(false)}
                className="text-slate-400 hover:text-white text-lg font-mono font-bold p-1 transition-colors"
                title="Close [Esc]"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              
              {/* Feature Banner: Speed Mode */}
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#F97316] text-white flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4 fill-white" />
                  </div>
                  <div>
                    <h4 className="font-black font-mono uppercase text-slate-900 text-xs">
                      Speed Weighing Mode: {speedMode ? 'ACTIVE' : 'OFF'}
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      Enables one-touch repeat shuttle trips, express return queue chips, and rapid keyboard flow.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !speedMode;
                      setSpeedMode(next);
                      try { localStorage.setItem('weighbridge_speed_mode', String(next)); } catch {}
                      playTerminalBeep('click');
                    }}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-black uppercase border-2 shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
                      speedMode ? 'bg-orange-600 text-white border-slate-950' : 'bg-white text-slate-800 border-slate-950'
                    }`}
                  >
                    {speedMode ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              {/* Section 1: Scale Control & Weighing Actions */}
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-500 font-mono tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Scale Operations & Weighment Certification
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Capture & Save Docket</span>
                      <span className="text-[10px] text-slate-500">Certifies stable weight & logs ticket</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                        F2
                      </kbd>
                      <span className="text-slate-400 text-[10px]">or</span>
                      <kbd className="px-1.5 py-1 bg-slate-200 text-slate-800 rounded font-mono font-bold text-[10px]">
                        Ctrl+↵
                      </kbd>
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Quick Lock / Stabilize</span>
                      <span className="text-[10px] text-slate-500">Locks stable weight or confirms</span>
                    </div>
                    <kbd className="px-2.5 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      Space
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Reprint / Print Docket</span>
                      <span className="text-[10px] text-slate-500">Prints active or last saved ticket</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F4
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Refresh Scale Telemetry</span>
                      <span className="text-[10px] text-slate-500">Syncs hardware indicator & queue</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F5
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Manual Weight Override</span>
                      <span className="text-[10px] text-slate-500">Audited emergency calibration</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F9
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Clear Scale Form</span>
                      <span className="text-[10px] text-slate-500">Resets terminal for next vehicle</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      Esc
                    </kbd>
                  </div>
                </div>
              </div>

              {/* Section 2: Rapid Data Entry & Repeat Shuttle */}
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-500 font-mono tracking-wider flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#F97316]" />
                  Rapid Data Entry & Repeat Shuttle Trips
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-300 flex items-center justify-between">
                    <div>
                      <span className="font-black text-slate-900 block text-xs">Repeat Last Trip (Shuttle)</span>
                      <span className="text-[10px] text-slate-600">Re-populates truck, client, material & route</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <kbd className="px-2 py-1 bg-[#F97316] text-white rounded font-mono font-bold text-xs border border-orange-700 shadow-sm">
                        F10
                      </kbd>
                      <span className="text-slate-400 text-[10px]">or</span>
                      <kbd className="px-1.5 py-1 bg-slate-200 text-slate-800 rounded font-mono font-bold text-[10px]">
                        Alt+R
                      </kbd>
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Cycle Weighing Process</span>
                      <span className="text-[10px] text-slate-500">Switches Inbound &rarr; Outbound &rarr; Single</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F6
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Focus Vehicle Registration</span>
                      <span className="text-[10px] text-slate-500">Puts cursor in vehicle search box</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F7
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Load Next Pending Return</span>
                      <span className="text-[10px] text-slate-500">Loads next truck awaiting 2nd tare</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F8
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between sm:col-span-2">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Pick Specific Pending Return Truck (1 to 5)</span>
                      <span className="text-[10px] text-slate-500">Directly loads 1st, 2nd, 3rd, 4th, or 5th truck from the pending queue</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono">
                      <kbd className="px-1.5 py-0.5 bg-slate-900 text-amber-300 rounded text-xs">Alt+1</kbd>
                      <kbd className="px-1.5 py-0.5 bg-slate-900 text-amber-300 rounded text-xs">Alt+2</kbd>
                      <kbd className="px-1.5 py-0.5 bg-slate-900 text-amber-300 rounded text-xs">Alt+3</kbd>
                      <span className="text-slate-400 text-[10px]">...</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Outdoor Driver Scoreboard & Booth Display Theme */}
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-500 font-mono tracking-wider flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#F97316]" />
                  Driver Remote Display & High-Contrast Booth Themes
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-orange-50/70 rounded-xl border border-orange-300 flex items-center justify-between">
                    <div>
                      <span className="font-black text-slate-900 block text-xs">Driver Remote Scoreboard</span>
                      <span className="text-[10px] text-slate-600">Opens full-screen outdoor LED driver mirror</span>
                    </div>
                    <kbd className="px-2 py-1 bg-[#F97316] text-white rounded font-mono font-bold text-xs border border-orange-700 shadow-sm">
                      F11
                    </kbd>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block text-xs">Day / Night Booth Mode</span>
                      <span className="text-[10px] text-slate-500">Toggles high-contrast night/day UI</span>
                    </div>
                    <kbd className="px-2 py-1 bg-slate-900 text-white rounded font-mono font-bold text-xs border border-slate-700 shadow-sm">
                      F3
                    </kbd>
                  </div>
                </div>
              </div>

              {/* Section 4: Audio Indicator Setting */}
              <div className="p-3 bg-slate-100 rounded-xl flex items-center justify-between border border-slate-200">
                <div className="flex items-center gap-2.5">
                  {audioFeedback ? (
                    <Volume2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <div>
                    <span className="font-bold text-slate-900 text-xs block">Acoustic Terminal Beeper</span>
                    <span className="text-[10px] text-slate-500">Plays industrial audio tone on certification and warnings</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playTerminalBeep('success')}
                    className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-[10px] font-mono font-bold"
                  >
                    Test Tone
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !audioFeedback;
                      setAudioFeedback(next);
                      try { localStorage.setItem('weighbridge_audio_beep', String(next)); } catch {}
                      if (next) playTerminalBeep('success');
                    }}
                    className={`px-3 py-1 rounded text-xs font-mono font-black ${
                      audioFeedback ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                    }`}
                  >
                    {audioFeedback ? 'ON' : 'MUTED'}
                  </button>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="bg-slate-100 px-6 py-3 border-t-2 border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-mono">
                Press <kbd className="px-1 py-0.2 bg-white rounded border border-slate-300 text-slate-800 font-bold">Esc</kbd> anytime to dismiss
              </span>
              <button
                type="button"
                onClick={() => setShowHotkeysModal(false)}
                className="px-5 py-1.5 bg-slate-950 text-white rounded-lg font-mono text-xs font-black uppercase hover:bg-slate-800 shadow-[2px_2px_0px_#000]"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRIVER REMOTE SCOREBOARD MODAL (LIVE ACTIVE SCALE TELEMETRY) */}
      {showScoreboardModal && (
        <DriverScoreboardModal
          isOpen={showScoreboardModal}
          onClose={() => setShowScoreboardModal(false)}
          liveWeight={liveWeight}
          isStable={isStable}
          vehicleNumber={vehicleNumber}
          customerName={customers.find(c => c.id === selectedCustomerId)?.customerName}
          materialName={materials.find(m => m.id === selectedMaterialId)?.materialName}
          firstWeight={activePendingTx ? activePendingTx.firstWeight : undefined}
          secondWeight={activePendingTx ? liveWeight : undefined}
          netWeight={activePendingTx ? Math.abs(liveWeight - activePendingTx.firstWeight) : undefined}
          transactionNo={activePendingTx ? activePendingTx.transactionNo : undefined}
          systemSettings={systemSettings}
        />
      )}

    </div>
  );
}
