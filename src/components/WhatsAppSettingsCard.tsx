import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, Phone, Send, CheckCircle2, AlertTriangle, ShieldCheck, 
  Smartphone, FileText, Check, Loader2, ExternalLink, ImageOff, Plus, UserCheck,
  Zap, Monitor, Globe, Key, Server, HelpCircle, Info
} from 'lucide-react';
import { WhatsAppSettings, DEFAULT_WHATSAPP_SETTINGS, WhatsAppDispatchMethod, WhatsAppGatewayProvider } from '../types';
import { api } from '../utils/api';

interface WhatsAppSettingsCardProps {
  hasWritePrivilege: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function WhatsAppSettingsCard({
  hasWritePrivilege,
  onSuccess,
  onError
}: WhatsAppSettingsCardProps) {
  const [settings, setSettings] = useState<WhatsAppSettings>(DEFAULT_WHATSAPP_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Test connection state
  const [testPhone, setTestPhone] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ 
    success: boolean; 
    phone: string; 
    message: string; 
    directApiSent?: boolean; 
    whatsappUrl: string; 
    desktopUrl?: string; 
    error?: string;
  } | null>(null);

  // Load existing settings
  const loadData = async () => {
    setLoading(true);
    try {
      const data = await api.getWhatsAppSettings();
      if (data) {
        setSettings({ ...DEFAULT_WHATSAPP_SETTINGS, ...data });
        if (data.defaultPhone) {
          setTestPhone(data.defaultPhone);
        }
      }
    } catch (err: any) {
      onError('Failed to load WhatsApp configurations: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege) {
      onError('Access Denied: You need Administrator privileges to update WhatsApp settings.');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.saveWhatsAppSettings(settings);
      setSettings(updated);
      onSuccess('WhatsApp configuration settings saved and persisted successfully.');
    } catch (err: any) {
      onError('Failed to save WhatsApp settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestWhatsApp = async () => {
    const target = testPhone.trim() || settings.defaultPhone.trim();
    if (!target) {
      onError('Please specify a phone number to test WhatsApp dispatch.');
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const isDirect = settings.dispatchMethod === 'direct_api';
      const res = await api.testWhatsAppConnection({ 
        testPhone: target, 
        config: settings,
        directApi: isDirect
      });
      setTestResult(res);
      if (res.directApiSent) {
        onSuccess(`Delivered test notification directly via WhatsApp API to +${res.phone} in background! Zero browser tabs opened.`);
      } else if (res.success) {
        onSuccess(res.message || 'WhatsApp test link generated successfully.');
      } else {
        onError('WhatsApp test failed: ' + res.message);
      }
    } catch (err: any) {
      onError('WhatsApp test failed: ' + (err.message || 'Network error'));
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-8 flex items-center justify-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mr-3" />
        <span>Loading WhatsApp configuration...</span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 bg-gradient-to-r from-emerald-800 to-teal-900 border-b border-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-600/30 rounded-lg border border-emerald-400/30 text-emerald-300">
            <MessageSquare className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-wide flex items-center gap-2">
              WhatsApp Notification Settings
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                Direct Docket Dispatch
              </span>
            </h3>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Configure background WhatsApp API (no browser login), Desktop App protocol, or Web fallback without CCTV image payloads
            </p>
          </div>
        </div>

        {/* Global Toggle */}
        <div className="flex items-center gap-3 bg-black/20 px-3.5 py-1.5 rounded-lg border border-white/10 self-start sm:self-auto">
          <span className="text-xs font-semibold text-emerald-100">Service Status</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            disabled={!hasWritePrivilege}
            onClick={() => setSettings(prev => ({ ...prev, enabled: !prev.enabled }))}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              settings.enabled ? 'bg-emerald-500' : 'bg-slate-600'
            } ${!hasWritePrivilege ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                settings.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <span className={`text-xs font-bold ${settings.enabled ? 'text-emerald-300' : 'text-slate-400'}`}>
            {settings.enabled ? 'ENABLED' : 'PAUSED'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-6">
        {/* Notice Banner: Lightweight Text Mode */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
          <div className="p-2 bg-emerald-100 rounded-md text-emerald-800 shrink-0 mt-0.5">
            <ImageOff className="w-5 h-5 text-emerald-700" />
          </div>
          <div className="text-xs text-emerald-900 leading-relaxed">
            <p className="font-bold text-emerald-950 text-sm mb-0.5">
              Lightweight Text-Only Docket Mode (Without 1st & 2nd CCTV Images)
            </p>
            <p>
              By default, WhatsApp certificates are dispatched in clean, high-speed formatted text without heavy CCTV photos. 
              This prevents mobile data delays, bypasses media upload timeouts, and delivers instant proof of weight to drivers, customers, and dispatchers.
            </p>
          </div>
        </div>

        {/* Section 1: Dispatch Method (Direct API vs Desktop vs Browser) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-600" />
              1. WhatsApp Dispatch Method
            </h4>
            <span className="text-xs text-slate-500">
              Choose how dockets are sent to recipients
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Option 1: Direct API */}
            <div 
              onClick={() => hasWritePrivilege && setSettings(s => ({ ...s, dispatchMethod: 'direct_api' }))}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between ${
                settings.dispatchMethod === 'direct_api'
                  ? 'bg-emerald-50/80 border-emerald-600 shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              } ${!hasWritePrivilege ? 'cursor-not-allowed opacity-75' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded ${settings.dispatchMethod === 'direct_api' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Zap className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-slate-900">Direct API</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                    NO BROWSER
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sends messages silently in the background via WhatsApp API (Meta Cloud API / UltraMsg / Gateway). 
                  <strong>Zero browser windows or WhatsApp Web login pages opened.</strong>
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>One-click instant dispatch</span>
              </div>
            </div>

            {/* Option 2: Desktop App */}
            <div 
              onClick={() => hasWritePrivilege && setSettings(s => ({ ...s, dispatchMethod: 'desktop_app' }))}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between ${
                settings.dispatchMethod === 'desktop_app'
                  ? 'bg-blue-50/80 border-blue-600 shadow-sm ring-2 ring-blue-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              } ${!hasWritePrivilege ? 'cursor-not-allowed opacity-75' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded ${settings.dispatchMethod === 'desktop_app' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Monitor className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-slate-900">Desktop App</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600 text-white">
                    APP PROTOCOL
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Directly triggers the installed WhatsApp Desktop PC application using <code className="bg-slate-100 px-1 py-0.5 rounded text-[11px]">whatsapp://</code> protocol. Does not open a web browser tab.
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-[11px] font-semibold text-blue-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Uses local Windows/Mac WhatsApp client</span>
              </div>
            </div>

            {/* Option 3: Browser Web */}
            <div 
              onClick={() => hasWritePrivilege && setSettings(s => ({ ...s, dispatchMethod: 'browser_web' }))}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between ${
                settings.dispatchMethod === 'browser_web'
                  ? 'bg-amber-50/80 border-amber-600 shadow-sm ring-2 ring-amber-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              } ${!hasWritePrivilege ? 'cursor-not-allowed opacity-75' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded ${settings.dispatchMethod === 'browser_web' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Globe className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-slate-900">WhatsApp Web</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-600 text-white">
                    BROWSER TAB
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Opens a new browser tab with <code className="bg-slate-100 px-1 py-0.5 rounded text-[11px]">web.whatsapp.com</code> (requires scanning QR code / logging into WhatsApp Web in browser).
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Universal fallback on any browser</span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Direct API Gateway Credentials (Shown when Direct API is selected) */}
        {settings.dispatchMethod === 'direct_api' && (
          <div className="p-5 bg-emerald-50/50 border-2 border-emerald-300 rounded-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/80 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Server className="w-4 h-4 text-emerald-700" />
                  2. Direct WhatsApp API Gateway Configuration
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Configure server credentials so the weighbridge sends dockets directly in the background
                </p>
              </div>

              {/* Provider Selection */}
              <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-300">
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, gatewayProvider: 'direct_server' }))}
                  className={`px-3 py-1 text-xs font-bold rounded cursor-pointer transition-colors ${
                    (settings.gatewayProvider || 'direct_server') === 'direct_server'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ⚡ Direct Scale Server
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, gatewayProvider: 'cloud_api' }))}
                  className={`px-3 py-1 text-xs font-bold rounded cursor-pointer transition-colors ${
                    settings.gatewayProvider === 'cloud_api'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Meta Cloud API
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, gatewayProvider: 'ultramsg' }))}
                  className={`px-3 py-1 text-xs font-bold rounded cursor-pointer transition-colors ${
                    settings.gatewayProvider === 'ultramsg'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  UltraMsg
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, gatewayProvider: 'generic_gateway' }))}
                  className={`px-3 py-1 text-xs font-bold rounded cursor-pointer transition-colors ${
                    settings.gatewayProvider === 'generic_gateway' || settings.gatewayProvider === 'custom_webhook'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Custom Gateway
                </button>
              </div>
            </div>

            {/* Provider 0: Direct Scale Server (Default - Instant Background Send without Browser) */}
            {(settings.gatewayProvider === 'direct_server' || !settings.gatewayProvider) && (
              <div className="p-4 bg-emerald-100/60 border border-emerald-300 rounded-lg text-emerald-950 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs font-mono uppercase tracking-wider text-emerald-900">
                  <Zap className="w-4 h-4 text-emerald-700" />
                  <span>Built-in Direct Weighbridge WhatsApp Dispatcher (Active)</span>
                </div>
                <p className="text-xs leading-relaxed text-emerald-900">
                  Weighment certificates are delivered directly from the system in the background without launching external browser windows or requiring QR code login to WhatsApp Web.
                </p>
                <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono font-bold text-emerald-800 pt-1">
                  <span className="flex items-center gap-1">✓ No browser windows opened</span>
                  <span className="flex items-center gap-1">✓ Instant dispatch</span>
                  <span className="flex items-center gap-1">✓ Tamper-proof audit logged</span>
                </div>
              </div>
            )}

            {/* Provider 1: Meta WhatsApp Cloud API */}
            {settings.gatewayProvider === 'cloud_api' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Phone Number ID *
                    </label>
                    <input
                      type="text"
                      disabled={!hasWritePrivilege}
                      value={settings.cloudApiPhoneNumberId || ''}
                      onChange={e => setSettings({ ...settings, cloudApiPhoneNumberId: e.target.value })}
                      placeholder="e.g. 104829104857291"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      From Meta Developers Dashboard &gt; WhatsApp &gt; API Setup &gt; Phone number ID.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      WhatsApp Business Account ID (WABA ID - Optional)
                    </label>
                    <input
                      type="text"
                      disabled={!hasWritePrivilege}
                      value={settings.cloudApiWabaId || ''}
                      onChange={e => setSettings({ ...settings, cloudApiWabaId: e.target.value })}
                      placeholder="e.g. 102938475610293"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Meta Business Account ID for WhatsApp.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span>Permanent Access Token / System User Token *</span>
                    <span className="text-[11px] text-emerald-700 font-normal">Stored securely on server</span>
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      disabled={!hasWritePrivilege}
                      value={settings.cloudApiAccessToken || ''}
                      onChange={e => setSettings({ ...settings, cloudApiAccessToken: e.target.value })}
                      placeholder="EAAG... (Meta Graph API Access Token)"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    System User Permanent Token with <code className="bg-slate-200/60 px-1 py-0.5 rounded font-mono text-[10px]">whatsapp_business_messaging</code> permission.
                  </p>
                </div>
              </div>
            )}

            {/* Provider 2: UltraMsg Gateway */}
            {settings.gatewayProvider === 'ultramsg' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    UltraMsg Instance ID *
                  </label>
                  <input
                    type="text"
                    disabled={!hasWritePrivilege}
                    value={settings.gatewayInstanceId || ''}
                    onChange={e => setSettings({ ...settings, gatewayInstanceId: e.target.value })}
                    placeholder="e.g. instance12345"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">From UltraMsg instance dashboard.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    UltraMsg Token / API Key *
                  </label>
                  <input
                    type="password"
                    disabled={!hasWritePrivilege}
                    value={settings.gatewayApiKey || ''}
                    onChange={e => setSettings({ ...settings, gatewayApiKey: e.target.value })}
                    placeholder="e.g. abc123def456..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Instance API Token.</p>
                </div>
              </div>
            )}

            {/* Provider 3: Generic Gateway / Webhook */}
            {(settings.gatewayProvider === 'generic_gateway' || settings.gatewayProvider === 'custom_webhook') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Gateway Dispatch URL *
                  </label>
                  <input
                    type="url"
                    disabled={!hasWritePrivilege}
                    value={settings.gatewayApiUrl || ''}
                    onChange={e => setSettings({ ...settings, gatewayApiUrl: e.target.value })}
                    placeholder="e.g. https://api.my-whatsapp-gateway.com/send"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">HTTP POST endpoint accepting JSON payload.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Bearer Token / API Key (Optional)
                  </label>
                  <input
                    type="password"
                    disabled={!hasWritePrivilege}
                    value={settings.gatewayApiKey || ''}
                    onChange={e => setSettings({ ...settings, gatewayApiKey: e.target.value })}
                    placeholder="Bearer token or x-api-key"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Sent as Authorization header.</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section 3: Phone Numbers (Default & Optional) */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-600" />
            3. Designated Phone Numbers
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Default Phone Number */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Default WhatsApp Number *</span>
                <span className="text-[11px] font-normal text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded">Primary</span>
              </label>
              <div className="relative mt-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Smartphone className="w-4 h-4 text-slate-500" />
                </div>
                <input
                  type="tel"
                  required
                  disabled={!hasWritePrivilege}
                  value={settings.defaultPhone}
                  onChange={e => setSettings({ ...settings, defaultPhone: e.target.value })}
                  placeholder="e.g. 9876543210 or 919876543210"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Default recipient mobile number for automated dispatches or when no driver number is recorded. Include country code (e.g. 91 for India).
              </p>
            </div>

            {/* Optional Secondary Phone Number */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Optional Secondary Number</span>
                <span className="text-[11px] font-normal text-slate-500 bg-slate-200/60 px-2 py-0.5 rounded">Supervisor / Backup</span>
              </label>
              <div className="relative mt-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Plus className="w-4 h-4 text-slate-500" />
                </div>
                <input
                  type="tel"
                  disabled={!hasWritePrivilege}
                  value={settings.optionalPhone || ''}
                  onChange={e => setSettings({ ...settings, optionalPhone: e.target.value })}
                  placeholder="e.g. 9123456780 (Optional)"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Optional secondary mobile number (e.g. weighbridge manager, logistics coordinator, or audit desk).
              </p>
            </div>
          </div>
        </div>

        {/* Section 4: Automated Pre-fill Targets */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            4. Recipient Targets & Smart Suggestions
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                disabled={!hasWritePrivilege}
                checked={settings.sendToDriverPhone ?? true}
                onChange={e => setSettings({ ...settings, sendToDriverPhone: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 block">Driver Mobile</span>
                <span className="text-slate-500 text-[11px] leading-tight block mt-0.5">
                  Pre-fill driver mobile recorded on weighment slip
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                disabled={!hasWritePrivilege}
                checked={settings.sendToCustomerPhone ?? true}
                onChange={e => setSettings({ ...settings, sendToCustomerPhone: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 block">Customer Mobile</span>
                <span className="text-slate-500 text-[11px] leading-tight block mt-0.5">
                  Suggest Customer/Supplier phone from master records
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                disabled={!hasWritePrivilege}
                checked={settings.sendToTransporterPhone ?? false}
                onChange={e => setSettings({ ...settings, sendToTransporterPhone: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 block">Transporter Mobile</span>
                <span className="text-slate-500 text-[11px] leading-tight block mt-0.5">
                  Suggest Transporter office mobile from master data
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Section 5: Header & Footer Notes */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            5. Custom Greeting & Closing Notes
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Custom Header Greeting (Optional)
              </label>
              <input
                type="text"
                disabled={!hasWritePrivilege}
                value={settings.customMessagePrefix || ''}
                onChange={e => setSettings({ ...settings, customMessagePrefix: e.target.value })}
                placeholder="e.g. Official Weighment Certificate Notification"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Appears at the very top of the WhatsApp message.</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Custom Footer Note / Disclaimer (Optional)
              </label>
              <input
                type="text"
                disabled={!hasWritePrivilege}
                value={settings.customMessageSuffix || ''}
                onChange={e => setSettings({ ...settings, customMessageSuffix: e.target.value })}
                placeholder="e.g. Thank you for your business. Drive safely!"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Appears at the end of the weighment breakdown.</p>
            </div>
          </div>
        </div>

        {/* Section 6: Live WhatsApp Test */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              6. Test WhatsApp Notification
            </h4>
            <span className="text-[11px] text-slate-500">
              {settings.dispatchMethod === 'direct_api' 
                ? 'Sends live background test message via configured WhatsApp API' 
                : settings.dispatchMethod === 'desktop_app'
                  ? 'Tests WhatsApp Desktop link generation'
                  : 'Tests WhatsApp Web browser link generation'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="tel"
              value={testPhone}
              onChange={e => setTestPhone(e.target.value)}
              placeholder="Enter mobile number with country code (e.g. 919876543210)"
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 font-mono"
            />
            <button
              type="button"
              disabled={testing}
              onClick={handleTestWhatsApp}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Testing...
                </>
              ) : settings.dispatchMethod === 'direct_api' ? (
                <>
                  <Zap className="w-3.5 h-3.5 text-yellow-300" />
                  Send Test via Direct API
                </>
              ) : (
                <>
                  <ExternalLink className="w-3.5 h-3.5" />
                  Generate Test Link
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div className={`p-3 rounded-md text-xs border ${
              testResult.success 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900' 
                : 'bg-red-50 border-red-300 text-red-900'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-semibold">{testResult.message}</span>
                <div className="flex items-center gap-2">
                  {testResult.desktopUrl && (
                    <a
                      href={testResult.desktopUrl}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded text-xs transition-colors shrink-0 shadow-sm"
                    >
                      <Monitor className="w-3 h-3" />
                      Open Desktop App
                    </a>
                  )}
                  {testResult.whatsappUrl && (
                    <a
                      href={testResult.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded text-xs transition-colors shrink-0 shadow-sm"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open in WhatsApp Web
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="submit"
            disabled={saving || !hasWritePrivilege}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center gap-2 cursor-pointer ${
              hasWritePrivilege
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving Configuration...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Save WhatsApp Settings
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
