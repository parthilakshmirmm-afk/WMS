import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, Phone, Send, CheckCircle2, AlertTriangle, ShieldCheck, 
  Smartphone, FileText, Check, Loader2, ExternalLink, ImageOff, Plus, UserCheck
} from 'lucide-react';
import { WhatsAppSettings, DEFAULT_WHATSAPP_SETTINGS } from '../types';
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
  const [testResult, setTestResult] = useState<{ success: boolean; phone: string; message: string; whatsappUrl: string } | null>(null);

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
      const res = await api.testWhatsAppConnection({ testPhone: target, config: settings });
      setTestResult(res);
      if (res.success) {
        onSuccess('WhatsApp test link generated successfully.');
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
              Configure default & optional phone numbers and automated docket templates without CCTV image payloads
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
        {/* Notice Banner: No CCTV Images payload */}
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

        {/* Section 1: Phone Numbers (Default & Optional) */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-600" />
            1. Designated Phone Numbers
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
                Default recipient mobile number for automated dispatches or when no driver number is recorded. Include country code if applicable.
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

        {/* Section 2: Automated Pre-fill Targets */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            2. Recipient Targets & Smart Suggestions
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

        {/* Section 3: Header & Footer Notes */}
        <div>
          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            3. Custom Greeting & Closing Notes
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

        {/* Section 4: Live WhatsApp Test Link Generator */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              Test WhatsApp Integration
            </h4>
            <span className="text-[11px] text-slate-500">
              Generates a verified WhatsApp Web & Mobile dispatch link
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
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating...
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
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{testResult.message}</span>
                {testResult.whatsappUrl && (
                  <a
                    href={testResult.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded text-xs transition-colors shrink-0 shadow-sm"
                  >
                    Open in WhatsApp
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="submit"
            disabled={saving || !hasWritePrivilege}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center gap-2 ${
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
