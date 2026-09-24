import React, { useState, useEffect } from 'react';
import { 
  Globe, Send, CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck, 
  Key, Eye, EyeOff, Radio, Building2, User, FileText, Check, Clock, 
  HelpCircle, Loader2, ExternalLink, ArrowUpDown, ChevronUp, ChevronDown,
  Code, Settings2, Database, ListPlus, Trash2, Copy, Play, CheckCircle,
  AlertCircle, Sparkles, Filter, Server, Lock
} from 'lucide-react';
import { 
  ApiIntegrationSettings, ApiFieldMapping, ApiCustomHeader, 
  ApiStaticField, ApiIntegrationLog, DEFAULT_API_INTEGRATION_SETTINGS, 
  DEFAULT_API_FIELD_MAPPINGS, ApiCredentialType 
} from '../types';
import { api } from '../utils/api';

interface ApiIntegrationCardProps {
  hasWritePrivilege: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function ApiIntegrationCard({
  hasWritePrivilege,
  onSuccess,
  onError
}: ApiIntegrationCardProps) {
  const [settings, setSettings] = useState<ApiIntegrationSettings>(DEFAULT_API_INTEGRATION_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'endpoint' | 'credentials' | 'fields' | 'headers' | 'logs' | 'preview'>('endpoint');

  // Password visibility toggles
  const [showApiKey, setShowApiKey] = useState(false);
  const [showBasicPass, setShowBasicPass] = useState(false);
  const [showTokenBasicPass, setShowTokenBasicPass] = useState(false);
  const [showTokenPostPass, setShowTokenPostPass] = useState(false);

  // Field mapping search filter
  const [fieldSearch, setFieldSearch] = useState('');

  // Live Test Connection state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    tokenStep?: any;
    pushStep: ApiIntegrationLog;
    payloadPreview: any;
  } | null>(null);

  // Live Payload Preview state
  const [previewLoading, setPreviewLoading] = useState(false);
  const [payloadPreview, setPayloadPreview] = useState<any>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Logs state
  const [logs, setLogs] = useState<ApiIntegrationLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [selectedLogForDetail, setSelectedLogForDetail] = useState<ApiIntegrationLog | null>(null);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  // Load existing settings and logs
  const loadData = async () => {
    setLoading(true);
    try {
      const [apiSettings, logsData] = await Promise.all([
        api.getApiIntegrationSettings(),
        api.getApiIntegrationLogs()
      ]);
      if (apiSettings) {
        setSettings({ ...DEFAULT_API_INTEGRATION_SETTINGS, ...apiSettings });
      }
      if (logsData) {
        setLogs(logsData);
      }
    } catch (err: any) {
      onError('Failed to load API integration configurations: ' + err.message);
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
      const data = await api.getApiIntegrationLogs();
      setLogs(data || []);
    } catch (err) {
      console.warn('Failed to refresh API integration logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to clear all API push dispatch logs?')) return;
    try {
      await api.clearApiIntegrationLogs();
      setLogs([]);
      onSuccess('API integration logs cleared successfully.');
    } catch (err: any) {
      onError('Failed to clear logs: ' + err.message);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!hasWritePrivilege) {
      onError('Access Denied: You need Administrator privileges to update API integration settings.');
      return;
    }

    setSaving(true);
    try {
      const saved = await api.saveApiIntegrationSettings(settings);
      setSettings(saved);
      onSuccess('API integration configuration saved successfully!');
    } catch (err: any) {
      onError('Failed to save API integration settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testApiIntegration(settings);
      setTestResult(res);
      if (res.success) {
        onSuccess(res.message);
      } else {
        onError(res.message);
      }
      refreshLogs();
    } catch (err: any) {
      onError('API Test failed to connect: ' + err.message);
    } finally {
      setTesting(false);
    }
  };

  const handleFetchPreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await api.previewApiPayload(settings);
      setPayloadPreview(res.payload);
    } catch (err: any) {
      onError('Failed to generate payload preview: ' + err.message);
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'preview') {
      handleFetchPreview();
    } else if (activeSubTab === 'logs') {
      refreshLogs();
    }
  }, [activeSubTab]);

  const handleRetryPush = async (txId?: string) => {
    if (!txId) return;
    setRetryingLogId(txId);
    try {
      const res = await api.pushTransactionToApi(txId);
      if (res.success) {
        onSuccess(res.message);
      } else {
        onError(res.message);
      }
      refreshLogs();
    } catch (err: any) {
      onError('Failed to retry API push: ' + err.message);
    } finally {
      setRetryingLogId(null);
    }
  };

  // Field mapping manipulation helpers
  const handleToggleField = (id: string) => {
    setSettings(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map(m => m.id === id ? { ...m, enabled: !m.enabled } : m)
    }));
  };

  const handleUpdateField = (id: string, updates: Partial<ApiFieldMapping>) => {
    setSettings(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map(m => m.id === id ? { ...m, ...updates } : m)
    }));
  };

  const handleMoveOrdinal = (index: number, direction: 'up' | 'down') => {
    const list = [...settings.fieldMappings];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    // Swap items
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    // Re-assign ordinal numbers
    const updated = list.map((item, idx) => ({ ...item, ordinal: idx + 1 }));
    setSettings(prev => ({ ...prev, fieldMappings: updated }));
  };

  const handleSelectAllFields = (select: boolean) => {
    setSettings(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map(m => ({ ...m, enabled: select }))
    }));
  };

  const handleResetDefaultFields = () => {
    if (!window.confirm('Reset all field mappings, renames, and ordinals to standard default parameters?')) return;
    setSettings(prev => ({
      ...prev,
      fieldMappings: DEFAULT_API_FIELD_MAPPINGS
    }));
    onSuccess('Field mappings reset to standard defaults.');
  };

  const handleConvertNamingCase = (casing: 'snake_case' | 'camelCase') => {
    setSettings(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map(m => {
        let name = m.sourceField;
        if (casing === 'snake_case') {
          name = name.replace(/([A-Z])/g, '_$1').toLowerCase();
        } else {
          name = name.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        }
        return { ...m, targetField: name };
      })
    }));
    onSuccess(`Converted all parameter names to ${casing}.`);
  };

  // Custom Headers helpers
  const handleAddHeader = () => {
    const newHeader: ApiCustomHeader = {
      id: `h_${Date.now()}`,
      key: '',
      value: '',
      enabled: true
    };
    setSettings(prev => ({
      ...prev,
      customHeaders: [...(prev.customHeaders || []), newHeader]
    }));
  };

  const handleRemoveHeader = (id: string) => {
    setSettings(prev => ({
      ...prev,
      customHeaders: (prev.customHeaders || []).filter(h => h.id !== id)
    }));
  };

  // Static Fields helpers
  const handleAddStaticField = () => {
    const newField: ApiStaticField = {
      id: `s_${Date.now()}`,
      key: '',
      value: '',
      dataType: 'string',
      enabled: true
    };
    setSettings(prev => ({
      ...prev,
      staticFields: [...(prev.staticFields || []), newField]
    }));
  };

  const handleRemoveStaticField = (id: string) => {
    setSettings(prev => ({
      ...prev,
      staticFields: (prev.staticFields || []).filter(s => s.id !== id)
    }));
  };

  const filteredFields = (settings.fieldMappings || []).filter(m => {
    if (!fieldSearch) return true;
    const term = fieldSearch.toLowerCase();
    return (
      m.sourceField.toLowerCase().includes(term) ||
      m.targetField.toLowerCase().includes(term) ||
      (m.description && m.description.toLowerCase().includes(term))
    );
  });

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 flex items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
        <span className="text-slate-600 font-medium">Loading API Integration configuration...</span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 rounded-lg">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                External API Integration
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                  settings.enabled 
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                    : 'bg-slate-700/60 text-slate-300 border border-slate-600'
                }`}>
                  {settings.enabled ? 'Enabled' : 'Disabled'}
                </span>
                {settings.enabled && settings.autoPushOnCompletion && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-blue-500/20 text-blue-300 border border-blue-500/40">
                    Real-time Auto-Push
                  </span>
                )}
              </h2>
              <p className="text-sm text-slate-300 mt-0.5">
                Automatically push completed weighment tickets to your external ERP, Logistics, or Central Cloud server.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          <button
            type="button"
            onClick={handleRunTest}
            disabled={testing}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Test Endpoint
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={saving || !hasWritePrivilege}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Save Changes
          </button>
        </div>
      </div>

      {/* Main Switch & Auto-Push Banner */}
      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="flex items-center gap-3 cursor-pointer p-3 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition shadow-sm">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => setSettings(prev => ({ ...prev, enabled: e.target.checked }))}
            className="w-5 h-5 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
          />
          <div>
            <div className="font-semibold text-slate-800 text-sm">Enable API Integration</div>
            <div className="text-xs text-slate-500">Allow transaction data to be transmitted to external webhook or REST API</div>
          </div>
        </label>

        <label className={`flex items-center gap-3 cursor-pointer p-3 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition shadow-sm ${!settings.enabled ? 'opacity-60 pointer-events-none' : ''}`}>
          <input
            type="checkbox"
            checked={settings.autoPushOnCompletion}
            onChange={(e) => setSettings(prev => ({ ...prev, autoPushOnCompletion: e.target.checked }))}
            disabled={!settings.enabled}
            className="w-5 h-5 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
          />
          <div>
            <div className="font-semibold text-slate-800 text-sm">Auto-Push Upon Weighment Completion</div>
            <div className="text-xs text-slate-500">Immediately send transaction docket right after second weight or single weighment is saved</div>
          </div>
        </label>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="border-b border-slate-200 bg-white px-6">
        <div className="flex gap-2 overflow-x-auto scrollbar-none py-2">
          {[
            { id: 'endpoint', label: 'Push Endpoint', icon: Server },
            { id: 'credentials', label: 'Credentials & Auth', icon: Lock },
            { id: 'fields', label: 'Field Mapping & Sequencing', icon: Database, badge: `${settings.fieldMappings?.filter(m => m.enabled).length || 0} active` },
            { id: 'headers', label: 'Headers & Static Keys', icon: Settings2 },
            { id: 'preview', label: 'Live Payload Preview', icon: Code },
            { id: 'logs', label: 'Dispatch Logs', icon: Clock, badge: logs.length > 0 ? String(logs.length) : undefined }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  active 
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                {tab.label}
                {tab.badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-indigo-200/70 text-indigo-800' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: ENDPOINT CONFIGURATION */}
      {activeSubTab === 'endpoint' && (
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Push Endpoint URL <span className="text-red-500">*</span>
                </label>
                <div className="flex rounded-md shadow-sm">
                  <select
                    value={settings.httpMethod}
                    onChange={(e) => setSettings(prev => ({ ...prev, httpMethod: e.target.value as any }))}
                    className="rounded-l-md border-r-0 border-slate-300 bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="PATCH">PATCH</option>
                  </select>
                  <input
                    type="url"
                    value={settings.pushEndpointUrl}
                    onChange={(e) => setSettings(prev => ({ ...prev, pushEndpointUrl: e.target.value }))}
                    placeholder="https://api.yourdomain.com/v1/weighment-transactions"
                    className="flex-1 rounded-none rounded-r-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Target HTTPS/HTTP web address where transaction JSON payload will be transmitted.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Payload Structure Format
                  </label>
                  <select
                    value={settings.payloadFormat}
                    onChange={(e) => setSettings(prev => ({ ...prev, payloadFormat: e.target.value as any }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  >
                    <option value="flat_json">Flat JSON Object {'{ "ticket_no": "...", ... }'}</option>
                    <option value="nested_data">Nested Container {'{ "data": { ... }, "timestamp": "..." }'}</option>
                    <option value="array_wrapped">Array Wrapped [{'{ ... }'}]</option>
                  </select>
                </div>

                {settings.payloadFormat === 'nested_data' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Nested Data Wrapper Key
                    </label>
                    <input
                      type="text"
                      value={settings.dataWrapperKey || 'data'}
                      onChange={(e) => setSettings(prev => ({ ...prev, dataWrapperKey: e.target.value }))}
                      placeholder="e.g. data or transaction"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    HTTP Request Timeout (seconds)
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="60"
                    value={settings.timeoutSeconds || 10}
                    onChange={(e) => setSettings(prev => ({ ...prev, timeoutSeconds: parseInt(e.target.value, 10) || 10 }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <p className="text-xs text-slate-500 mt-1">Abort request if server doesn't respond within this timeframe.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Max Retry Attempts
                  </label>
                  <select
                    value={settings.retryAttempts || 0}
                    onChange={(e) => setSettings(prev => ({ ...prev, retryAttempts: parseInt(e.target.value, 10) || 0 }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  >
                    <option value="0">No Retries (Single attempt)</option>
                    <option value="1">1 Automatic Retry</option>
                    <option value="2">2 Automatic Retries</option>
                    <option value="3">3 Automatic Retries</option>
                  </select>
                  <p className="text-xs text-slate-500 mt-1">Exponential back-off if external server returns 5xx error or connection drops.</p>
                </div>
              </div>
            </div>

            {/* Quick Status / Guidance Card */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-600" />
                Integration Instructions
              </h3>
              <ul className="text-xs text-slate-600 space-y-2.5">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Automatic Push:</strong> Executes silently in the background immediately when a weighment ticket is certified.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Credentials:</strong> Choose from API Key, Bearer Token, Basic Auth, or dynamic Token generation (OAuth/Login API).</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Field Renaming:</strong> Map any database field to your external API parameter name under the "Field Mapping" tab.</span>
                </li>
              </ul>

              <div className="pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('preview')}
                  className="w-full py-2 px-3 text-xs font-semibold rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 flex items-center justify-center gap-1.5 transition"
                >
                  <Code className="w-3.5 h-3.5 text-indigo-600" />
                  Inspect JSON Payload Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CREDENTIALS & AUTHENTICATION */}
      {activeSubTab === 'credentials' && (
        <div className="p-6 space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Select Authentication & Credential Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  id: 'token_post_body',
                  name: 'Dynamic Token via POST Body',
                  desc: 'Generate token by POSTing email/username and password in request body (e.g. /api/login), then assign token to push header.'
                },
                {
                  id: 'token_basic_auth',
                  name: 'Dynamic Token via Basic Auth',
                  desc: 'Generate token using HTTP Basic Auth (OAuth2 client credentials /token endpoint), then assign token to push header.'
                },
                {
                  id: 'api_key',
                  name: 'Static API Key / Custom Header',
                  desc: 'Pass a fixed API Key in HTTP headers (e.g. X-API-Key) or query parameters on every push request.'
                },
                {
                  id: 'bearer_token',
                  name: 'Static Bearer Token',
                  desc: 'Pass a fixed permanent Bearer JWT/Token in Authorization header (Authorization: Bearer <token>).'
                },
                {
                  id: 'basic_auth',
                  name: 'Direct Basic Auth',
                  desc: 'Send Base64 HTTP Basic Authentication header directly to the push endpoint (Authorization: Basic <base64>).'
                },
                {
                  id: 'none',
                  name: 'No Authentication',
                  desc: 'Public / internal LAN endpoint without authentication headers.'
                }
              ].map(item => (
                <div
                  key={item.id}
                  onClick={() => setSettings(prev => ({ ...prev, credentialType: item.id as ApiCredentialType }))}
                  className={`p-3.5 rounded-lg border cursor-pointer transition flex flex-col justify-between ${
                    settings.credentialType === item.id
                      ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="credentialType"
                      checked={settings.credentialType === item.id}
                      onChange={() => {}}
                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-800">{item.name}</div>
                      <div className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6">
            {/* 1. DYNAMIC TOKEN VIA POST BODY */}
            {settings.credentialType === 'token_post_body' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Key className="w-4 h-4" />
                  Token Generation via POST Email/Username & Password Body
                </div>
                <p className="text-xs text-slate-600">
                  The system will POST login credentials to the token URL below, extract the authentication token from the response JSON, and include it in the push request header.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Generation Endpoint URL <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="url"
                      value={settings.tokenPostBodyUrl || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostBodyUrl: e.target.value }))}
                      placeholder="https://api.erp.com/api/v1/auth/login"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Body Username/Email Field Key
                    </label>
                    <input
                      type="text"
                      value={settings.tokenPostUsernameField || 'email'}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostUsernameField: e.target.value }))}
                      placeholder="e.g. email or username"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Body Password Field Key
                    </label>
                    <input
                      type="text"
                      value={settings.tokenPostPasswordField || 'password'}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostPasswordField: e.target.value }))}
                      placeholder="e.g. password"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Username / Email Value
                    </label>
                    <input
                      type="text"
                      value={settings.tokenPostUsernameValue || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostUsernameValue: e.target.value }))}
                      placeholder="weighbridge@mycompany.com"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Password / Secret Value
                    </label>
                    <div className="relative">
                      <input
                        type={showTokenPostPass ? 'text' : 'password'}
                        value={settings.tokenPostPasswordValue || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenPostPasswordValue: e.target.value }))}
                        placeholder="••••••••••••"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTokenPostPass(!showTokenPostPass)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showTokenPostPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Response JSON Path
                    </label>
                    <input
                      type="text"
                      value={settings.tokenPostExtractPath || 'token'}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostExtractPath: e.target.value }))}
                      placeholder="e.g. token, access_token, or data.jwt"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5">Use dot notation for nested response (e.g. data.access_token)</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Push Header Format
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={settings.tokenPostHeaderName || 'Authorization'}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenPostHeaderName: e.target.value }))}
                        placeholder="Header: Authorization"
                        className="rounded-md border border-slate-300 px-2.5 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                      />
                      <input
                        type="text"
                        value={settings.tokenPostHeaderPrefix ?? 'Bearer'}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenPostHeaderPrefix: e.target.value }))}
                        placeholder="Prefix: Bearer"
                        className="rounded-md border border-slate-300 px-2.5 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Additional Body JSON Parameters (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={settings.tokenPostAdditionalBodyJson || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenPostAdditionalBodyJson: e.target.value }))}
                      placeholder='{ "scope": "weighbridge", "client_id": "wb_01" }'
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 2. DYNAMIC TOKEN VIA BASIC AUTH */}
            {settings.credentialType === 'token_basic_auth' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <ShieldCheck className="w-4 h-4" />
                  Token Generation via HTTP Basic Authentication (OAuth2 / Token Endpoint)
                </div>
                <p className="text-xs text-slate-600">
                  Sends Basic Auth credentials (Base64 username & password) to your OAuth/Token endpoint, parses the returned token, and assigns it to subsequent push requests.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Generation URL <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="url"
                      value={settings.tokenBasicAuthUrl || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicAuthUrl: e.target.value }))}
                      placeholder="https://api.erp.com/oauth/token"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Client ID / Basic Username
                    </label>
                    <input
                      type="text"
                      value={settings.tokenBasicUsername || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicUsername: e.target.value }))}
                      placeholder="weighbridge_client_id"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Client Secret / Basic Password
                    </label>
                    <div className="relative">
                      <input
                        type={showTokenBasicPass ? 'text' : 'password'}
                        value={settings.tokenBasicPassword || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicPassword: e.target.value }))}
                        placeholder="••••••••••••"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTokenBasicPass(!showTokenBasicPass)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showTokenBasicPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Response JSON Path
                    </label>
                    <input
                      type="text"
                      value={settings.tokenBasicExtractPath || 'access_token'}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicExtractPath: e.target.value }))}
                      placeholder="access_token"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Push Header & Prefix
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={settings.tokenBasicHeaderName || 'Authorization'}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicHeaderName: e.target.value }))}
                        placeholder="Authorization"
                        className="rounded-md border border-slate-300 px-2.5 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                      />
                      <input
                        type="text"
                        value={settings.tokenBasicHeaderPrefix ?? 'Bearer'}
                        onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicHeaderPrefix: e.target.value }))}
                        placeholder="Bearer"
                        className="rounded-md border border-slate-300 px-2.5 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Token Request Body Params (Optional)
                    </label>
                    <input
                      type="text"
                      value={settings.tokenBasicBodyParams || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, tokenBasicBodyParams: e.target.value }))}
                      placeholder="grant_type=client_credentials&scope=transactions"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3. STATIC API KEY */}
            {settings.credentialType === 'api_key' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Key className="w-4 h-4" />
                  Static API Key / Custom Secret Header
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      API Key Header Name
                    </label>
                    <input
                      type="text"
                      value={settings.apiKeyHeaderName || 'X-API-Key'}
                      onChange={(e) => setSettings(prev => ({ ...prev, apiKeyHeaderName: e.target.value }))}
                      placeholder="e.g. X-API-Key or apikey"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      API Key Value <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        value={settings.apiKeyValue || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, apiKeyValue: e.target.value }))}
                        placeholder="secret-api-key-value"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Pass Key In
                    </label>
                    <select
                      value={settings.apiKeyLocation || 'header'}
                      onChange={(e) => setSettings(prev => ({ ...prev, apiKeyLocation: e.target.value as any }))}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                    >
                      <option value="header">HTTP Header ({settings.apiKeyHeaderName || 'X-API-Key'})</option>
                      <option value="query">URL Query Parameter (?{settings.apiKeyHeaderName || 'apikey'}=...)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* 4. STATIC BEARER TOKEN */}
            {settings.credentialType === 'bearer_token' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <ShieldCheck className="w-4 h-4" />
                  Permanent Bearer Token
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Bearer Token / JWT Secret <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={settings.bearerToken || ''}
                    onChange={(e) => setSettings(prev => ({ ...prev, bearerToken: e.target.value }))}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Will be sent automatically as: <code className="bg-slate-200 px-1 py-0.5 rounded text-indigo-800">Authorization: Bearer &lt;token&gt;</code>
                  </p>
                </div>
              </div>
            )}

            {/* 5. DIRECT BASIC AUTH */}
            {settings.credentialType === 'basic_auth' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Lock className="w-4 h-4" />
                  HTTP Basic Authentication Credentials
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      value={settings.basicAuthUsername || ''}
                      onChange={(e) => setSettings(prev => ({ ...prev, basicAuthUsername: e.target.value }))}
                      placeholder="api_username"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showBasicPass ? 'text' : 'password'}
                        value={settings.basicAuthPassword || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, basicAuthPassword: e.target.value }))}
                        placeholder="••••••••••••"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowBasicPass(!showBasicPass)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showBasicPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 6. NONE */}
            {settings.credentialType === 'none' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Requests will be made without authentication headers. Only suitable for open test endpoints or secured private VLANs.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: FIELD MAPPING, ORDINAL SEQUENCING & RENAMING */}
      {activeSubTab === 'fields' && (
        <div className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Database Field Mapping & Sequencing</h3>
              <p className="text-xs text-slate-500">
                Select which weighment fields to push, define their ordinal execution order, and rename keys to match your target API endpoint parameter specifications.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleSelectAllFields(true)}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => handleSelectAllFields(false)}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                Deselect All
              </button>
              <button
                type="button"
                onClick={() => handleConvertNamingCase('snake_case')}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                title="Convert all parameters to snake_case (e.g. vehicle_number)"
              >
                snake_case
              </button>
              <button
                type="button"
                onClick={() => handleConvertNamingCase('camelCase')}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                title="Convert all parameters to camelCase (e.g. vehicleNumber)"
              >
                camelCase
              </button>
              <button
                type="button"
                onClick={handleResetDefaultFields}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
              >
                Reset Defaults
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={fieldSearch}
              onChange={(e) => setFieldSearch(e.target.value)}
              placeholder="Filter fields by name or description..."
              className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-slate-300 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {/* Field Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">Include</th>
                    <th className="py-2.5 px-3 w-20 text-center">Order</th>
                    <th className="py-2.5 px-3">Database Field</th>
                    <th className="py-2.5 px-3">
                      API Target Parameter Name <span className="text-indigo-600 font-normal normal-case">(Rename Option)</span>
                    </th>
                    <th className="py-2.5 px-3 w-28">Type Cast</th>
                    <th className="py-2.5 px-3 w-36">Default Fallback</th>
                    <th className="py-2.5 px-3 w-16 text-center">Move</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredFields.map((field, idx) => (
                    <tr 
                      key={field.id}
                      className={`hover:bg-slate-50 transition ${field.enabled ? 'bg-white' : 'bg-slate-50/60 opacity-60'}`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={() => handleToggleField(field.id)}
                          className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={field.ordinal || idx + 1}
                          onChange={(e) => handleUpdateField(field.id, { ordinal: parseInt(e.target.value, 10) || 1 })}
                          className="w-12 text-center rounded border border-slate-300 py-1 text-xs font-semibold focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-mono font-bold text-slate-900">{field.sourceField}</div>
                        {field.description && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{field.description}</div>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={field.targetField}
                          onChange={(e) => handleUpdateField(field.id, { targetField: e.target.value })}
                          placeholder={field.sourceField}
                          className="w-full rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-indigo-700 font-semibold focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={field.dataType || 'auto'}
                          onChange={(e) => handleUpdateField(field.id, { dataType: e.target.value as any })}
                          className="w-full rounded border border-slate-300 py-1 px-1.5 text-xs text-slate-700 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                        >
                          <option value="auto">Auto</option>
                          <option value="string">String</option>
                          <option value="number">Number</option>
                          <option value="boolean">Boolean</option>
                          <option value="date_iso">ISO Date</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={field.defaultValue || ''}
                          onChange={(e) => handleUpdateField(field.id, { defaultValue: e.target.value })}
                          placeholder="e.g. N/A or 0"
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveOrdinal(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-30"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveOrdinal(idx, 'down')}
                            disabled={idx === settings.fieldMappings.length - 1}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-30"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: CUSTOM HEADERS & STATIC PAYLOAD FIELDS */}
      {activeSubTab === 'headers' && (
        <div className="p-6 space-y-8">
          {/* Custom Headers */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Custom HTTP Request Headers</h3>
                <p className="text-xs text-slate-500">
                  Add custom headers sent on every push request (e.g. Content-Type, X-Tenant-ID, X-Scale-Code).
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddHeader}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition"
              >
                <ListPlus className="w-3.5 h-3.5" />
                Add Header
              </button>
            </div>

            <div className="space-y-2">
              {(settings.customHeaders || []).map((header, idx) => (
                <div key={header.id || idx} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={header.enabled}
                    onChange={(e) => {
                      const updated = [...(settings.customHeaders || [])];
                      updated[idx].enabled = e.target.checked;
                      setSettings(prev => ({ ...prev, customHeaders: updated }));
                    }}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                  />
                  <input
                    type="text"
                    value={header.key}
                    onChange={(e) => {
                      const updated = [...(settings.customHeaders || [])];
                      updated[idx].key = e.target.value;
                      setSettings(prev => ({ ...prev, customHeaders: updated }));
                    }}
                    placeholder="Header Key (e.g. X-Tenant-Id)"
                    className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-mono focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  />
                  <span className="text-slate-400 font-mono">:</span>
                  <input
                    type="text"
                    value={header.value}
                    onChange={(e) => {
                      const updated = [...(settings.customHeaders || [])];
                      updated[idx].value = e.target.value;
                      setSettings(prev => ({ ...prev, customHeaders: updated }));
                    }}
                    placeholder="Value (e.g. plant_01)"
                    className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-mono focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveHeader(header.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(!settings.customHeaders || settings.customHeaders.length === 0) && (
                <div className="text-xs text-slate-500 italic p-3 bg-slate-50 rounded border border-dashed border-slate-200 text-center">
                  No custom headers configured. Click "Add Header" to define additional request headers.
                </div>
              )}
            </div>
          </div>

          {/* Static Constant Payload Fields */}
          <div className="border-t border-slate-200 pt-6">
            <div className="flex justify-between items-center mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Static Constant Payload Keys</h3>
                <p className="text-xs text-slate-500">
                  Fixed metadata injected into every outgoing JSON payload (e.g. weighbridge ID, station name, plant code).
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddStaticField}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition"
              >
                <ListPlus className="w-3.5 h-3.5" />
                Add Static Key
              </button>
            </div>

            <div className="space-y-2">
              {(settings.staticFields || []).map((field, idx) => (
                <div key={field.id || idx} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={field.enabled}
                    onChange={(e) => {
                      const updated = [...(settings.staticFields || [])];
                      updated[idx].enabled = e.target.checked;
                      setSettings(prev => ({ ...prev, staticFields: updated }));
                    }}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                  />
                  <input
                    type="text"
                    value={field.key}
                    onChange={(e) => {
                      const updated = [...(settings.staticFields || [])];
                      updated[idx].key = e.target.value;
                      setSettings(prev => ({ ...prev, staticFields: updated }));
                    }}
                    placeholder="JSON Key (e.g. station_id)"
                    className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-mono text-indigo-700 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  />
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) => {
                      const updated = [...(settings.staticFields || [])];
                      updated[idx].value = e.target.value;
                      setSettings(prev => ({ ...prev, staticFields: updated }));
                    }}
                    placeholder="Value (e.g. WB-SCALE-01)"
                    className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-mono focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  />
                  <select
                    value={field.dataType || 'string'}
                    onChange={(e) => {
                      const updated = [...(settings.staticFields || [])];
                      updated[idx].dataType = e.target.value as any;
                      setSettings(prev => ({ ...prev, staticFields: updated }));
                    }}
                    className="rounded border border-slate-300 py-1 px-2 text-xs focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                  >
                    <option value="string">String</option>
                    <option value="number">Number</option>
                    <option value="boolean">Boolean</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveStaticField(field.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(!settings.staticFields || settings.staticFields.length === 0) && (
                <div className="text-xs text-slate-500 italic p-3 bg-slate-50 rounded border border-dashed border-slate-200 text-center">
                  No static constants configured. Click "Add Static Key" to include fixed parameters in the JSON payload.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: LIVE PAYLOAD PREVIEW */}
      {activeSubTab === 'preview' && (
        <div className="p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Live JSON Payload Preview</h3>
              <p className="text-xs text-slate-500">
                This is the exact structured JSON body generated from active transactions based on your enabled fields, renames, and ordering.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFetchPreview}
                disabled={previewLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                Refresh Preview
              </button>
              <button
                type="button"
                onClick={() => {
                  if (payloadPreview) {
                    navigator.clipboard.writeText(JSON.stringify(payloadPreview, null, 2));
                    setCopiedPayload(true);
                    setTimeout(() => setCopiedPayload(false), 2000);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPayload ? 'Copied!' : 'Copy JSON'}
              </button>
            </div>
          </div>

          <div className="relative rounded-lg bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto shadow-inner border border-slate-800 max-h-[500px]">
            {previewLoading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Generating live schema preview...</span>
              </div>
            ) : payloadPreview ? (
              <pre>{JSON.stringify(payloadPreview, null, 2)}</pre>
            ) : (
              <div className="py-12 text-center text-slate-500">Click "Refresh Preview" to generate JSON</div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 6: DISPATCH LOGS */}
      {activeSubTab === 'logs' && (
        <div className="p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900">API Dispatch History & Execution Logs</h3>
              <p className="text-xs text-slate-500">
                Track status, response codes, latency, and payloads for all automatic and manual API dispatches.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshLogs}
                disabled={loadingLogs}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                Refresh Logs
              </button>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Logs
                </button>
              )}
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Ticket / Vehicle</th>
                    <th className="py-2.5 px-3">Endpoint URL</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center">HTTP Code</th>
                    <th className="py-2.5 px-3 text-center">Latency</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{log.transactionNo || 'Manual Test'}</div>
                        {log.vehicleNumber && (
                          <div className="text-[11px] text-slate-500">{log.vehicleNumber}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 truncate max-w-xs">
                        <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded mr-1.5">
                          {log.httpMethod}
                        </span>
                        {log.endpointUrl}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'success'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.status === 'failed'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {log.status === 'success' ? 'Success' : log.status === 'failed' ? 'Failed' : 'Simulated'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        <span className={log.statusCode >= 200 && log.statusCode < 300 ? 'text-emerald-700' : 'text-rose-700'}>
                          {log.statusCode || 'N/A'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-500 whitespace-nowrap">
                        {log.durationMs}ms
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLogForDetail(log)}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium"
                          >
                            Details
                          </button>
                          {log.status === 'failed' && log.transactionId && (
                            <button
                              type="button"
                              onClick={() => handleRetryPush(log.transactionId)}
                              disabled={retryingLogId === log.transactionId}
                              className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-medium disabled:opacity-50"
                            >
                              {retryingLogId === log.transactionId ? 'Retrying...' : 'Retry'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No API dispatch logs recorded yet. Once transactions complete or tests are run, results will appear here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: LOG DETAIL INSPECTOR */}
      {selectedLogForDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm flex items-center gap-2">
                  API Dispatch Diagnostic Inspector
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    selectedLogForDetail.status === 'success' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                  }`}>
                    HTTP {selectedLogForDetail.statusCode} - {selectedLogForDetail.status.toUpperCase()}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  {selectedLogForDetail.httpMethod} {selectedLogForDetail.endpointUrl} ({selectedLogForDetail.durationMs}ms)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLogForDetail(null)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {selectedLogForDetail.errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                  <strong>Error Details:</strong> {selectedLogForDetail.errorMessage}
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Request Headers Sent:</label>
                <pre className="bg-slate-900 text-slate-200 p-2.5 rounded font-mono overflow-x-auto text-[11px]">
                  {JSON.stringify(selectedLogForDetail.requestHeaders || {}, null, 2)}
                </pre>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Payload JSON Sent:</label>
                <pre className="bg-slate-900 text-emerald-400 p-2.5 rounded font-mono overflow-x-auto text-[11px] max-h-48">
                  {JSON.stringify(selectedLogForDetail.payloadSent || {}, null, 2)}
                </pre>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Server Response Body:</label>
                <pre className="bg-slate-900 text-slate-200 p-2.5 rounded font-mono overflow-x-auto text-[11px] max-h-48">
                  {selectedLogForDetail.responseBody || 'No response body returned'}
                </pre>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLogForDetail(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs transition"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: LIVE TEST CONNECTION RESULT */}
      {testResult && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[85vh] overflow-hidden flex flex-col">
            <div className={`p-4 text-white flex justify-between items-center ${
              testResult.success ? 'bg-emerald-700' : 'bg-rose-700'
            }`}>
              <div className="flex items-center gap-2.5">
                {testResult.success ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                <div>
                  <h3 className="font-bold text-sm">
                    {testResult.success ? 'API Connection Test Succeeded!' : 'API Connection Test Failed'}
                  </h3>
                  <p className="text-xs opacity-90">{testResult.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="text-white hover:opacity-75 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Token Step Diagnostic */}
              {testResult.tokenStep && (
                <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-1">
                  <div className="font-bold text-slate-800 flex items-center justify-between">
                    <span>Step 1: Token Generation</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] ${
                      testResult.tokenStep.success ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {testResult.tokenStep.success ? 'Token Acquired' : 'Token Failed'}
                    </span>
                  </div>
                  {testResult.tokenStep.tokenPreview && (
                    <div className="font-mono text-indigo-700 text-[11px]">
                      Token Preview: {testResult.tokenStep.tokenPreview}
                    </div>
                  )}
                  {testResult.tokenStep.error && (
                    <div className="text-rose-600 text-[11px]">
                      Error: {testResult.tokenStep.error}
                    </div>
                  )}
                </div>
              )}

              {/* Push Step Diagnostic */}
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
                <div className="font-bold text-slate-800 flex items-center justify-between">
                  <span>Step 2: Transaction Push Payload</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] ${
                    testResult.pushStep.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    HTTP {testResult.pushStep.statusCode || 0}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  {testResult.pushStep.httpMethod} {testResult.pushStep.endpointUrl} ({testResult.pushStep.durationMs}ms)
                </div>

                {testResult.pushStep.responseBody && (
                  <div>
                    <span className="font-semibold text-slate-700 block mb-1">Server Response Body:</span>
                    <pre className="bg-slate-900 text-slate-200 p-2 rounded text-[11px] font-mono overflow-x-auto max-h-36">
                      {testResult.pushStep.responseBody}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs transition"
              >
                Close Result
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
