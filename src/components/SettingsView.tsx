import React, { useState, useEffect } from 'react';
import { 
  Settings, Radio, Building2, ShieldCheck, Check, AlertTriangle, RefreshCw, Sliders, Camera, Video, Printer, GitBranch, Layers, Mail, MessageSquare, Globe
} from 'lucide-react';
import { api } from '../utils/api';
import { 
  WeighingControllerSettings, SystemSettings, UserDefinedFieldConfig, PrintFormatSettings,
  WeighingProcessConfig, DEFAULT_WEIGHING_PROCESSES, WeighingType,
  MasterFieldControl, DEFAULT_MASTER_FIELDS_CONFIG
} from '../types';
import CCTVSettingsCard from './CCTVSettingsCard';
import PrintDesignerCard from './PrintDesignerCard';
import EmailSettingsCard from './EmailSettingsCard';
import WhatsAppSettingsCard from './WhatsAppSettingsCard';
import ApiIntegrationCard from './ApiIntegrationCard';
import { DEFAULT_PRINT_SETTINGS } from './TicketTemplate';

interface SettingsViewProps {
  onSettingsSaved: () => void;
  userPrivileges: string[];
}

export default function SettingsView({ onSettingsSaved, userPrivileges }: SettingsViewProps) {
  // Controller Settings State
  const [ipAddress, setIpAddress] = useState('192.168.200.251');
  const [portNumber, setPortNumber] = useState(3002);
  const [connectionType, setConnectionType] = useState<'TCP/IP' | 'Serial' | 'USB'>('TCP/IP');
  const [timeout, setTimeoutVal] = useState(3000);
  const [connStatus, setConnStatus] = useState<'Connected' | 'Disconnected' | 'Connecting'>('Disconnected');
  const [comPort, setComPort] = useState('COM1');
  const [baudRate, setBaudRate] = useState(9600);
  const [dataBits, setDataBits] = useState(8);
  const [parity, setParity] = useState<'None' | 'Even' | 'Odd'>('None');
  const [stopBits, setStopBits] = useState(1);

  // Stream Parser Configuration State
  const [parsingMode, setParsingMode] = useState<'Auto' | 'Positional'>('Auto');
  const [packetLength, setPacketLength] = useState(18);
  const [weightStart, setWeightStart] = useState(1);
  const [weightLength, setWeightLength] = useState(6);
  const [statusPosition, setStatusPosition] = useState(15);
  const [stableChar, setStableChar] = useState('S');
  const [unstableChar, setUnstableChar] = useState('M');

  // Interactive Custom Parse Tool state
  const [customTestString, setCustomTestString] = useState('<STX>12420 kg, S<ETX><CR><LF>');
  const [parsedResultWeight, setParsedResultWeight] = useState<number | null>(null);
  const [parsedResultStable, setParsedResultStable] = useState<boolean | null>(null);
  const [parsedResultMsg, setParsedResultMsg] = useState('');

  // Company Settings State
  const [companyName, setCompanyName] = useState('DG Minerals & Cement Corp');
  const [weighbridgeName, setWeighbridgeName] = useState('Weighbridge Gate No. 1');
  const [logoUrl, setLogoUrl] = useState<string>('/logo1.svg');

  // Customizable Ticket settings state
  const [ticketTitle, setTicketTitle] = useState('Weighment Certificate');
  const [ticketFooter, setTicketFooter] = useState('');
  const [showRfid, setShowRfid] = useState(true);
  const [showDriver, setShowDriver] = useState(true);
  const [showTransporter, setShowTransporter] = useState(true);
  const [showDestination, setShowDestination] = useState(true);
  const [showSource, setShowSource] = useState(true);
  const [showContract, setShowContract] = useState(true);
  const [masterFieldsConfig, setMasterFieldsConfig] = useState<MasterFieldControl[]>(DEFAULT_MASTER_FIELDS_CONFIG);
  const [showCctv, setShowCctv] = useState(true);
  const [accentColor, setAccentColor] = useState<'orange' | 'emerald' | 'slate' | 'blue'>('orange');

  // User Defined Fields (UDFs) State
  const [udfConfigs, setUdfConfigs] = useState<UserDefinedFieldConfig[]>([
    { id: 'udf1', enabled: false, label: 'Delivery Note No', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
    { id: 'udf2', enabled: false, label: 'Sales Requisition No', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
    { id: 'udf3', enabled: false, label: 'Vehicle Type', type: 'dropdown', dataType: 'text', mandatory: false, options: ['Truck 6 Axles', 'Truck 8 Axles', 'Truck 10 Axles'] },
    { id: 'udf4', enabled: false, label: 'Contract No', type: 'dropdown', dataType: 'text', mandatory: false, options: [] },
    { id: 'udf5', enabled: false, label: 'Custom Field 5', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
    { id: 'udf6', enabled: false, label: 'Custom Field 6', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
    { id: 'udf7', enabled: false, label: 'Custom Field 7', type: 'textbox', dataType: 'text', mandatory: false, options: [] },
  ]);

  // Mock weights simulator
  const [simWeight, setSimWeight] = useState(0);

  // Test Connection result details
  const [testWeight, setTestWeight] = useState<number | null>(null);
  const [testRawData, setTestRawData] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Printout Designer State
  const [printFormat, setPrintFormat] = useState<PrintFormatSettings>(DEFAULT_PRINT_SETTINGS);

  // Weighing Process Configuration State
  const [weighingProcesses, setWeighingProcesses] = useState<WeighingProcessConfig[]>(DEFAULT_WEIGHING_PROCESSES);

  // Tab selector state
  const [activeTab, setActiveTab] = useState<'all' | 'api_integration' | 'email' | 'whatsapp' | 'process' | 'master_fields' | 'print_designer' | 'cctv' | 'controller' | 'branding' | 'udf'>('all');

  // Fetch current configs
  const loadSettings = async () => {
    try {
      const [ctrl, sys, scale] = await Promise.all([
        api.getControllerSettings(),
        api.getSystemSettings(),
        api.getLiveWeight()
      ]);
      setIpAddress(ctrl.ipAddress);
      setPortNumber(ctrl.portNumber);
      setConnectionType(ctrl.connectionType);
      setTimeoutVal(ctrl.timeout);
      if (ctrl.comPort) setComPort(ctrl.comPort);
      if (ctrl.baudRate) setBaudRate(ctrl.baudRate);
      if (ctrl.dataBits) setDataBits(ctrl.dataBits);
      if (ctrl.parity) setParity(ctrl.parity);
      if (ctrl.stopBits) setStopBits(ctrl.stopBits);
      if (ctrl.parsingMode) setParsingMode(ctrl.parsingMode);
      if (ctrl.packetLength !== undefined) setPacketLength(ctrl.packetLength);
      if (ctrl.weightStart !== undefined) setWeightStart(ctrl.weightStart);
      if (ctrl.weightLength !== undefined) setWeightLength(ctrl.weightLength);
      if (ctrl.statusPosition !== undefined) setStatusPosition(ctrl.statusPosition);
      if (ctrl.stableChar) setStableChar(ctrl.stableChar);
      if (ctrl.unstableChar) setUnstableChar(ctrl.unstableChar);
      
      if ((scale as any).isSocketActive) {
        setConnStatus('Connected');
        setTestWeight(scale.weight);
        if (scale.rawData) setTestRawData(scale.rawData);
      } else {
        setConnStatus(ctrl.status);
      }

      setCompanyName(sys.companyName);
      setWeighbridgeName(sys.weighbridgeName);
      if (sys.logoUrl) setLogoUrl(sys.logoUrl);
      setTicketTitle(sys.ticketTitle || 'Weighment Certificate');
      setTicketFooter(sys.ticketFooter || '');
      setShowRfid(sys.showRfid !== false);
      setShowDriver(sys.showDriver !== false);
      setShowTransporter(sys.showTransporter !== false);
      setShowDestination(sys.showDestination !== false);
      setShowSource(sys.showSource !== false);
      setShowContract(sys.showContract !== false);
      setShowCctv(sys.showCctv !== false);
      setAccentColor(sys.accentColor || 'orange');

      if (sys.masterFieldsConfig && Array.isArray(sys.masterFieldsConfig) && sys.masterFieldsConfig.length > 0) {
        const mergedMasters = DEFAULT_MASTER_FIELDS_CONFIG.map(def => {
          const existing = sys.masterFieldsConfig?.find(m => m.id === def.id);
          return existing ? { ...def, ...existing } : def;
        });
        setMasterFieldsConfig(mergedMasters);
      } else {
        setMasterFieldsConfig(DEFAULT_MASTER_FIELDS_CONFIG.map(def => {
          let enabled = true;
          if (def.id === 'transporter') enabled = sys.showTransporter !== false;
          if (def.id === 'driver') enabled = sys.showDriver !== false;
          if (def.id === 'destination') enabled = sys.showDestination !== false;
          if (def.id === 'source') enabled = sys.showSource !== false;
          if (def.id === 'contract') enabled = sys.showContract !== false;
          return { ...def, enabled };
        }));
      }

      if (sys.udfConfigs && Array.isArray(sys.udfConfigs) && sys.udfConfigs.length > 0) {
        setUdfConfigs(sys.udfConfigs);
      }

      if (sys.printFormat) {
        setPrintFormat({
          ...DEFAULT_PRINT_SETTINGS,
          ...sys.printFormat
        });
      }

      if (sys.weighingProcesses && Array.isArray(sys.weighingProcesses) && sys.weighingProcesses.length > 0) {
        const merged = DEFAULT_WEIGHING_PROCESSES.map(def => {
          const existing = sys.weighingProcesses?.find(p => p.id === def.id);
          return existing ? existing : def;
        });
        setWeighingProcesses(merged);
      } else {
        setWeighingProcesses(DEFAULT_WEIGHING_PROCESSES);
      }

      setSimWeight(scale.weight);
    } catch (err: any) {
      setErrorMsg('Failed to fetch controller config parameters.');
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  // Poll weighing controller weight periodically to show live updates
  useEffect(() => {
    let timer: NodeJS.Timeout;

    const fetchLiveWeight = async () => {
      try {
        const scale = await api.getLiveWeight();
        setTestWeight(scale.weight);
        setSimWeight(scale.weight);
        if (scale.rawData) {
          setTestRawData(scale.rawData);
        } else {
          setTestRawData(`  ${scale.weight}`);
        }
        
        // Dynamically update connection status indicator based on active physical TCP stream
        if ((scale as any).isSocketActive) {
          setConnStatus('Connected');
        } else if (!testingConnection) {
          setConnStatus('Disconnected');
        }
      } catch (err) {
        // ignore
      }
    };

    fetchLiveWeight();
    timer = setInterval(fetchLiveWeight, 1000);

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [testingConnection]);

  const hasWritePrivilege = () => {
    return userPrivileges.includes('change_settings');
  };

  // Save Weighing Controller Settings
  const handleSaveControllerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege()) {
      alert('Access Denied: Your user group does not contain settings modification permissions.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.saveControllerSettings({
        ipAddress,
        portNumber: Number(portNumber),
        connectionType,
        timeout: Number(timeout),
        status: connStatus,
        comPort,
        baudRate: Number(baudRate),
        dataBits: Number(dataBits),
        parity,
        stopBits: Number(stopBits),
        parsingMode,
        packetLength: Number(packetLength),
        weightStart: Number(weightStart),
        weightLength: Number(weightLength),
        statusPosition: Number(statusPosition),
        stableChar,
        unstableChar
      });
      setSuccessMsg('Weighing controller configuration parameters saved successfully.');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update settings.');
    } finally {
      setLoading(false);
    }
  };

  // Test hardware connection ping
  const handleTestConnection = async () => {
    setTestingConnection(true);
    setSuccessMsg('');
    setErrorMsg('');
    setTestWeight(null);
    setTestRawData(null);
    try {
      const result = await api.testControllerConnection({ 
        connectionType,
        ipAddress, 
        portNumber,
        comPort,
        baudRate: Number(baudRate),
        dataBits: Number(dataBits),
        parity,
        stopBits: Number(stopBits)
      });
      if (result.success) {
        setConnStatus('Connected');
        setSuccessMsg(result.message);
        if (result.weight !== undefined) {
          setTestWeight(result.weight);
          setSimWeight(result.weight);
        }
        if (result.rawData) {
          setTestRawData(result.rawData);
        }
        onSettingsSaved();
      } else {
        setConnStatus('Disconnected');
        setErrorMsg(result.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Connection test failed.');
    } finally {
      setTestingConnection(false);
    }
  };

  // Live test dynamic weighing parser formats
  const handleTestStringParse = async () => {
    try {
      setParsedResultMsg('Parsing...');
      setParsedResultWeight(null);
      setParsedResultStable(null);
      
      const res = await api.testControllerConnection({
        testString: customTestString,
        parsingMode,
        packetLength: Number(packetLength),
        weightStart: Number(weightStart),
        weightLength: Number(weightLength),
        statusPosition: Number(statusPosition),
        stableChar,
        unstableChar
      });
      
      if (res.success) {
        setParsedResultWeight(res.weight);
        setParsedResultStable(res.isStable);
        setParsedResultMsg(res.message);
      } else {
        setParsedResultMsg('Failed: ' + res.message);
      }
    } catch (err: any) {
      setParsedResultMsg('Parsing Error: ' + (err.message || err));
    }
  };

  // Save Corporate Branding details
  const handleSaveBrandingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege()) {
      alert('Access Denied: Settings modification rules apply.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const current = await api.getSystemSettings();
      const currentLogo = printFormat.logoUrl || logoUrl || '/logo1.svg';
      
      const updatedMasterConfig = (current.masterFieldsConfig || DEFAULT_MASTER_FIELDS_CONFIG).map(m => {
        let enabled = m.enabled;
        if (m.id === 'transporter') enabled = showTransporter;
        if (m.id === 'driver') enabled = showDriver;
        if (m.id === 'destination') enabled = showDestination;
        if (m.id === 'source') enabled = showSource;
        if (m.id === 'contract') enabled = showContract;
        return { ...m, enabled };
      });

      await api.saveSystemSettings({ 
        ...current,
        companyName, 
        weighbridgeName,
        logoUrl: currentLogo,
        ticketTitle,
        ticketFooter,
        showRfid,
        showDriver,
        showTransporter,
        showDestination,
        showSource,
        showContract,
        masterFieldsConfig: updatedMasterConfig,
        showCctv,
        accentColor,
        printFormat: {
          ...printFormat,
          logoUrl: currentLogo
        }
      });
      setMasterFieldsConfig(updatedMasterConfig);
      setSuccessMsg('Branding and customizable ticket configurations saved.');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save branding.');
    } finally {
      setLoading(false);
    }
  };

  // Save Dedicated Docket & Printout Format Configuration
  const handleSavePrintFormat = async () => {
    if (!hasWritePrivilege()) {
      alert('Access Denied: Settings modification rules apply.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const current = await api.getSystemSettings();
      const currentLogo = printFormat.logoUrl || logoUrl || '/logo1.svg';
      await api.saveSystemSettings({
        ...current,
        companyName,
        weighbridgeName,
        logoUrl: currentLogo,
        ticketTitle,
        ticketFooter,
        showRfid,
        showDriver,
        showTransporter,
        showCctv,
        accentColor,
        udfConfigs,
        printFormat: {
          ...printFormat,
          logoUrl: currentLogo
        }
      });
      setSuccessMsg('Docket Printout Format & 1-Page Layout configuration saved successfully!');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save print format.');
      setTimeout(() => setErrorMsg(''), 5000);
    } finally {
      setLoading(false);
    }
  };

  // Save Custom User Defined Fields (UDF) Configs
  const handleSaveUdfSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege()) {
      alert('Access Denied: Settings modification rules apply.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const current = await api.getSystemSettings();
      await api.saveSystemSettings({
        ...current,
        udfConfigs
      });
      setSuccessMsg('User defined field configurations saved successfully.');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save custom field configurations.');
    } finally {
      setLoading(false);
    }
  };

  // Save Master Fields Configuration (Transporter, Driver, Destination, Source, Contract)
  const handleSaveMasterFields = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!hasWritePrivilege()) {
      alert('Access Denied: Settings modification rules apply.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const current = await api.getSystemSettings();
      const showTransporterVal = masterFieldsConfig.find(m => m.id === 'transporter')?.enabled ?? showTransporter;
      const showDriverVal = masterFieldsConfig.find(m => m.id === 'driver')?.enabled ?? showDriver;
      const showDestinationVal = masterFieldsConfig.find(m => m.id === 'destination')?.enabled ?? showDestination;
      const showSourceVal = masterFieldsConfig.find(m => m.id === 'source')?.enabled ?? showSource;
      const showContractVal = masterFieldsConfig.find(m => m.id === 'contract')?.enabled ?? showContract;

      setShowTransporter(showTransporterVal);
      setShowDriver(showDriverVal);
      setShowDestination(showDestinationVal);
      setShowSource(showSourceVal);
      setShowContract(showContractVal);

      await api.saveSystemSettings({
        ...current,
        masterFieldsConfig,
        showTransporter: showTransporterVal,
        showDriver: showDriverVal,
        showDestination: showDestinationVal,
        showSource: showSourceVal,
        showContract: showContractVal
      });
      setSuccessMsg('Master fields configuration saved successfully! Weighing terminal entry fields updated.');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save master fields configurations.');
    } finally {
      setLoading(false);
    }
  };

  // Save Weighing Process Configurations (Enable/Disable and Weighing Type: Single/Standard)
  const handleSaveWeighingProcesses = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege()) {
      alert('Access Denied: Settings modification rules apply.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const current = await api.getSystemSettings();
      await api.saveSystemSettings({
        ...current,
        weighingProcesses
      });
      setSuccessMsg('Weighing Process Configurations saved successfully!');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save weighing process configurations.');
      setTimeout(() => setErrorMsg(''), 5000);
    } finally {
      setLoading(false);
    }
  };

  // Simulation weights adjustment
  const handleSimWeightChange = async (weight: number) => {
    setSimWeight(weight);
    await api.setMockWeight(weight);
  };

  return (
    <div className="space-y-6 text-left font-sans animate-in fade-in duration-200">
      
      {/* FIXED FLOATING TOAST NOTIFICATION SYSTEM */}
      {(successMsg || errorMsg) && (
        <div className="fixed top-6 right-6 z-[9999] max-w-sm w-full space-y-2 animate-in fade-in slide-in-from-top-4 duration-300">
          {successMsg && (
            <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-950 rounded-xl p-4 text-xs font-bold flex items-center justify-between shadow-[0_10px_25px_-5px_rgba(16,185,129,0.3),4px_4px_0px_rgba(16,185,129,0.15)] font-mono">
              <div className="flex items-center gap-2.5">
                <span className="p-1 bg-emerald-500 rounded text-white border border-emerald-600 shrink-0">
                  <Check className="w-4 h-4 font-black" />
                </span>
                <span className="font-sans font-black text-slate-900 uppercase tracking-wide leading-tight">{successMsg}</span>
              </div>
              <button 
                onClick={() => setSuccessMsg('')}
                className="text-emerald-800 hover:text-emerald-950 font-black text-[10px] uppercase font-mono px-2.5 py-1 border border-emerald-300 hover:border-emerald-600 rounded bg-white hover:bg-emerald-100 transition-colors shrink-0 ml-4 shadow-sm"
              >
                Dismiss
              </button>
            </div>
          )}
          {errorMsg && (
            <div className="bg-rose-50 border-2 border-rose-500 text-rose-950 rounded-xl p-4 text-xs font-bold flex items-center justify-between shadow-[0_10px_25px_-5px_rgba(239,68,68,0.3),4px_4px_0px_rgba(239,68,68,0.15)] font-mono">
              <div className="flex items-center gap-2.5">
                <span className="p-1 bg-rose-500 rounded text-white border border-rose-600 shrink-0">
                  <AlertTriangle className="w-4 h-4 animate-bounce" />
                </span>
                <span className="font-sans font-black text-slate-900 uppercase tracking-wide leading-tight">{errorMsg}</span>
              </div>
              <button 
                onClick={() => setErrorMsg('')}
                className="text-rose-800 hover:text-rose-950 font-black text-[10px] uppercase font-mono px-2.5 py-1 border border-rose-300 hover:border-rose-600 rounded bg-white hover:bg-rose-100 transition-colors shrink-0 ml-4 shadow-sm"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* SETTINGS MODULE NAVIGATION TABS */}
      <div className="flex flex-wrap items-center gap-2 p-2 bg-slate-100 border-2 border-slate-950 rounded-xl shadow-[2px_2px_0px_#000]">
        {[
          { id: 'all', label: 'All Settings', icon: Settings },
          { id: 'api_integration', label: 'API Integration (ERP Push)', icon: Globe, highlight: true },
          { id: 'email', label: 'Email Notifications', icon: Mail, highlight: true },
          { id: 'whatsapp', label: 'WhatsApp Notifications', icon: MessageSquare, highlight: true },
          { id: 'process', label: 'Weighing Processes', icon: GitBranch, highlight: false },
          { id: 'print_designer', label: 'Docket & Printout Designer', icon: Printer, highlight: false },
          { id: 'cctv', label: 'IP CCTV Cameras', icon: Camera, highlight: false },
          { id: 'controller', label: 'Controller & Scale', icon: Radio },
          { id: 'branding', label: 'Company & Docket', icon: Building2 },
          { id: 'master_fields', label: 'Master Fields Control', icon: Layers, highlight: true },
          { id: 'udf', label: 'Custom Fields (UDF)', icon: Sliders },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono font-black uppercase tracking-wider transition-all ${
                isActive
                  ? 'bg-slate-950 text-white shadow-md border-2 border-slate-950'
                  : 'text-slate-700 hover:bg-white hover:text-slate-950 border-2 border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-orange-400' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
              {tab.highlight && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              )}
            </button>
          );
        })}
      </div>

      <div id="settings-view-main" className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* EXTERNAL API INTEGRATION (ERP PUSH) CARD */}
      {(activeTab === 'all' || activeTab === 'api_integration') && (
        <div className="lg:col-span-2">
          <ApiIntegrationCard
            hasWritePrivilege={hasWritePrivilege()}
            onSuccess={msg => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); }}
            onError={msg => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 5000); }}
          />
        </div>
      )}
      
      {/* EMAIL NOTIFICATIONS & DISPATCH CARD */}
      {(activeTab === 'all' || activeTab === 'email') && (
        <EmailSettingsCard
          hasWritePrivilege={hasWritePrivilege()}
          onSuccess={msg => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); }}
          onError={msg => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 5000); }}
        />
      )}

      {/* WHATSAPP NOTIFICATIONS & DISPATCH CARD */}
      {(activeTab === 'all' || activeTab === 'whatsapp') && (
        <WhatsAppSettingsCard
          hasWritePrivilege={hasWritePrivilege()}
          onSuccess={msg => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); }}
          onError={msg => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 5000); }}
        />
      )}

      {/* 0. DOCKET & PRINTOUT FORMAT DESIGNER & LIVE PREVIEW */}
      {(activeTab === 'all' || activeTab === 'print_designer') && (
        <PrintDesignerCard
          printFormat={printFormat}
          onChangePrintFormat={setPrintFormat}
          systemSettings={{
            companyName,
            weighbridgeName,
            ticketTitle,
            ticketFooter,
            showRfid,
            showDriver,
            showTransporter,
            showCctv,
            accentColor,
            udfConfigs,
            printFormat,
            logoUrl: printFormat.logoUrl || logoUrl || '/logo1.svg',
            showLogo: printFormat.showLogo !== false,
            logoPosition: printFormat.logoPosition || 'left',
            logoHeight: printFormat.logoHeight || 60,
            showLogoOnThermal: printFormat.showLogoOnThermal !== false
          }}
          hasWritePrivilege={hasWritePrivilege()}
          loading={loading}
          onSave={handleSavePrintFormat}
          onSuccess={msg => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); }}
          onError={msg => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 5000); }}
          onLogoUploaded={newLogoUrl => {
            setLogoUrl(newLogoUrl);
            setPrintFormat(prev => ({ ...prev, logoUrl: newLogoUrl, showLogo: true }));
            onSettingsSaved();
          }}
        />
      )}

      {/* 1. IP CCTV CAMERAS SETTINGS CARD */}
      {(activeTab === 'all' || activeTab === 'cctv') && (
        <CCTVSettingsCard
          hasWritePrivilege={hasWritePrivilege()}
          onSuccess={msg => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); }}
          onError={msg => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 5000); }}
        />
      )}

      {/* 1. WEIGHING CONTROLLER SETTINGS CARD */}
      {(activeTab === 'all' || activeTab === 'controller') && (
      <div className={`bento-card bg-white p-6 space-y-4 ${activeTab === 'controller' ? 'lg:col-span-2' : ''}`}>
        <div className="border-b-2 border-slate-100 pb-2">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
            <Radio className="w-5 h-5 text-[#F97316] animate-pulse" /> Weighing Controller TCP/IP settings
          </h2>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5">Configure hardware routing parameters, connection timeout, and protocols</p>
        </div>

        {/* Live Status indicator */}
        <div className="p-3.5 bg-slate-50 border-2 border-slate-950 rounded-xl flex items-center justify-between shadow-[2px_2px_0px_#000]">
          <div>
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Hardware status LED</p>
            <span className="text-[11px] font-black text-slate-900 font-mono">INDICATOR_TCP_PORT</span>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-black uppercase border-2 border-slate-950 shadow-[1px_1px_0px_#000] ${
            connStatus === 'Connected' 
              ? 'bg-emerald-100 text-emerald-950 border-slate-950' 
              : connStatus === 'Connecting'
              ? 'bg-amber-100 text-amber-950 border-slate-950'
              : 'bg-rose-100 text-rose-950 border-slate-950'
          }`}>
            <span className={`w-2 h-2 rounded-full ${connStatus === 'Connected' ? 'bg-emerald-500' : connStatus === 'Connecting' ? 'bg-amber-500 animate-ping' : 'bg-red-500'}`}></span>
            {connStatus}
          </span>
        </div>

        {/* TCP Live Weight Stream Diagnostic Panel */}
        {testWeight !== null && (
          <div className="p-4 bg-slate-900 border-2 border-slate-950 rounded-xl text-white font-mono space-y-2 shadow-[2px_2px_0px_#000] animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 text-[10px] font-black uppercase text-slate-400">
              <span>TCP Raw Data Packet Received</span>
              <span className="text-[#F97316] animate-pulse">● LIVE STREAM</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-slate-300 font-sans">Retrieved Weight:</span>
              <span className="text-2xl font-black text-[#F97316] tracking-tight">{testWeight.toLocaleString()} kg</span>
            </div>
            <div className="flex justify-between items-baseline text-[11px]">
              <span className="text-slate-400 font-sans">Raw Payload Stream:</span>
              <span className="bg-black px-2 py-0.5 rounded text-emerald-400 border border-slate-800">"{testRawData}"</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSaveControllerSettings} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Active Connection Protocol</label>
            <select
              value={connectionType}
              onChange={e => setConnectionType(e.target.value as 'TCP/IP' | 'Serial' | 'USB')}
              className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
            >
              <option value="TCP/IP">TCP/IP Network Socket</option>
              <option value="Serial">RS-232 Serial COM Port</option>
              <option value="USB">USB Serial Bridge</option>
            </select>
          </div>

          <div className="border-t border-slate-150 pt-3.5 space-y-3.5">
            <h3 className="text-[10px] font-black text-[#F97316] uppercase tracking-wider font-mono flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F97316] animate-pulse inline-block"></span> TCP/IP Protocol Parameters
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">IP Address *</label>
                <input 
                  type="text" 
                  required
                  placeholder="192.168.1.100"
                  value={ipAddress}
                  onChange={e => setIpAddress(e.target.value)}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Port Number *</label>
                <input 
                  type="number" 
                  required
                  placeholder="8001"
                  value={portNumber || ''}
                  onChange={e => setPortNumber(Number(e.target.value))}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Response Timeout (ms)</label>
              <input 
                type="number" 
                value={timeout || ''}
                placeholder="3000"
                onChange={e => setTimeoutVal(Number(e.target.value))}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>
          </div>

          <div className="border-t border-slate-150 pt-3.5 space-y-3.5">
            <h3 className="text-[10px] font-black text-[#F97316] uppercase tracking-wider font-mono flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F97316] animate-pulse inline-block"></span> Serial Port COM Parameters
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">COM Port *</label>
                <select
                  value={comPort}
                  onChange={e => setComPort(e.target.value)}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                >
                  <option value="COM1">COM1</option>
                  <option value="COM2">COM2</option>
                  <option value="COM3">COM3</option>
                  <option value="COM4">COM4</option>
                  <option value="COM5">COM5</option>
                  <option value="/dev/ttyS0">/dev/ttyS0</option>
                  <option value="/dev/ttyUSB0">/dev/ttyUSB0</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Baud Rate *</label>
                <select
                  value={baudRate}
                  onChange={e => setBaudRate(Number(e.target.value))}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                >
                  <option value="2400">2400 bps</option>
                  <option value="4800">4800 bps</option>
                  <option value="9600">9600 bps</option>
                  <option value="19200">19200 bps</option>
                  <option value="38400">38400 bps</option>
                  <option value="57600">57600 bps</option>
                  <option value="115200">115200 bps</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider font-mono">Data Bits</label>
                <select
                  value={dataBits}
                  onChange={e => setDataBits(Number(e.target.value))}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none animate-none"
                >
                  <option value="7">7 Bits</option>
                  <option value="8">8 Bits</option>
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider font-mono">Parity</label>
                <select
                  value={parity}
                  onChange={e => setParity(e.target.value as any)}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                >
                  <option value="None">None</option>
                  <option value="Even">Even</option>
                  <option value="Odd">Odd</option>
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider font-mono">Stop Bits</label>
                <select
                  value={stopBits}
                  onChange={e => setStopBits(Number(e.target.value))}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                >
                  <option value="1">1</option>
                  <option value="1.5">1.5</option>
                  <option value="2">2</option>
                </select>
              </div>
            </div>
          </div>

          {/* STREAM PARSING CONFIGURATION SECTION */}
          <div className="border-t border-slate-150 pt-3.5 space-y-3.5">
            <h3 className="text-[10px] font-black text-[#F97316] uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#F97316]" /> Data Stream Format Parser
            </h3>
            <p className="text-[10px] font-medium text-slate-500 font-sans leading-relaxed">
              Weighing indicators send continuous data streams. Choose standard smart auto-detection, or define custom positional character offsets for proprietary indicator data packages (RS-232 / TCP-IP).
            </p>

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Parser Mode</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setParsingMode('Auto')}
                  className={`py-2 text-[10px] font-black uppercase font-mono rounded-lg border-2 transition-all ${
                    parsingMode === 'Auto'
                      ? 'bg-slate-900 border-slate-950 text-[#F97316]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Smart Auto-Detect
                </button>
                <button
                  type="button"
                  onClick={() => setParsingMode('Positional')}
                  className={`py-2 text-[10px] font-black uppercase font-mono rounded-lg border-2 transition-all ${
                    parsingMode === 'Positional'
                      ? 'bg-slate-900 border-slate-950 text-[#F97316]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Custom Position-Based
                </button>
              </div>
            </div>

            {parsingMode === 'Positional' && (
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3.5 animate-in slide-in-from-top-2 duration-200">
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase font-mono">Weight Start Position *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={weightStart}
                      onChange={e => setWeightStart(Number(e.target.value))}
                      className="mt-1 w-full p-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    />
                    <span className="text-[9px] text-slate-400 font-sans block mt-0.5">1-indexed character start index</span>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 uppercase font-mono">Weight Character Length *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={weightLength}
                      onChange={e => setWeightLength(Number(e.target.value))}
                      className="mt-1 w-full p-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    />
                    <span className="text-[9px] text-slate-400 font-sans block mt-0.5">Number of digits in weight field</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-600 uppercase font-mono">Status Position</label>
                    <input
                      type="number"
                      min="1"
                      value={statusPosition}
                      onChange={e => setStatusPosition(Number(e.target.value))}
                      className="mt-1 w-full p-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    />
                    <span className="text-[8px] text-slate-400 font-sans block mt-0.5">Stability char index</span>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-600 uppercase font-mono">Stable Identifier</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={stableChar}
                      onChange={e => setStableChar(e.target.value)}
                      className="mt-1 w-full p-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    />
                    <span className="text-[8px] text-slate-400 font-sans block mt-0.5">Char value e.g. "S"</span>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-600 uppercase font-mono">Unstable Identifier</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={unstableChar}
                      onChange={e => setUnstableChar(e.target.value)}
                      className="mt-1 w-full p-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    />
                    <span className="text-[8px] text-slate-400 font-sans block mt-0.5">Char value e.g. "M"</span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <span className="block text-[10px] font-black text-slate-400 uppercase font-mono">Common Industrial Standard Presets:</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setWeightStart(2);
                        setWeightLength(6);
                        setStatusPosition(15);
                        setStableChar('S');
                        setUnstableChar('M');
                        setCustomTestString('\x0212420 kg, S\x03\r\n');
                      }}
                      className="px-2 py-1 text-[9px] font-mono font-bold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded transition-colors"
                    >
                      Avery Standard (STX Weight, S ETX CR LF)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeightStart(4);
                        setWeightLength(6);
                        setStatusPosition(11);
                        setStableChar('S');
                        setUnstableChar('M');
                        setCustomTestString('@  12420 kg S \r');
                      }}
                      className="px-2 py-1 text-[9px] font-mono font-bold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded transition-colors"
                    >
                      Yaohua / Toledo (At-Symbol Prefix)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWeightStart(1);
                        setWeightLength(5);
                        setStatusPosition(10);
                        setStableChar('S');
                        setUnstableChar('U');
                        setCustomTestString('12420 kg S\r\n');
                      }}
                      className="px-2 py-1 text-[9px] font-mono font-bold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded transition-colors"
                    >
                      Rice Lake Simple (No delimiters)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* INTERACTIVE PACKET SIMULATOR & TESTER */}
            <div className="bg-slate-900 text-white rounded-xl p-4 border-2 border-slate-950 font-mono space-y-3.5 shadow-[2px_2px_0px_#000]">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-[10px] font-black uppercase text-[#F97316]">Parser Logic Tester & Sandbox</span>
                <span className="text-[8px] bg-[#F97316]/20 text-[#F97316] font-bold px-2 py-0.5 rounded border border-[#F97316]/40 uppercase">Interactive</span>
              </div>
              <p className="text-[10px] font-sans text-slate-400 leading-normal">
                Type any mock serial RS232 input package below. Click "Test Stream Parser" to run the extraction engine locally.
              </p>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-bold text-slate-400 uppercase">Input Payload String:</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customTestString}
                    onChange={e => setCustomTestString(e.target.value)}
                    className="flex-1 bg-black text-emerald-400 border border-slate-800 px-3 py-1.5 text-xs rounded outline-none font-mono"
                    placeholder="e.g. <STX>12420 kg, S<ETX><CR><LF>"
                  />
                  <button
                    type="button"
                    onClick={handleTestStringParse}
                    className="px-3 py-1.5 bg-[#F97316] hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-wider rounded border border-orange-700 transition-all font-mono shadow-[2px_2px_0px_rgba(0,0,0,0.5)] active:translate-y-[1px] active:shadow-none"
                  >
                    Test Stream Parser
                  </button>
                </div>
              </div>

              {parsedResultMsg && (
                <div className="bg-black/80 border border-slate-800 p-3 rounded space-y-2 text-xs">
                  <div className="text-slate-400 text-[10px] border-b border-slate-800 pb-1">RESULT REPORT:</div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Extracted Numeric Weight:</span>
                    <span className="font-bold text-[#F97316]">
                      {parsedResultWeight !== null ? `${parsedResultWeight.toLocaleString()} kg` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Stability Status detected:</span>
                    <span className={`font-bold ${parsedResultStable === true ? 'text-emerald-400' : parsedResultStable === false ? 'text-amber-400' : 'text-slate-500'}`}>
                      {parsedResultStable === true ? 'STABLE (Ready to Log)' : parsedResultStable === false ? 'UNSTABLE (Weighing in Progress...)' : 'N/A'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800 flex gap-1.5 items-center">
                    <span className="w-1.5 h-1.5 rounded bg-[#F97316] inline-block shrink-0"></span>
                    <span>{parsedResultMsg}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t-2 border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="px-4 py-2.5 border-2 border-slate-950 bg-white text-slate-900 font-black text-xs rounded-lg hover:bg-slate-50 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5"
            >
              {testingConnection ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#F97316]" /> : null}
              Test connection
            </button>
            
            {hasWritePrivilege() && (
              <button
                type="submit"
                disabled={loading}
                className="bento-btn-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider font-mono"
              >
                Save parameters
              </button>
            )}
          </div>
        </form>
      </div>
      )}

      {/* 2. CORPORATE BRANDING & SIMULATION COGNITIVE BOX */}
      {(activeTab === 'all' || activeTab === 'branding') && (
      <div className={`space-y-6 ${activeTab === 'branding' ? 'lg:col-span-2' : ''}`}>
        
        {/* BRANDING CARD */}
        <div className="bento-card bg-white p-6 space-y-4">
          <div className="border-b-2 border-slate-100 pb-2">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <Building2 className="w-5 h-5 text-[#F97316]" /> corporate branding details
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5">Customize printed weighment ticket dockets, company titles, and system identifiers</p>
          </div>

          <form onSubmit={handleSaveBrandingSettings} className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Enterprise Company Title *</label>
              <input 
                type="text" 
                required
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Weighbridge Station Identifier *</label>
              <input 
                type="text" 
                required
                value={weighbridgeName}
                onChange={e => setWeighbridgeName(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Logo Summary & Quick Selector */}
            <div className="p-3 bg-slate-50 border-2 border-slate-950 rounded-xl flex items-center justify-between gap-3 shadow-[2px_2px_0px_#000]">
              <div className="flex items-center gap-3">
                <div className="w-14 h-12 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1 overflow-hidden">
                  <img
                    src={printFormat.logoUrl || logoUrl || '/logo1.svg'}
                    alt="Company Logo"
                    className="max-h-full max-w-full object-contain"
                    onError={(e: any) => { e.target.src = '/logo1.svg'; }}
                  />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-900 font-mono uppercase">Ticket Print Logo</p>
                  <p className="text-[10px] text-slate-500 font-medium">
                    {(printFormat.logoUrl || logoUrl) !== '/logo1.svg' ? 'Custom Logo Uploaded' : 'System Default Logo'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('print_designer')}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 border-2 border-slate-950 rounded-lg text-xs font-mono font-black uppercase text-[#F97316] flex items-center gap-1.5 shadow-[1px_1px_0px_#000] active:translate-y-[1px] active:shadow-none"
              >
                <Printer className="w-3.5 h-3.5" />
                Select Logo in Designer
              </button>
            </div>

            <div className="border-t-2 border-dashed border-slate-200 pt-4 space-y-4">
              <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-wider font-mono">Printed Docket Customizer</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Docket Title Label</label>
                  <input 
                    type="text" 
                    value={ticketTitle}
                    onChange={e => setTicketTitle(e.target.value)}
                    placeholder="Weighment Certificate"
                    className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Docket Accent Color</label>
                  <select
                    value={accentColor}
                    onChange={e => setAccentColor(e.target.value as any)}
                    className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                  >
                    <option value="orange">DG Orange</option>
                    <option value="emerald">Secure Emerald</option>
                    <option value="slate">Corporate Slate</option>
                    <option value="blue">Tech Blue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-2">Visible Docket Sections</label>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input 
                      type="checkbox" 
                      checked={showRfid} 
                      onChange={e => setShowRfid(e.target.checked)}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2"
                    />
                    <span>Show RFID Tag</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input 
                      type="checkbox" 
                      checked={showDriver} 
                      onChange={e => setShowDriver(e.target.checked)}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2"
                    />
                    <span>Show Driver Info</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input 
                      type="checkbox" 
                      checked={showTransporter} 
                      onChange={e => setShowTransporter(e.target.checked)}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2"
                    />
                    <span>Show Transporter</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input 
                      type="checkbox" 
                      checked={showCctv} 
                      onChange={e => setShowCctv(e.target.checked)}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2"
                    />
                    <span>Show CCTV Footprint</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Docket Terms / Footer Note</label>
                <textarea 
                  value={ticketFooter}
                  onChange={e => setTicketFooter(e.target.value)}
                  placeholder="Enter custom terms or footer notes printed at the bottom of dockets..."
                  rows={2}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none resize-none"
                />
              </div>
            </div>

            <div className="bg-orange-50 border-2 border-[#F97316] rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs font-black text-slate-950 font-mono uppercase">Need Advanced 1-Page Layout Customization?</p>
                <p className="text-[10px] text-slate-600 font-bold">Configure margins, CCTV thumbnail limits, signature blocks, and see a live real-time preview.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('print_designer')}
                className="px-3.5 py-1.5 bg-[#F97316] text-white rounded-lg text-xs font-mono font-black uppercase tracking-wider border border-slate-950 shadow-[2px_2px_0px_#000] hover:bg-[#EA580C] shrink-0"
              >
                Open Print Designer &rarr;
              </button>
            </div>

            {hasWritePrivilege() && (
              <div className="pt-3 border-t-2 border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="bento-btn-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider font-mono"
                >
                  Save Identity Brandings
                </button>
              </div>
            )}
          </form>
        </div>



        {/* DIGITAL SCALE WEIGHT CALIBRATOR CABINET */}
        <div className="bento-card-dark p-6 space-y-4 text-white">
          <div className="border-b border-slate-800 pb-2 flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest font-mono">
            <Sliders className="w-4 h-4 text-[#F97316]" /> Scale Weight Calibrator
          </div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
            Adjust the simulator slider below to calibrate or set a mock active base weight on the digital scale directly.
          </p>

          <div className="space-y-4">
            <div className="bg-slate-950 border-2 border-[#F97316]/40 p-4 rounded-xl flex items-center justify-between font-mono">
              <span className="text-[10px] font-black text-slate-400 tracking-wider">CALIBRATED READING</span>
              <span className="text-2xl font-black text-[#F97316] drop-shadow-[0_0_8px_#F97316]">{simWeight.toLocaleString()} <span className="text-xs">kg</span></span>
            </div>
            
            <input 
              type="range" 
              min="0" 
              max="50000" 
              step="500"
              value={simWeight}
              onChange={e => handleSimWeightChange(Number(e.target.value))}
              className="w-full accent-[#F97316] bg-slate-850 h-2 rounded cursor-pointer"
            />
          </div>
        </div>

      </div>
      )}

    </div>

      {/* MASTER DATA FIELDS TERMINAL ENTRY CONTROL CARD */}
      {(activeTab === 'all' || activeTab === 'master_fields') && (
      <div className="bento-card bg-white p-6 space-y-6">
        <div className="border-b-2 border-slate-150 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 font-mono">
              <Layers className="w-5 h-5 text-[#F97316]" /> Operational Master Fields Control
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-1">
              Enable or disable optional Master Datasets in the Weighing Terminal for transaction entry, just like User Defined Fields (UDF).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMasterFieldsConfig(prev => prev.map(m => ({ ...m, enabled: true })));
              }}
              className="px-2.5 py-1 text-[10px] font-mono font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-300 transition-colors"
            >
              Enable All
            </button>
            <button
              type="button"
              onClick={() => {
                setMasterFieldsConfig(DEFAULT_MASTER_FIELDS_CONFIG);
              }}
              className="px-2.5 py-1 text-[10px] font-mono font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-300 transition-colors"
            >
              Reset Defaults
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveMasterFields} className="space-y-6">
          <div className="space-y-4">
            {masterFieldsConfig.map((master, index) => {
              const isEnabled = master.enabled;
              return (
                <div 
                  key={master.id}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    isEnabled 
                      ? 'bg-white border-slate-950 shadow-[2px_2px_0px_#000]' 
                      : 'bg-slate-50 border-slate-200 opacity-75'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    {/* 1. ENABLE CHECKBOX & BADGE */}
                    <div className="md:col-span-4 flex items-start gap-3">
                      <input
                        type="checkbox"
                        id={`master-enable-${master.id}`}
                        checked={master.enabled}
                        onChange={e => {
                          const updated = [...masterFieldsConfig];
                          updated[index].enabled = e.target.checked;
                          setMasterFieldsConfig(updated);
                        }}
                        className="mt-1 rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-5 w-5 border-2 cursor-pointer shrink-0"
                      />
                      <div>
                        <label 
                          htmlFor={`master-enable-${master.id}`} 
                          className="cursor-pointer font-black text-xs text-slate-900 uppercase font-mono block hover:text-[#F97316] transition-colors"
                        >
                          {master.name}
                        </label>
                        <p className="text-[10px] text-slate-500 font-medium mt-0.5 leading-snug">
                          {master.description}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <span className={`text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
                            isEnabled
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-slate-200 text-slate-600 border-slate-300'
                          }`}>
                            {isEnabled ? '✓ Terminal Active' : '✕ Hidden in Terminal'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 2. CUSTOM FIELD LABEL */}
                    <div className="md:col-span-5">
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
                        Terminal Input Field Label
                      </label>
                      <input
                        type="text"
                        disabled={!isEnabled}
                        value={master.label}
                        onChange={e => {
                          const updated = [...masterFieldsConfig];
                          updated[index].label = e.target.value;
                          setMasterFieldsConfig(updated);
                        }}
                        placeholder={`e.g. ${master.name}`}
                        className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200"
                      />
                      <p className="text-[9px] text-slate-400 mt-1 font-mono">
                        Shown as title/header on the weighment entry screen
                      </p>
                    </div>

                    {/* 3. MANDATORY VALIDATION CHECK */}
                    <div className="md:col-span-3 flex md:flex-col justify-between items-center md:items-start gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!isEnabled}
                          checked={master.mandatory}
                          onChange={e => {
                            const updated = [...masterFieldsConfig];
                            updated[index].mandatory = e.target.checked;
                            setMasterFieldsConfig(updated);
                          }}
                          className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2 cursor-pointer disabled:opacity-50"
                        />
                        <span className="text-[11px] font-black text-slate-900 uppercase font-mono">
                          Mandatory
                        </span>
                      </label>
                      <span className="text-[9px] text-slate-500 font-mono">
                        {master.mandatory ? 'Operator must provide value' : 'Optional for operator'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {hasWritePrivilege() && (
            <div className="pt-4 border-t-2 border-slate-100 flex justify-end gap-3">
              <button
                type="submit"
                disabled={loading}
                className="bento-btn-primary px-6 py-2.5 text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2 shadow-[2px_2px_0px_#000]"
              >
                <Check className="w-4 h-4" /> Save Master Fields Configuration
              </button>
            </div>
          )}
        </form>
      </div>
      )}

      {/* 3. USER DEFINED FIELDS (UDF) CONFIGURATION CARD */}
      {(activeTab === 'all' || activeTab === 'udf') && (
      <div className="bento-card bg-white p-6 space-y-6">
        <div className="border-b-2 border-slate-150 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <Sliders className="w-5 h-5 text-[#F97316]" /> User Defined Fields (UDF) Configuration
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5">
              Configure up to 7 custom user-defined text inputs or dropdown selectors with custom labels and validation rules
            </p>
          </div>
          <span className="text-[10px] bg-slate-100 border border-slate-300 px-2 py-1 rounded font-mono font-black text-slate-700 max-w-fit">7 FIELDS MAX</span>
        </div>

        <form onSubmit={handleSaveUdfSettings} className="space-y-6">
          <div className="divide-y divide-slate-100 space-y-4">
            {udfConfigs.map((udf, index) => (
              <div key={udf.id} className="pt-4 first:pt-0 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                
                {/* 1. ENABLE CHECKBOX (col-span-1) */}
                <div className="md:col-span-1 flex items-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={udf.enabled}
                      onChange={e => {
                        const updated = [...udfConfigs];
                        updated[index].enabled = e.target.checked;
                        setUdfConfigs(updated);
                      }}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-5 w-5 border-2 cursor-pointer"
                    />
                    <span className="md:hidden text-xs font-black text-slate-900 uppercase">Enable {udf.id.toUpperCase()}</span>
                  </label>
                </div>

                {/* 2. FIELD LABEL / NAME (col-span-3) */}
                <div className="md:col-span-3">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider font-mono md:hidden">Field Label</label>
                  <input
                    type="text"
                    placeholder={`e.g. ${udf.id.toUpperCase()} Label`}
                    disabled={!udf.enabled}
                    value={udf.label}
                    onChange={e => {
                      const updated = [...udfConfigs];
                      updated[index].label = e.target.value;
                      setUdfConfigs(updated);
                    }}
                    className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
                  />
                </div>

                {/* 3. FIELD TYPE selection (col-span-2) */}
                <div className="md:col-span-2">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider font-mono md:hidden">Control Type</label>
                  <select
                    disabled={!udf.enabled}
                    value={udf.type}
                    onChange={e => {
                      const updated = [...udfConfigs];
                      updated[index].type = e.target.value as 'textbox' | 'dropdown';
                      setUdfConfigs(updated);
                    }}
                    className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
                  >
                    <option value="textbox">Text Box Input</option>
                    <option value="dropdown">Dropdown Options</option>
                  </select>
                </div>

                {/* 4. DATA TYPE (col-span-2) */}
                <div className="md:col-span-2">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider font-mono md:hidden">Data Constraint</label>
                  <select
                    disabled={!udf.enabled}
                    value={udf.dataType}
                    onChange={e => {
                      const updated = [...udfConfigs];
                      updated[index].dataType = e.target.value as 'text' | 'number';
                      setUdfConfigs(updated);
                    }}
                    className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
                  >
                    <option value="text">Alphanumeric (Text)</option>
                    <option value="number">Numeric (Numbers)</option>
                  </select>
                </div>

                {/* 5. MANDATORY (col-span-1) */}
                <div className="md:col-span-1 flex items-center justify-start md:justify-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!udf.enabled}
                      checked={udf.mandatory}
                      onChange={e => {
                        const updated = [...udfConfigs];
                        updated[index].mandatory = e.target.checked;
                        setUdfConfigs(updated);
                      }}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2 cursor-pointer disabled:border-slate-200"
                    />
                    <span className="text-xs font-bold text-slate-700">Required</span>
                  </label>
                </div>

                {/* 6. OPTIONS LIST (col-span-3) */}
                <div className="md:col-span-3">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider font-mono md:hidden">Dropdown Items</label>
                  <input
                    type="text"
                    disabled={!udf.enabled || udf.type !== 'dropdown'}
                    placeholder="Option 1, Option 2, Option 3..."
                    value={udf.options ? udf.options.join(', ') : ''}
                    onChange={e => {
                      const updated = [...udfConfigs];
                      updated[index].options = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                      setUdfConfigs(updated);
                    }}
                    className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
                  />
                </div>

              </div>
            ))}
          </div>

          {hasWritePrivilege() && (
            <div className="pt-4 border-t-2 border-slate-950 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="bento-btn-primary px-6 py-3 text-xs font-black uppercase tracking-wider font-mono"
              >
                Save Custom Fields Configuration
              </button>
            </div>
          )}
        </form>
      </div>
      )}

      {/* WEIGHING PROCESS CONFIGURATION SECTION */}
      {(activeTab === 'all' || activeTab === 'process') && (
        <div className="bento-card p-6 bg-white border-2 border-slate-950 rounded-xl shadow-[4px_4px_0px_#000]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-slate-950 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-100 border-2 border-slate-950 rounded-lg text-[#F97316]">
                <GitBranch className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-mono font-black text-sm uppercase tracking-wider text-slate-900">
                  Weighing Process Configuration
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Define which weighing processes are available at the Weighing Terminal and configure their workflow type (Single vs Standard).
                </p>
              </div>
            </div>

            {hasWritePrivilege() && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWeighingProcesses(prev => prev.map(p => ({ ...p, enabled: true })));
                  }}
                  className="px-3 py-1.5 text-[10px] font-mono font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border-2 border-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeighingProcesses(DEFAULT_WEIGHING_PROCESSES);
                  }}
                  className="px-3 py-1.5 text-[10px] font-mono font-black uppercase tracking-wider bg-slate-100 text-slate-800 border-2 border-slate-950 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  Reset Defaults
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveWeighingProcesses} className="space-y-6">
            <div className="overflow-x-auto border-2 border-slate-950 rounded-xl">
              <table className="w-full text-left border-collapse bg-white font-sans text-xs">
                <thead>
                  <tr className="bg-slate-950 text-white font-mono text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-4 w-28 text-center border-r border-slate-800">Status</th>
                    <th className="py-3 px-4 w-44 border-r border-slate-800">Process Name</th>
                    <th className="py-3 px-4 border-r border-slate-800">Description & Operational Scope</th>
                    <th className="py-3 px-4 w-72">Weighing Type Selection</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-medium">
                  {weighingProcesses.map((proc, index) => {
                    const isEnabled = proc.enabled;
                    return (
                      <tr 
                        key={proc.id} 
                        className={`transition-colors ${isEnabled ? 'bg-white hover:bg-orange-50/30' : 'bg-slate-50/60 opacity-60'}`}
                      >
                        {/* 1. ENABLE / DISABLE CHECKBOX */}
                        <td className="py-3 px-4 text-center border-r border-slate-200">
                          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={proc.enabled}
                              onChange={e => {
                                const updated = [...weighingProcesses];
                                updated[index] = { ...updated[index], enabled: e.target.checked };
                                setWeighingProcesses(updated);
                              }}
                              className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-5 w-5 border-2 cursor-pointer"
                            />
                            <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
                              isEnabled 
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-400' 
                                : 'bg-slate-200 text-slate-600 border-slate-300'
                            }`}>
                              {isEnabled ? 'Enabled' : 'Disabled'}
                            </span>
                          </label>
                        </td>

                        {/* 2. PROCESS NAME */}
                        <td className="py-3 px-4 border-r border-slate-200">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-slate-950 text-sm">
                              {proc.name}
                            </span>
                            {proc.name === 'Tare Update' && (
                              <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                Calibration
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-500">ID: {proc.id}</span>
                        </td>

                        {/* 3. DESCRIPTION */}
                        <td className="py-3 px-4 border-r border-slate-200">
                          <p className="text-xs text-slate-700 leading-relaxed font-sans">
                            {proc.description}
                          </p>
                          <div className="mt-1 text-[10px] font-mono text-slate-500 flex items-center gap-2">
                            <span>Terminal Visibility:</span>
                            {isEnabled ? (
                              <span className="text-emerald-700 font-bold flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-600" /> Active in Terminal
                              </span>
                            ) : (
                              <span className="text-slate-500 font-medium">Hidden from operator</span>
                            )}
                          </div>
                        </td>

                        {/* 4. WEIGHING TYPE SELECTION (SINGLE vs STANDARD) */}
                        <td className="py-3 px-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-3">
                              <label className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                                proc.weighingType === 'Single'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                              }`}>
                                <input
                                  type="radio"
                                  name={`weighingType_${proc.id}`}
                                  value="Single"
                                  checked={proc.weighingType === 'Single'}
                                  onChange={() => {
                                    const updated = [...weighingProcesses];
                                    updated[index] = { ...updated[index], weighingType: 'Single' };
                                    setWeighingProcesses(updated);
                                  }}
                                  className="text-emerald-600 focus:ring-emerald-500 border-2 border-slate-950"
                                />
                                <div className="text-left">
                                  <div className="text-xs font-mono font-black uppercase">Single</div>
                                  <div className="text-[9px] text-slate-500 leading-tight">Master Tare Lookup</div>
                                </div>
                              </label>

                              <label className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                                proc.weighingType === 'Standard'
                                  ? 'bg-blue-50 border-blue-500 text-blue-950 shadow-sm'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                              }`}>
                                <input
                                  type="radio"
                                  name={`weighingType_${proc.id}`}
                                  value="Standard"
                                  checked={proc.weighingType === 'Standard'}
                                  onChange={() => {
                                    const updated = [...weighingProcesses];
                                    updated[index] = { ...updated[index], weighingType: 'Standard' };
                                    setWeighingProcesses(updated);
                                  }}
                                  className="text-blue-600 focus:ring-blue-500 border-2 border-slate-950"
                                />
                                <div className="text-left">
                                  <div className="text-xs font-mono font-black uppercase">Standard</div>
                                  <div className="text-[9px] text-slate-500 leading-tight">1st & 2nd Weight</div>
                                </div>
                              </label>
                            </div>

                            <div className="text-[10px] text-slate-500 font-mono">
                              {proc.weighingType === 'Single' 
                                ? '• Completes ticket immediately using vehicle tare record.' 
                                : '• Saves 1st weight to queue; completes on 2nd weight return.'}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-orange-50 border-2 border-orange-200 rounded-xl flex items-start gap-3">
              <Layers className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
              <div className="text-xs text-orange-950 space-y-1">
                <span className="font-bold">Operational Note:</span>
                <p>
                  Only processes marked as <span className="font-bold text-emerald-800">Enabled</span> above will be available in the 
                  <span className="font-bold"> "Weighing Process"</span> dropdown on the Weighing Terminal screen. When an operator selects a process, 
                  the terminal will automatically follow the configured Weighing Type (Single or Standard).
                </p>
              </div>
            </div>

            {hasWritePrivilege() && (
              <div className="pt-4 border-t-2 border-slate-950 flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="bento-btn-primary px-6 py-3 text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Save Weighing Process Configuration
                </button>
              </div>
            )}
          </form>
        </div>
      )}

    </div>
  );
}
