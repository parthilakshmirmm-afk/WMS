import React, { useState, useEffect } from 'react';
import { 
  Camera, Video, Check, AlertTriangle, RefreshCw, Eye, EyeOff, 
  Wifi, ShieldCheck, Maximize2, Globe, Lock, User, Key, Sliders, ExternalLink
} from 'lucide-react';
import { api } from '../utils/api';
import { CCTVSettings, CameraConfig } from '../types';

interface CCTVSettingsCardProps {
  hasWritePrivilege: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const DEFAULT_ENTRY_CAM: CameraConfig = {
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
};

const DEFAULT_EXIT_CAM: CameraConfig = {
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
};

export default function CCTVSettingsCard({ hasWritePrivilege, onSuccess, onError }: CCTVSettingsCardProps) {
  const [settings, setSettings] = useState<CCTVSettings>({
    enabled: true,
    captureOnFirstWeight: true,
    captureOnSecondWeight: true,
    captureOnSingleWeight: true,
    entryCamera: DEFAULT_ENTRY_CAM,
    exitCamera: DEFAULT_EXIT_CAM
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Password visibility states
  const [showEntryPass, setShowEntryPass] = useState(false);
  const [showExitPass, setShowExitPass] = useState(false);

  // Live test result states
  const [testingEntry, setTestingEntry] = useState(false);
  const [entryTestResult, setEntryTestResult] = useState<{
    success: boolean;
    imagePath?: string;
    isReal?: boolean;
    message: string;
    durationMs?: number;
  } | null>(null);

  const [testingExit, setTestingExit] = useState(false);
  const [exitTestResult, setExitTestResult] = useState<{
    success: boolean;
    imagePath?: string;
    isReal?: boolean;
    message: string;
    durationMs?: number;
  } | null>(null);

  // Modal zoom for snapshot previews
  const [previewModalImg, setPreviewModalImg] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await api.getCameraSettings();
      if (data) {
        setSettings({
          enabled: data.enabled ?? true,
          captureOnFirstWeight: data.captureOnFirstWeight ?? true,
          captureOnSecondWeight: data.captureOnSecondWeight ?? true,
          captureOnSingleWeight: data.captureOnSingleWeight ?? true,
          entryCamera: { ...DEFAULT_ENTRY_CAM, ...(data.entryCamera || {}) },
          exitCamera: { ...DEFAULT_EXIT_CAM, ...(data.exitCamera || {}) }
        });
      }
    } catch (err: any) {
      console.warn('Failed to load CCTV settings:', err);
    } finally {
      setLoading(false);
    }
  };

  // Helper to re-compute full URL from parts
  const recalculateUrl = (cam: CameraConfig): string => {
    const proto = cam.protocol || 'http';
    const host = cam.ipAddress || '127.0.0.1';
    const portPart = cam.port && cam.port !== 80 && cam.port !== 443 ? `:${cam.port}` : '';
    const authPart = cam.username ? `${encodeURIComponent(cam.username)}:${encodeURIComponent(cam.password || '')}@` : '';
    let pathPart = cam.snapshotPath || '';
    if (pathPart && !pathPart.startsWith('/')) pathPart = '/' + pathPart;
    return `${proto}://${authPart}${host}${portPart}${pathPart}`;
  };

  const updateEntryCam = (patch: Partial<CameraConfig>, autoUpdateUrl = true) => {
    setSettings(prev => {
      const updated = { ...prev.entryCamera, ...patch };
      if (autoUpdateUrl && !('fullUrl' in patch)) {
        updated.fullUrl = recalculateUrl(updated);
      }
      return { ...prev, entryCamera: updated };
    });
  };

  const updateExitCam = (patch: Partial<CameraConfig>, autoUpdateUrl = true) => {
    setSettings(prev => {
      const updated = { ...prev.exitCamera, ...patch };
      if (autoUpdateUrl && !('fullUrl' in patch)) {
        updated.fullUrl = recalculateUrl(updated);
      }
      return { ...prev, exitCamera: updated };
    });
  };

  const handleApplyPreset = (camType: 'entry' | 'exit', preset: 'Hikvision' | 'Dahua' | 'Custom') => {
    const defaultPath = preset === 'Hikvision'
      ? '/ISAPI/Streaming/channels/101/picture'
      : preset === 'Dahua'
      ? '/cgi-bin/snapshot.cgi'
      : '/snapshot.jpg';

    if (camType === 'entry') {
      updateEntryCam({ cameraType: preset, snapshotPath: defaultPath });
    } else {
      updateExitCam({ cameraType: preset, snapshotPath: defaultPath });
    }
  };

  // Live test connection & capture snapshot
  const handleTestCamera = async (camType: 'entry' | 'exit') => {
    const targetConfig = camType === 'entry' ? settings.entryCamera : settings.exitCamera;
    
    if (camType === 'entry') {
      setTestingEntry(true);
      setEntryTestResult(null);
    } else {
      setTestingExit(true);
      setExitTestResult(null);
    }

    try {
      const res = await api.testCamera({
        cameraType: camType,
        config: targetConfig
      });

      if (camType === 'entry') {
        setEntryTestResult(res);
      } else {
        setExitTestResult(res);
      }

      if (res.success) {
        onSuccess(`${camType === 'entry' ? 'Entry' : 'Exit'} camera tested: ${res.message}`);
      } else {
        onError(`${camType === 'entry' ? 'Entry' : 'Exit'} camera error: ${res.message}`);
      }
    } catch (err: any) {
      const msg = err.message || 'Connection test failed';
      if (camType === 'entry') {
        setEntryTestResult({ success: false, message: msg });
      } else {
        setExitTestResult({ success: false, message: msg });
      }
      onError(msg);
    } finally {
      if (camType === 'entry') setTestingEntry(false);
      else setTestingExit(false);
    }
  };

  // Save configurations
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege) {
      onError('Access Denied: Only users with Settings Administrator privileges can modify CCTV camera routes.');
      return;
    }

