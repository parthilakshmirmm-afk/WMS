import React, { useState, useEffect } from 'react';
import { 
  Mail, Send, CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck, 
  Server, Key, Eye, EyeOff, Radio, Building2, User, FileText, Check, Clock, HelpCircle, Loader2, ExternalLink
} from 'lucide-react';
import { EmailSettings, EmailDispatchLog, DEFAULT_EMAIL_SETTINGS } from '../types';
import { api } from '../utils/api';

interface EmailSettingsCardProps {
  hasWritePrivilege: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function EmailSettingsCard({
  hasWritePrivilege,
  onSuccess,
  onError
}: EmailSettingsCardProps) {
  const [settings, setSettings] = useState<EmailSettings>(DEFAULT_EMAIL_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Test connection state
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; status: string } | null>(null);

  // Logs state
  const [logs, setLogs] = useState<EmailDispatchLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Load existing settings
  const loadData = async () => {
    setLoading(true);
    try {
      const [emailData, logsData] = await Promise.all([
        api.getEmailSettings(),
        api.getEmailLogs()
      ]);
      if (emailData) {
        setSettings({ ...DEFAULT_EMAIL_SETTINGS, ...emailData });
        if (emailData.defaultEmail) {
          setTestEmail(emailData.defaultEmail.split(',')[0].trim());
        }
      }
      if (logsData) {
        setLogs(logsData);
      }
    } catch (err: any) {
      onError('Failed to load email configurations: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const refreshLogs = async () => {
    setLoadingLogs(true);
    try {
      const data = await api.getEmailLogs();
      setLogs(data || []);
    } catch (err) {
      console.warn('Failed to refresh email logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWritePrivilege) {
      onError('Access Denied: You need Administrator privileges to update email settings.');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.saveEmailSettings(settings);
      setSettings(updated);
      onSuccess('Email notification settings saved successfully.');
    } catch (err: any) {
      onError('Failed to save email settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      onError('Please provide a valid email address to test the connection.');
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testEmailConnection({
        testEmail,
        config: settings
      });
      setTestResult(res);
      if (res.success) {
        onSuccess(`Test verified: ${res.message}`);
        refreshLogs();
      } else {
        onError(`Test failed: ${res.message}`);
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'SMTP Connection failed',
        status: 'failed'
      });
      onError('SMTP Ping Error: ' + err.message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bento-card bg-white p-6 space-y-6 lg:col-span-2 border-2 border-slate-950 shadow-[4px_4px_0px_#000] rounded-2xl">
      {/* Header Banner */}
      <div className="border-b-2 border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-orange-100 border-2 border-slate-950 rounded-xl shadow-[2px_2px_0px_#000]">
            <Mail className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 uppercase tracking-wider font-mono flex items-center gap-2">
              Email Notifications & Dispatch Settings
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Automated weighment ticket dispatch, customer master email delivery, and manual report notifications
            </p>
          </div>
        </div>

        {/* Master Enabled / Disabled Badge */}
        <div className="flex items-center gap-2">
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              checked={settings.enabled}
              onChange={(e) => setSettings(prev => ({ ...prev, enabled: e.target.checked }))}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600 border-2 border-slate-950"></div>
          </label>
          <span className={`text-xs font-mono font-black uppercase px-2 py-1 rounded border-2 border-slate-950 shadow-[1px_1px_0px_#000] ${
            settings.enabled ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-600'
          }`}>
            {settings.enabled ? 'Service Enabled' : 'Service Paused'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Section 1: Dispatch Mode Selection */}
        <div className="space-y-3">
          <label className="text-xs font-mono font-black uppercase text-slate-900 flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-orange-500" /> Dispatch Mode Configuration
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Automatic Mode Card */}
            <div 
              onClick={() => setSettings(prev => ({ ...prev, dispatchMode: 'automatic' }))}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                settings.dispatchMode === 'automatic'
                  ? 'border-orange-500 bg-orange-50/50 shadow-[3px_3px_0px_#EA580C]'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    settings.dispatchMode === 'automatic' ? 'border-orange-600 bg-orange-600' : 'border-slate-400'
                  }`}>
                    {settings.dispatchMode === 'automatic' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className="font-mono font-black text-xs uppercase text-slate-900">
                    ⚡ Automatic Mode
                  </span>
                </div>
                <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                  Recommended
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pl-6">
                Whenever a transaction is completed (second weight or single weighment), the system immediately compiles and sends the official PDF-styled docket to the recipient(s). Manual dispatch remains available on demand.
              </p>
            </div>

            {/* Manual Mode Card */}
            <div 
              onClick={() => setSettings(prev => ({ ...prev, dispatchMode: 'manual' }))}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                settings.dispatchMode === 'manual'
                  ? 'border-orange-500 bg-orange-50/50 shadow-[3px_3px_0px_#EA580C]'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    settings.dispatchMode === 'manual' ? 'border-orange-600 bg-orange-600' : 'border-slate-400'
                  }`}>
                    {settings.dispatchMode === 'manual' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className="font-mono font-black text-xs uppercase text-slate-900">
                    ✋ Manual Mode Only
                  </span>
                </div>
                <span className="text-[10px] font-mono bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">
                  Operator Triggered
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pl-6">
                No emails are sent in the background automatically. Scale operators or supervisors manually trigger the email dialog from the transaction print slip, history view, or daily reports screen.
              </p>
            </div>
          </div>
        </div>

        {/* Section 2: Recipient Routing Options */}
        <div className="bg-slate-50 p-4 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000] space-y-4">
          <h3 className="text-xs font-mono font-black uppercase text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-orange-500" /> Recipient Routing Configuration
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Default Email Address */}
            <div className="space-y-1 md:col-span-2">
              <label className="block text-xs font-mono font-bold text-slate-800 uppercase">
                Default Plant / Headquarters Email ID <span className="text-rose-500">*</span>
              </label>
              <input 
                type="text"
                value={settings.defaultEmail}
                onChange={(e) => setSettings(prev => ({ ...prev, defaultEmail: e.target.value }))}
                placeholder="dispatch@dgminerals.com, plant.audit@dgcorp.com"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
                required
              />
              <p className="text-[10px] text-slate-500 font-mono">
                All completed transactions are sent to this address. Multiple email addresses can be entered separated by commas.
              </p>
            </div>

            {/* Send to Company Master Email Option */}
            <div className="md:col-span-2 p-3 bg-white border-2 border-slate-200 rounded-lg flex items-start gap-3">
              <input 
                type="checkbox"
                id="sendToCompanyEmail"
                checked={settings.sendToCompanyEmail}
                onChange={(e) => setSettings(prev => ({ ...prev, sendToCompanyEmail: e.target.checked }))}
                className="w-4 h-4 mt-0.5 rounded border-2 border-slate-950 text-orange-600 focus:ring-orange-500 cursor-pointer"
              />
              <label htmlFor="sendToCompanyEmail" className="text-xs text-slate-800 cursor-pointer space-y-0.5">
                <span className="font-bold text-slate-950 block">
                  Optionally Send to Company / Customer Email from Master Entries
                </span>
                <span className="text-slate-500 text-[11px] block">
                  When enabled, the system automatically checks if the customer/supplier selected on the ticket has an email registered in <strong>Company Master entries</strong>, and includes them as a recipient on completion.
                </span>
              </label>
            </div>

            {/* Email Subject Template */}
            <div className="space-y-1 md:col-span-2">
              <label className="block text-xs font-mono font-bold text-slate-800 uppercase">
                Email Subject Template
              </label>
              <input 
                type="text"
                value={settings.subjectTemplate}
                onChange={(e) => setSettings(prev => ({ ...prev, subjectTemplate: e.target.value }))}
                placeholder="Weighment Certificate Docket #{transactionNo} - {vehicleNumber}"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
              <p className="text-[10px] text-slate-500 font-mono">
                Supported tags: {'{transactionNo}'}, {'{vehicleNumber}'}, {'{customerName}'}
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: SMTP Server Connection Parameters */}
        <div className="bg-slate-50 p-4 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-black uppercase text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-orange-500" /> SMTP Gateway & Mail Server Parameters
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">Presets:</span>
              <button
                type="button"
                onClick={() => setSettings(prev => ({
                  ...prev,
                  smtpHost: 'smtp.gmail.com',
                  smtpPort: 587,
                  smtpSecure: false,
                  senderName: prev.senderName || 'Weighbridge Automated Dispatch'
                }))}
                className="px-2 py-0.5 bg-white hover:bg-orange-50 text-slate-800 text-[10px] font-mono font-bold rounded border border-slate-300 hover:border-orange-500 transition-colors cursor-pointer"
              >
                Gmail
              </button>
              <button
                type="button"
                onClick={() => setSettings(prev => ({
                  ...prev,
                  smtpHost: 'smtp.office365.com',
                  smtpPort: 587,
                  smtpSecure: false,
                  senderName: prev.senderName || 'Weighbridge Automated Dispatch'
                }))}
                className="px-2 py-0.5 bg-white hover:bg-orange-50 text-slate-800 text-[10px] font-mono font-bold rounded border border-slate-300 hover:border-orange-500 transition-colors cursor-pointer"
              >
                Office 365
              </button>
            </div>
          </div>

          {/* Dedicated Google / Gmail App Password Notice */}
          <div className="p-3 bg-amber-50/90 border-2 border-amber-300 rounded-lg text-xs text-amber-950 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-mono font-bold text-[11px] text-amber-900 uppercase">
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span>Using Gmail / Google Workspace? (App Password Required)</span>
              </div>
              <a 
                href="https://myaccount.google.com/apppasswords" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-blue-700 hover:underline hover:text-blue-900 bg-white px-2 py-0.5 rounded border border-amber-200"
              >
                Generate App Password <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-amber-900 leading-relaxed font-sans">
              Google does not allow your normal account login password for automated SMTP. You must use a 16-character <strong>App Password</strong>:
            </p>
            <ol className="list-decimal list-inside text-[11px] text-amber-950 space-y-0.5 font-mono">
              <li>Enable <strong>2-Step Verification</strong> on your Google Account (<a href="https://myaccount.google.com/security" target="_blank" rel="noreferrer" className="underline text-blue-700">security settings</a>).</li>
              <li>Open <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="underline text-blue-700 font-bold">myaccount.google.com/apppasswords</a>.</li>
              <li>Under app name, type <strong>Weighbridge</strong> and click <strong>Create</strong>.</li>
              <li>Copy the 16-letter code (e.g., <code className="bg-white px-1.5 py-0.5 rounded border border-amber-300 font-bold text-slate-900">abcd efgh ijkl mnop</code>) and paste it into <strong>SMTP Password</strong> below.</li>
            </ol>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* SMTP Host */}
            <div className="space-y-1">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                SMTP Server Host
              </label>
              <input 
                type="text"
                value={settings.smtpHost}
                onChange={(e) => setSettings(prev => ({ ...prev, smtpHost: e.target.value }))}
                placeholder="smtp.gmail.com"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
            </div>

            {/* SMTP Port */}
            <div className="space-y-1">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                SMTP Port
              </label>
              <input 
                type="number"
                value={settings.smtpPort}
                onChange={(e) => setSettings(prev => ({ ...prev, smtpPort: parseInt(e.target.value) || 587 }))}
                placeholder="587"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
            </div>

            {/* SSL / TLS Checkbox */}
            <div className="space-y-1 flex flex-col justify-end">
              <label className="flex items-center gap-2 p-2 bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] cursor-pointer">
                <input 
                  type="checkbox"
                  checked={settings.smtpSecure}
                  onChange={(e) => setSettings(prev => ({ ...prev, smtpSecure: e.target.checked }))}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                />
                <span className="font-mono font-bold text-[11px] text-slate-900">
                  Use SSL (Port 465)
                </span>
              </label>
            </div>

            {/* Sender Name */}
            <div className="space-y-1">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                Sender Display Name
              </label>
              <input 
                type="text"
                value={settings.senderName}
                onChange={(e) => setSettings(prev => ({ ...prev, senderName: e.target.value }))}
                placeholder="Weighbridge Gate No. 1"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-sans"
              />
            </div>

            {/* Sender Email */}
            <div className="space-y-1">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                Sender From Email
              </label>
              <input 
                type="email"
                value={settings.senderEmail}
                onChange={(e) => setSettings(prev => ({ ...prev, senderEmail: e.target.value }))}
                placeholder="weighbridge@plant.com"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
            </div>

            {/* SMTP Username */}
            <div className="space-y-1">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                SMTP Username
              </label>
              <input 
                type="text"
                value={settings.smtpUser}
                onChange={(e) => setSettings(prev => ({ ...prev, smtpUser: e.target.value }))}
                placeholder="username or email"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
            </div>

            {/* SMTP Password */}
            <div className="space-y-1 md:col-span-3">
              <label className="block font-mono font-bold text-slate-800 uppercase text-[11px]">
                SMTP Password / App Specific Password
              </label>
              <div className="relative">
                <input 
                  type={showPassword ? 'text' : 'password'}
                  value={settings.smtpPassword || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, smtpPassword: e.target.value }))}
                  placeholder="Enter SMTP password or app password"
                  className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 font-mono">
                Note: In preview environments without an external SMTP server, emails run in high-fidelity simulated mode and log every dispatch with full diagnostic payloads.
              </p>
            </div>
          </div>

