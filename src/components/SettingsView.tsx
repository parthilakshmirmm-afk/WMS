import React, { useState, useEffect } from 'react';
import { 
  Settings, Radio, Building2, ShieldCheck, Check, AlertTriangle, RefreshCw, Sliders 
} from 'lucide-react';
import { api } from '../utils/api';
import { WeighingControllerSettings, SystemSettings } from '../types';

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

  // Company Settings State
  const [companyName, setCompanyName] = useState('Apex Minerals & Cement Corp');
  const [weighbridgeName, setWeighbridgeName] = useState('Weighbridge Gate No. 1');

  // Mock weights simulator
  const [simWeight, setSimWeight] = useState(0);

  // Test Connection result details
  const [testWeight, setTestWeight] = useState<number | null>(null);
  const [testRawData, setTestRawData] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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
      
      if ((scale as any).isSocketActive) {
        setConnStatus('Connected');
        setTestWeight(scale.weight);
        if (scale.rawData) setTestRawData(scale.rawData);
      } else {
        setConnStatus(ctrl.status);
      }

      setCompanyName(sys.companyName);
      setWeighbridgeName(sys.weighbridgeName);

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
        status: connStatus
      });
      setSuccessMsg('Weighing controller configuration parameters updated.');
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
      const result = await api.testControllerConnection({ ipAddress, portNumber });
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
      await api.saveSystemSettings({ companyName, weighbridgeName });
      setSuccessMsg('Branding and terminal identifiers saved.');
      onSettingsSaved();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save branding.');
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
    <div id="settings-view-main" className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left font-sans">
      
      {/* 1. WEIGHING CONTROLLER SETTINGS CARD */}
      <div className="bento-card bg-white p-6 space-y-4">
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Connection Type</label>
              <select
                value={connectionType}
                onChange={e => setConnectionType(e.target.value as 'TCP/IP' | 'Serial' | 'USB')}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              >
                <option value="TCP/IP">TCP/IP Socket</option>
                <option value="Serial">RS-232 Serial Port</option>
                <option value="USB">USB Serial Bridge</option>
              </select>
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

      {/* 2. CORPORATE BRANDING & SIMULATION COGNITIVE BOX */}
      <div className="space-y-6">
        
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

        {/* FEEDBACK & DIAGNOSTICS BANNERS */}
        {(successMsg || errorMsg) && (
          <div className="space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
            {successMsg && (
              <div className="bg-emerald-50 border-2 border-slate-950 text-emerald-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
                <Check className="w-4 h-4 shrink-0 text-emerald-600 font-bold" /> {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 animate-bounce" /> {errorMsg}
              </div>
            )}
          </div>
        )}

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

    </div>
  );
}