    try {
      setSaving(true);
      await api.saveCameraSettings(settings);
      onSuccess('IP CCTV Camera configurations saved and synchronized successfully.');
    } catch (err: any) {
      onError(err.message || 'Failed to save CCTV settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="cctv-settings-card" className="bento-card bg-white p-6 space-y-6 lg:col-span-2 shadow-sm border-2 border-slate-950">
      
      {/* CARD HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-slate-950 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-orange-100 text-orange-600 rounded-lg border border-orange-300">
              <Camera className="w-5 h-5" />
            </span>
            <h2 className="text-base font-black text-slate-950 uppercase tracking-tight font-mono">
              IP CCTV Camera Integration (Entry & Exit Gates)
            </h2>
          </div>
          <p className="text-xs font-medium text-slate-600 mt-1 max-w-2xl">
            Configure IP cameras for weighbridge entry and exit scales. Automatically trigger high-resolution photographic snapshots immediately after weight is captured.
          </p>
        </div>

        {/* MASTER CCTV TOGGLE */}
        <div className="flex items-center gap-3 bg-slate-50 px-3.5 py-2 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000] shrink-0">
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              checked={settings.enabled} 
              disabled={!hasWritePrivilege}
              onChange={e => setSettings(s => ({ ...s, enabled: e.target.checked }))}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#F97316]"></div>
            <span className="ml-2.5 text-xs font-black uppercase tracking-wider font-mono text-slate-900">
              {settings.enabled ? 'CCTV Active' : 'CCTV Disabled'}
            </span>
          </label>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        
        {/* AUTOMATIC TRIGGER CHECKBOXES */}
        <div className="bg-slate-50 border-2 border-slate-950 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-orange-500" />
            <h3 className="text-xs font-black uppercase tracking-wider font-mono text-slate-900">
              Automatic Snapshot Trigger Workflow
            </h3>
          </div>
          <p className="text-[11px] text-slate-600">
            Define when images should be captured automatically during the weighment sequence:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-start gap-2 p-2.5 bg-white border border-slate-300 rounded-lg cursor-pointer hover:border-slate-950 transition-colors">
              <input
                type="checkbox"
                checked={settings.captureOnFirstWeight}
                disabled={!hasWritePrivilege || !settings.enabled}
                onChange={e => setSettings(s => ({ ...s, captureOnFirstWeight: e.target.checked }))}
                className="mt-0.5 rounded border-slate-400 text-orange-600 focus:ring-orange-500 h-4 w-4"
              />
              <div>
                <span className="block text-xs font-black text-slate-900">First Weight (Entry Scale)</span>
                <span className="block text-[10px] text-slate-500">Captures on pending standard weighment</span>
              </div>
            </label>

            <label className="flex items-start gap-2 p-2.5 bg-white border border-slate-300 rounded-lg cursor-pointer hover:border-slate-950 transition-colors">
              <input
                type="checkbox"
                checked={settings.captureOnSecondWeight}
                disabled={!hasWritePrivilege || !settings.enabled}
                onChange={e => setSettings(s => ({ ...s, captureOnSecondWeight: e.target.checked }))}
                className="mt-0.5 rounded border-slate-400 text-orange-600 focus:ring-orange-500 h-4 w-4"
              />
              <div>
                <span className="block text-xs font-black text-slate-900">Second Weight (Exit Scale)</span>
                <span className="block text-[10px] text-slate-500">Captures on completed tare/gross return</span>
              </div>
            </label>

            <label className="flex items-start gap-2 p-2.5 bg-white border border-slate-300 rounded-lg cursor-pointer hover:border-slate-950 transition-colors">
              <input
                type="checkbox"
                checked={settings.captureOnSingleWeight}
                disabled={!hasWritePrivilege || !settings.enabled}
                onChange={e => setSettings(s => ({ ...s, captureOnSingleWeight: e.target.checked }))}
                className="mt-0.5 rounded border-slate-400 text-orange-600 focus:ring-orange-500 h-4 w-4"
              />
              <div>
                <span className="block text-xs font-black text-slate-900">Single Weight Process</span>
                <span className="block text-[10px] text-slate-500">Captures both Entry & Exit views</span>
              </div>
            </label>
          </div>
        </div>

        {/* TWO COLUMN SIDE-BY-SIDE CAMERA CONFIG CARDS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ==================================================== */}
          {/* CAMERA 1: ENTRY SCALE (HIKVISION / USER CONFIGURED) */}
          {/* ==================================================== */}
          <div className="border-2 border-slate-950 rounded-xl p-5 bg-white space-y-4 shadow-[2px_2px_0px_#000]">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <h3 className="font-mono font-black text-xs uppercase tracking-wider text-slate-900">
                  Camera 1: Entry Gate
                </h3>
              </div>
              
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.entryCamera.enabled}
                  disabled={!hasWritePrivilege || !settings.enabled}
                  onChange={e => updateEntryCam({ enabled: e.target.checked })}
                  className="rounded border-slate-400 text-orange-600 focus:ring-orange-500 h-4 w-4"
                />
                <span>Enabled</span>
              </label>
            </div>

            {/* Presets Bar */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                Hardware Profile Preset
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Hikvision', 'Dahua', 'Custom'] as const).map(preset => (
                  <button
                    key={preset}
                    type="button"
                    disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                    onClick={() => handleApplyPreset('entry', preset)}
                    className={`py-1.5 px-2 text-xs font-bold font-mono rounded border transition-all ${
                      settings.entryCamera.cameraType === preset
                        ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    } disabled:opacity-50`}
                  >
                    {preset === 'Hikvision' ? 'Hikvision ISAPI' : preset === 'Dahua' ? 'Dahua CGI' : 'Custom'}
                  </button>
                ))}
              </div>
            </div>

            {/* IP Address and Port */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1">
                  <Globe className="w-3 h-3 text-slate-400" /> IP Address
                </label>
                <input
                  type="text"
                  value={settings.entryCamera.ipAddress}
                  disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                  onChange={e => updateEntryCam({ ipAddress: e.target.value.trim() })}
                  placeholder="192.168.200.250"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                  Port
                </label>
                <input
                  type="number"
                  value={settings.entryCamera.port}
                  disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                  onChange={e => updateEntryCam({ port: Number(e.target.value) || 80 })}
                  placeholder="80"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Credentials: Username & Password */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-400" /> Username
                </label>
                <input
                  type="text"
                  value={settings.entryCamera.username}
                  disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                  onChange={e => updateEntryCam({ username: e.target.value })}
                  placeholder="admin"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center justify-between">
                  <span className="flex items-center gap-1"><Lock className="w-3 h-3 text-slate-400" /> Password</span>
                  <button
                    type="button"
                    onClick={() => setShowEntryPass(!showEntryPass)}
                    className="text-[10px] text-slate-500 hover:text-slate-900"
                  >
                    {showEntryPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                </label>
                <div className="relative">
                  <input
                    type={showEntryPass ? 'text' : 'password'}
                    value={settings.entryCamera.password}
                    disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                    onChange={e => updateEntryCam({ password: e.target.value })}
                    placeholder="Danlesco123"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60 pr-8"
                  />
                </div>
              </div>
            </div>

            {/* Snapshot Path */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                Snapshot Endpoint Path
              </label>
              <input
                type="text"
                value={settings.entryCamera.snapshotPath}
                disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                onChange={e => updateEntryCam({ snapshotPath: e.target.value.trim() })}
                placeholder="/ISAPI/Streaming/channels/101/picture"
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
              />
            </div>

            {/* Full Snapshot URL (Read/Edit sync) */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center justify-between">
                <span>Complete Snapshot URL</span>
                <span className="text-[9px] text-slate-400 font-mono">Auto-generated or custom</span>
              </label>
              <input
                type="text"
                value={settings.entryCamera.fullUrl}
                disabled={!hasWritePrivilege || !settings.entryCamera.enabled}
                onChange={e => updateEntryCam({ fullUrl: e.target.value.trim() }, false)}
                placeholder="http://admin:Danlesco123@192.168.200.250/ISAPI/Streaming/channels/101/picture"
                className="w-full p-2 bg-slate-100 border border-slate-300 rounded font-mono text-[11px] text-slate-800 focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
              />
            </div>

            {/* Test Connection Button & Preview Box */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={testingEntry || !settings.entryCamera.enabled}
                  onClick={() => handleTestCamera('entry')}
                  className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-black rounded flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {testingEntry ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Connecting to Camera...
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5 text-orange-400" />
                      Test Camera 1 & Take Snapshot
                    </>
                  )}
                </button>
              </div>

              {/* Test Result Display */}
              {entryTestResult && (
                <div className={`p-3 rounded-lg border text-xs font-mono space-y-2 ${
                  entryTestResult.success 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-black">
                      {entryTestResult.success ? (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{entryTestResult.message}</span>
                    </div>
                    {entryTestResult.durationMs !== undefined && (
                      <span className="text-[10px] bg-white/80 px-1.5 py-0.5 rounded border border-slate-300 shrink-0">
                        {entryTestResult.durationMs}ms
                      </span>
                    )}
                  </div>

                  {/* Thumbnail Preview */}
                  {entryTestResult.imagePath && (
                    <div className="relative aspect-video rounded overflow-hidden border border-slate-800 bg-black group cursor-pointer"
                         onClick={() => setPreviewModalImg({ url: entryTestResult.imagePath!, title: 'Camera 1: Entry Snapshot Test' })}>
                      <img 
                        src={entryTestResult.imagePath} 
                        alt="Entry Camera Test" 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                        <Maximize2 className="w-4 h-4" /> Click to enlarge snapshot
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* ==================================================== */}
          {/* CAMERA 2: EXIT SCALE (DAHUA / USER CONFIGURED)     */}
          {/* ==================================================== */}
          <div className="border-2 border-slate-950 rounded-xl p-5 bg-white space-y-4 shadow-[2px_2px_0px_#000]">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
                <h3 className="font-mono font-black text-xs uppercase tracking-wider text-slate-900">
                  Camera 2: Exit Gate
                </h3>
              </div>
              
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.exitCamera.enabled}
                  disabled={!hasWritePrivilege || !settings.enabled}
                  onChange={e => updateExitCam({ enabled: e.target.checked })}
                  className="rounded border-slate-400 text-orange-600 focus:ring-orange-500 h-4 w-4"
                />
                <span>Enabled</span>
              </label>
            </div>

            {/* Presets Bar */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                Hardware Profile Preset
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Dahua', 'Hikvision', 'Custom'] as const).map(preset => (
                  <button
                    key={preset}
                    type="button"
                    disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                    onClick={() => handleApplyPreset('exit', preset)}
                    className={`py-1.5 px-2 text-xs font-bold font-mono rounded border transition-all ${
                      settings.exitCamera.cameraType === preset
                        ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    } disabled:opacity-50`}
                  >
                    {preset === 'Dahua' ? 'Dahua CGI' : preset === 'Hikvision' ? 'Hikvision ISAPI' : 'Custom'}
                  </button>
                ))}
              </div>
            </div>

            {/* IP Address and Port */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1">
                  <Globe className="w-3 h-3 text-slate-400" /> IP Address
                </label>
                <input
                  type="text"
                  value={settings.exitCamera.ipAddress}
                  disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                  onChange={e => updateExitCam({ ipAddress: e.target.value.trim() })}
                  placeholder="192.168.1.108"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                  Port
                </label>
                <input
                  type="number"
                  value={settings.exitCamera.port}
                  disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                  onChange={e => updateExitCam({ port: Number(e.target.value) || 80 })}
                  placeholder="80"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Credentials: Username & Password */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-400" /> Username
                </label>
                <input
                  type="text"
                  value={settings.exitCamera.username}
                  disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                  onChange={e => updateExitCam({ username: e.target.value })}
                  placeholder="admin"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center justify-between">
                  <span className="flex items-center gap-1"><Lock className="w-3 h-3 text-slate-400" /> Password</span>
                  <button
                    type="button"
                    onClick={() => setShowExitPass(!showExitPass)}
                    className="text-[10px] text-slate-500 hover:text-slate-900"
                  >
                    {showExitPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                </label>
                <div className="relative">
                  <input
                    type={showExitPass ? 'text' : 'password'}
                    value={settings.exitCamera.password}
                    disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                    onChange={e => updateExitCam({ password: e.target.value })}
                    placeholder="Danlesco123"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60 pr-8"
                  />
                </div>
              </div>
            </div>

            {/* Snapshot Path */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono">
                Snapshot Endpoint Path
              </label>
              <input
                type="text"
                value={settings.exitCamera.snapshotPath}
                disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                onChange={e => updateExitCam({ snapshotPath: e.target.value.trim() })}
                placeholder="/cgi-bin/snapshot.cgi"
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-mono text-xs font-bold focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
              />
            </div>

            {/* Full Snapshot URL (Read/Edit sync) */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center justify-between">
                <span>Complete Snapshot URL</span>
                <span className="text-[9px] text-slate-400 font-mono">Auto-generated or custom</span>
              </label>
              <input
                type="text"
                value={settings.exitCamera.fullUrl}
                disabled={!hasWritePrivilege || !settings.exitCamera.enabled}
                onChange={e => updateExitCam({ fullUrl: e.target.value.trim() }, false)}
                placeholder="http://admin:Danlesco123@192.168.1.108/cgi-bin/snapshot.cgi"
                className="w-full p-2 bg-slate-100 border border-slate-300 rounded font-mono text-[11px] text-slate-800 focus:border-slate-950 focus:bg-white outline-none disabled:opacity-60"
              />
            </div>

            {/* Test Connection Button & Preview Box */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={testingExit || !settings.exitCamera.enabled}
                  onClick={() => handleTestCamera('exit')}
                  className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-black rounded flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {testingExit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Connecting to Camera...
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      Test Camera 2 & Take Snapshot
                    </>
                  )}
                </button>
              </div>

              {/* Test Result Display */}
              {exitTestResult && (
                <div className={`p-3 rounded-lg border text-xs font-mono space-y-2 ${
                  exitTestResult.success 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-black">
                      {exitTestResult.success ? (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{exitTestResult.message}</span>
                    </div>
                    {exitTestResult.durationMs !== undefined && (
                      <span className="text-[10px] bg-white/80 px-1.5 py-0.5 rounded border border-slate-300 shrink-0">
                        {exitTestResult.durationMs}ms
                      </span>
                    )}
                  </div>

                  {/* Thumbnail Preview */}
                  {exitTestResult.imagePath && (
                    <div className="relative aspect-video rounded overflow-hidden border border-slate-800 bg-black group cursor-pointer"
                         onClick={() => setPreviewModalImg({ url: exitTestResult.imagePath!, title: 'Camera 2: Exit Snapshot Test' })}>
                      <img 
                        src={exitTestResult.imagePath} 
                        alt="Exit Camera Test" 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                        <Maximize2 className="w-4 h-4" /> Click to enlarge snapshot
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

        </div>

        {/* BOTTOM SAVE CONTROLS */}
        <div className="pt-4 border-t-2 border-slate-950 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-mono">
            {hasWritePrivilege ? (
              <span className="flex items-center gap-1.5 text-emerald-700">
                <ShieldCheck className="w-4 h-4" /> Administrator privileges confirmed. Camera routes customizable.
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-rose-600">
                <Lock className="w-4 h-4" /> Read-only mode. Requires Administrator privileges to save camera settings.
              </span>
            )}
          </div>

          {hasWritePrivilege && (
            <button
              type="submit"
              disabled={saving}
              className="bento-btn-primary px-6 py-3 text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Saving Camera Configs...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Save CCTV Configurations
                </>
              )}
            </button>
          )}
        </div>

      </form>

      {/* FULL-SIZE IMAGE PREVIEW MODAL */}
      {previewModalImg && (
        <div 
          className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewModalImg(null)}
        >
          <div 
            className="bg-slate-950 border-2 border-slate-700 rounded-xl overflow-hidden max-w-4xl w-full shadow-2xl space-y-3 p-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h4 className="text-sm font-mono font-black text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-orange-400" />
                {previewModalImg.title}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewModalImg(null)}
                className="text-slate-400 hover:text-white text-xs font-mono font-bold px-2 py-1 bg-slate-900 rounded border border-slate-700"
              >
                Close (ESC)
              </button>
            </div>
            <div className="aspect-video w-full bg-black rounded overflow-hidden flex items-center justify-center">
              <img 
                src={previewModalImg.url} 
                alt="Enlarged Snapshot" 
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>Path: {previewModalImg.url}</span>
              <span className="text-emerald-400 font-bold">Image Verified & Stored in Local System</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