          {/* Test Email Connection Sub-card */}
          <div className="p-3 bg-white border-2 border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[240px]">
              <span className="text-[11px] font-mono font-black uppercase text-slate-900 block">
                Test Connection & Send Test Ping
              </span>
              <input 
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Enter test recipient email address"
                className="w-full mt-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded font-mono"
              />
            </div>

            <button 
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-mono font-bold rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_#000] flex items-center gap-2 cursor-pointer disabled:opacity-50 mt-4 sm:mt-0"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Test Email</span>
                </>
              )}
            </button>
          </div>

          {/* Test result display */}
          {testResult && (
            <div className={`p-4 rounded-xl border-2 text-xs font-mono space-y-2 ${
              testResult.success 
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-[2px_2px_0px_#10B981]' 
                : 'bg-rose-50 border-rose-500 text-rose-950 shadow-[2px_2px_0px_#EF4444]'
            }`}>
              <div className="flex items-center gap-2 font-black">
                {testResult.success ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertTriangle className="w-5 h-5 text-rose-600" />}
                <span className="uppercase text-sm">Status: {testResult.status.toUpperCase()}</span>
              </div>
              <p className="leading-relaxed">{testResult.message}</p>

              {/* Specific Google / Gmail Resolution Card */}
              {(testResult.isGoogleAppPasswordRequired || testResult.message?.includes('App Password') || testResult.message?.includes('534')) && (
                <div className="mt-3 p-3 bg-white border-2 border-amber-400 rounded-lg text-amber-950 font-sans space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-xs uppercase text-amber-900 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-amber-600" /> Resolution: Generate a 16-character App Password
                    </span>
                    <a 
                      href="https://myaccount.google.com/apppasswords" 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-mono font-black rounded border border-slate-950 shadow-[1px_1px_0px_#000] flex items-center gap-1"
                    >
                      Open Google App Passwords <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <p className="text-xs text-slate-700">
                    Your personal Google password cannot be used directly with SMTP when 2-Step Verification is active. Follow these quick steps:
                  </p>
                  <ol className="list-decimal list-inside text-xs text-slate-800 space-y-1 font-mono">
                    <li>Click the button above to go to <strong>Google App Passwords</strong>.</li>
                    <li>Type an app name like <strong>Weighbridge</strong> and click <strong>Create</strong>.</li>
                    <li>Copy the 16-character password provided by Google (without spaces).</li>
                    <li>Paste that 16-letter code into the <strong>SMTP Password</strong> field above and click <strong>Save Configurations</strong>.</li>
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Button: Save Settings */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button 
            type="submit"
            disabled={saving || !hasWritePrivilege}
            className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-mono font-black text-xs uppercase tracking-wider rounded-lg border-2 border-slate-950 shadow-[3px_3px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Configurations...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save Email Settings</span>
              </>
            )}
          </button>
        </div>

      </form>

      {/* Section 4: Email Dispatch Audit Logs */}
      <div className="border-t-2 border-slate-200 pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600" />
            <h3 className="text-xs font-mono font-black uppercase text-slate-900">
              Recent Email Dispatch Activity ({logs.length})
            </h3>
          </div>
          <button 
            type="button"
            onClick={refreshLogs}
            disabled={loadingLogs}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-bold text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {logs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 font-mono bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl">
            No email dispatches recorded yet. Complete a weighment or use the Manual Email action to dispatch dockets.
          </div>
        ) : (
          <div className="overflow-x-auto border-2 border-slate-950 rounded-xl shadow-[2px_2px_0px_#000]">
            <table className="w-full text-left text-xs border-collapse bg-white font-sans">
              <thead className="bg-slate-950 text-white font-mono uppercase text-[10px]">
                <tr>
                  <th className="p-2.5">Time</th>
                  <th className="p-2.5">Ticket #</th>
                  <th className="p-2.5">Vehicle</th>
                  <th className="p-2.5">Recipients</th>
                  <th className="p-2.5">Mode</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {logs.slice(0, 10).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 font-mono">
                    <td className="p-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="p-2.5 font-bold text-slate-900">
                      {log.transactionNo || '—'}
                    </td>
                    <td className="p-2.5 text-slate-800">
                      {log.vehicleNumber || '—'}
                    </td>
                    <td className="p-2.5 text-slate-600 max-w-[200px] truncate" title={log.recipients.join(', ')}>
                      {log.recipients.join(', ')}
                    </td>
                    <td className="p-2.5">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        log.dispatchType === 'automatic' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {log.dispatchType}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        log.status === 'sent' ? 'bg-emerald-100 text-emerald-800' :
                        log.status === 'simulated' ? 'bg-cyan-100 text-cyan-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
