import React, { useState } from 'react';
import { 
  ShieldAlert, AlertTriangle, AlertOctagon, Sliders, FileText, Shield, 
  Search, Download, RefreshCw, Eye, X, Check, Clock, Calendar,
  Activity, ArrowUpDown, Filter, Lock, Terminal, Wrench, Bug, Copy, Play
} from 'lucide-react';
import { AuditLog } from '../types';
import { api } from '../utils/api';

interface AuditLogsSectionProps {
  auditLogs: AuditLog[];
  loading: boolean;
  onRefresh: () => void;
  hasAdminPrivilege: boolean;
}

export default function AuditLogsSection({
  auditLogs,
  loading,
  onRefresh,
  hasAdminPrivilege
}: AuditLogsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'error' | 'override' | 'config' | 'transaction' | 'security'>('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simulatedSuccessMsg, setSimulatedSuccessMsg] = useState('');

  // Helper to identify error logs
  const isErrorLog = (log: AuditLog) => {
    return (
      log.level === 'error' ||
      log.level === 'critical' ||
      !!log.errorCode ||
      !!log.errorReason ||
      log.status === 'failed' ||
      (log.action && (log.action.toLowerCase().includes('error') || log.action.toLowerCase().includes('failed') || log.action.toLowerCase().includes('exception'))) ||
      (log.details && (log.details.toLowerCase().includes('failed') || log.details.toLowerCase().includes('http error') || log.details.toLowerCase().includes('not found') || log.details.toLowerCase().includes('exception')))
    );
  };

  // Metrics
  const errorLogsCount = auditLogs.filter(isErrorLog).length;

  const manualOverridesCount = auditLogs.filter(log => 
    log.action.toLowerCase().includes('override') || 
    log.details.toLowerCase().includes('override')
  ).length;

  const configChangesCount = auditLogs.filter(log => 
    log.module === 'Settings' || 
    log.action.toLowerCase().includes('setting') || 
    log.action.toLowerCase().includes('logo') || 
    log.action.toLowerCase().includes('controller') ||
    log.action.toLowerCase().includes('cctv')
  ).length;

  const transactionChangesCount = auditLogs.filter(log => 
    (log.module === 'Weighment' || 
    log.action.toLowerCase().includes('weighment') || 
    log.action.toLowerCase().includes('cancel') ||
    log.action.toLowerCase().includes('tare')) && !isErrorLog(log)
  ).length;

  const securityChangesCount = auditLogs.filter(log => 
    log.module === 'Auth' || 
    log.module === 'Security' || 
    log.action.toLowerCase().includes('role') || 
    log.action.toLowerCase().includes('user') ||
    log.action.toLowerCase().includes('privilege') ||
    log.action.toLowerCase().includes('login')
  ).length;

  // Filtering
  const filteredLogs = auditLogs.filter(log => {
    // 1. Category Filter
    if (categoryFilter === 'error') {
      if (!isErrorLog(log)) return false;
    } else if (categoryFilter === 'override') {
      const isOverride = log.action.toLowerCase().includes('override') || log.details.toLowerCase().includes('override');
      if (!isOverride) return false;
    } else if (categoryFilter === 'config') {
      const isConfig = (log.module === 'Settings' || 
        log.action.toLowerCase().includes('setting') || 
        log.action.toLowerCase().includes('logo') || 
        log.action.toLowerCase().includes('controller') || 
        log.action.toLowerCase().includes('cctv')) && !isErrorLog(log);
      if (!isConfig) return false;
    } else if (categoryFilter === 'transaction') {
      const isTx = (
        log.module === 'Weighment' || 
        log.action.toLowerCase().includes('weighment') || 
        log.action.toLowerCase().includes('cancel') || 
        log.action.toLowerCase().includes('tare')
      ) && !log.action.toLowerCase().includes('override') && !isErrorLog(log);
      if (!isTx) return false;
    } else if (categoryFilter === 'security') {
      const isSec = (log.module === 'Auth' || 
        log.module === 'Security' || 
        log.action.toLowerCase().includes('role') || 
        log.action.toLowerCase().includes('user') || 
        log.action.toLowerCase().includes('privilege')) && !isErrorLog(log);
      if (!isSec) return false;
    }

    // 2. Date Filter
    if (dateRange !== 'all') {
      const logTime = new Date(log.timestamp).getTime();
      const now = Date.now();
      if (dateRange === 'today') {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        if (logTime < todayStart.getTime()) return false;
      } else if (dateRange === '7days') {
        if (now - logTime > 7 * 24 * 60 * 60 * 1000) return false;
      } else if (dateRange === '30days') {
        if (now - logTime > 30 * 24 * 60 * 60 * 1000) return false;
      }
    }

    // 3. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchUser = (log.username || '').toLowerCase().includes(q);
      const matchRole = (log.role || '').toLowerCase().includes(q);
      const matchAction = (log.action || '').toLowerCase().includes(q);
      const matchModule = (log.module || '').toLowerCase().includes(q);
      const matchDetails = (log.details || '').toLowerCase().includes(q);
      const matchReason = (log.errorReason || '').toLowerCase().includes(q);
      const matchCode = (log.errorCode || '').toLowerCase().includes(q);
      const matchEndpoint = (log.endpoint || '').toLowerCase().includes(q);
      if (!matchUser && !matchRole && !matchAction && !matchModule && !matchDetails && !matchReason && !matchCode && !matchEndpoint) {
        return false;
      }
    }

    return true;
  });

  // Export to CSV
  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = ['Timestamp', 'Type/Level', 'Error Code', 'Error Reason / Root Cause', 'Username', 'Role', 'Module', 'Action', 'Details', 'Endpoint', 'Resolution'];
    const rows = filteredLogs.map(l => [
      `"${l.timestamp}"`,
      `"${l.level || (isErrorLog(l) ? 'error' : 'info')}"`,
      `"${l.errorCode || ''}"`,
      `"${(l.errorReason || '').replace(/"/g, '""')}"`,
      `"${l.username}"`,
      `"${l.role}"`,
      `"${l.module}"`,
      `"${(l.action || '').replace(/"/g, '""')}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${l.endpoint || ''}"`,
      `"${(l.resolution || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `weighbridge_audit_trail_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getLogBadge = (log: AuditLog) => {
    if (isErrorLog(log)) {
      return {
        label: log.level === 'critical' ? 'CRITICAL ERROR' : 'SYSTEM ERROR',
        className: 'bg-rose-600 text-white border-rose-700 shadow-[1px_1px_0px_#881337]',
        icon: AlertOctagon
      };
    }
    const isOverride = log.action.toLowerCase().includes('override') || log.details.toLowerCase().includes('override');
    if (isOverride) {
      return {
        label: 'MANUAL OVERRIDE',
        className: 'bg-rose-100 text-rose-800 border-rose-500',
        icon: ShieldAlert
      };
    }
    if (log.action.toLowerCase().includes('cancel')) {
      return {
        label: 'TRANSACTION CANCEL',
        className: 'bg-amber-100 text-amber-900 border-amber-500',
        icon: AlertTriangle
      };
    }
    if (log.module === 'Settings' || log.action.toLowerCase().includes('setting') || log.action.toLowerCase().includes('logo') || log.action.toLowerCase().includes('controller')) {
      return {
        label: 'CONFIG CHANGE',
        className: 'bg-amber-50 text-amber-800 border-amber-400',
        icon: Sliders
      };
    }
    if (log.module === 'Auth' || log.module === 'Security' || log.action.toLowerCase().includes('privilege') || log.action.toLowerCase().includes('user')) {
      return {
        label: 'SECURITY & ROLES',
        className: 'bg-purple-50 text-purple-800 border-purple-400',
        icon: Shield
      };
    }
    if (log.module === 'Weighment') {
      return {
        label: 'WEIGHMENT',
        className: 'bg-blue-50 text-blue-800 border-blue-400',
        icon: FileText
      };
    }
    return {
      label: (log.module || 'SYSTEM').toUpperCase(),
      className: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: Activity
    };
  };

  const handleCopyLogId = (id: string) => {
    navigator.clipboard?.writeText(id).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleCopyDiagnosticReport = (log: AuditLog) => {
    const report = [
      `=== WEIGHBRIDGE ERROR DIAGNOSTIC REPORT ===`,
      `Incident ID : ${log.id}`,
      `Timestamp   : ${log.timestamp}`,
      `Level       : ${(log.level || 'ERROR').toUpperCase()}`,
      `Error Code  : ${log.errorCode || 'ERR_UNSPECIFIED'}`,
      `Module      : ${log.module}`,
      `Action      : ${log.action}`,
      `Endpoint    : ${log.endpoint || 'N/A'}`,
      `Operator    : ${log.username} (${log.role})`,
      `----------------------------------------`,
      `ROOT CAUSE & REASON:`,
      log.errorReason || log.details,
      `----------------------------------------`,
      `RECOMMENDED RESOLUTION:`,
      log.resolution || 'Inspect server logs and operational configurations.',
      `----------------------------------------`,
      `TECHNICAL TRACE / DETAILS:`,
      log.stack || log.details || 'No stack trace captured.'
    ].join('\n');

    navigator.clipboard?.writeText(report).catch(() => {});
    setCopiedTrace(true);
    setTimeout(() => setCopiedTrace(false), 2500);
  };

  // Simulate an error event for testing audit tracing
  const handleSimulateError = async (type: string) => {
    if (!hasAdminPrivilege) return;
    setSimulating(true);
    try {
      const res = await api.simulateAuditError(type);
      setSimulatedSuccessMsg(`Diagnostic Error Event [${res.log.errorCode}] recorded and added to audit trail.`);
      onRefresh();
      setTimeout(() => setSimulatedSuccessMsg(''), 4000);
    } catch (err: any) {
      alert(`Simulation failed: ${err.message}`);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Simulation Feedback Alert */}
      {simulatedSuccessMsg && (
        <div className="p-3 bg-emerald-50 border-2 border-emerald-600 rounded-xl text-emerald-950 text-xs font-mono font-bold flex items-center justify-between shadow-[2px_2px_0px_#059669] animate-in fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{simulatedSuccessMsg}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setSimulatedSuccessMsg('')}
            className="text-emerald-700 hover:text-emerald-950 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* Total Events */}
        <div className="bento-card p-4 bg-white border-2 border-slate-950 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider">Total Audit Records</span>
            <Activity className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-slate-900">{auditLogs.length}</span>
            <span className="text-[10px] font-bold text-slate-400 font-mono">events</span>
          </div>
        </div>

        {/* SYSTEM ERRORS & EXCEPTIONS (High Priority for Root Cause Tracing) */}
        <div 
          onClick={() => setCategoryFilter(categoryFilter === 'error' ? 'all' : 'error')}
          className={`bento-card p-4 border-2 transition-all flex flex-col justify-between cursor-pointer group ${
            errorLogsCount > 0 
              ? 'bg-rose-50 border-rose-600 shadow-[3px_3px_0px_#e11d48] hover:bg-rose-100/70' 
              : 'bg-white border-slate-950 hover:bg-slate-50'
          }`}
          title="Click to filter by system errors"
        >
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <AlertOctagon className={`w-3.5 h-3.5 ${errorLogsCount > 0 ? 'text-rose-600 animate-bounce' : 'text-slate-400'}`} />
              System Errors
            </span>
            {errorLogsCount > 0 && (
              <span className="text-[9px] bg-rose-600 text-white font-mono px-1.5 py-0.5 rounded font-black tracking-wide">
                TRACED
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-black font-mono ${errorLogsCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {errorLogsCount}
            </span>
            <span className="text-[10px] font-bold text-rose-800 font-mono">
              {errorLogsCount === 1 ? 'failure' : 'failures'}
            </span>
          </div>
        </div>

        {/* Manual Overrides (Security Priority) */}
        <div 
          onClick={() => setCategoryFilter(categoryFilter === 'override' ? 'all' : 'override')}
          className={`bento-card p-4 border-2 transition-all flex flex-col justify-between cursor-pointer group ${
            manualOverridesCount > 0 
              ? 'bg-amber-50 border-amber-600 shadow-[3px_3px_0px_#d97706] hover:bg-amber-100/70' 
              : 'bg-white border-slate-950 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              Scale Overrides
            </span>
            {manualOverridesCount > 0 && (
              <span className="text-[9px] bg-amber-600 text-white font-mono px-1.5 py-0.5 rounded font-black">
                FLAGGED
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-black font-mono ${manualOverridesCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
              {manualOverridesCount}
            </span>
            <span className="text-[10px] font-bold text-amber-800 font-mono">manual entries</span>
          </div>
        </div>

        {/* Configuration Changes */}
        <div className="bento-card p-4 bg-white border-2 border-slate-950 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-[#F97316]" />
              Config Changes
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-slate-900">{configChangesCount}</span>
            <span className="text-[10px] font-bold text-slate-400 font-mono">settings</span>
          </div>
        </div>

        {/* Security & Permissions */}
        <div className="bento-card p-4 bg-white border-2 border-slate-950 flex flex-col justify-between col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              Security Audits
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-slate-900">{securityChangesCount}</span>
            <span className="text-[10px] font-bold text-slate-400 font-mono">auth/roles</span>
          </div>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bento-card bg-white p-6 space-y-4 border-2 border-slate-950 shadow-[4px_4px_0px_#0F172A]">
        {/* Header with Title & Action Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b-2 border-slate-100 pb-4 gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 font-mono">
              <ShieldAlert className="w-5 h-5 text-[#F97316]" />
              Security Audit & Error Tracing Ledger
            </h2>
            <p className="text-[11px] font-bold text-slate-500 mt-0.5">
              Append-only audit trail logging operational transactions, administrative modifications, and system error root-causes for administrative troubleshooting.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
            {/* Admin Diagnostic Simulation Menu */}
            {hasAdminPrivilege && (
              <div className="relative group">
                <button
                  type="button"
                  disabled={simulating}
                  className="px-3 py-2 border-2 border-rose-600 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-mono font-bold rounded-lg flex items-center gap-1.5 shadow-[2px_2px_0px_#e11d48] active:translate-y-[1px]"
                  title="Simulate a diagnostic error event to test admin error-tracing"
                >
                  <Bug className="w-3.5 h-3.5 text-rose-600" />
                  <span>{simulating ? 'Simulating...' : 'Test Error Trace'}</span>
                </button>

                <div className="hidden group-hover:block absolute right-0 top-full pt-1 z-30 w-64">
                  <div className="bg-white border-2 border-slate-950 rounded-xl shadow-[4px_4px_0px_#000] p-1.5 space-y-1 text-xs font-mono">
                    <div className="px-2 py-1 text-[10px] uppercase font-black text-slate-400 border-b border-slate-100">
                      Simulate Test Error for Audit Trail:
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSimulateError('scale_timeout')}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-slate-800 font-bold flex items-center gap-1.5"
                    >
                      <Activity className="w-3 h-3 text-rose-600" />
                      Scale Indicator Timeout (COM1)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateError('cctv_offline')}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-slate-800 font-bold flex items-center gap-1.5"
                    >
                      <Eye className="w-3 h-3 text-amber-600" />
                      CCTV Camera Offline (PoE)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateError('docket_not_found')}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-slate-800 font-bold flex items-center gap-1.5"
                    >
                      <FileText className="w-3 h-3 text-purple-600" />
                      HTTP 404 Docket Not Found
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateError('access_denied')}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-slate-800 font-bold flex items-center gap-1.5"
                    >
                      <Shield className="w-3 h-3 text-indigo-600" />
                      Privilege Access Denied
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateError('motion_unstable')}
                      className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-slate-800 font-bold flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      Scale Unstable Motion Block
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="px-3.5 py-2 border-2 border-slate-950 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-mono font-bold rounded-lg flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] disabled:opacity-50"
              title="Download audit & error logs in CSV format"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV ({filteredLogs.length})
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="px-3.5 py-2 border-2 border-slate-950 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-mono font-bold rounded-lg flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px]"
              title="Refresh audit trail from server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-slate-50 p-3 rounded-xl border-2 border-slate-950">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Records', count: auditLogs.length },
              { 
                id: 'error', 
                label: 'System Errors & Traces', 
                count: errorLogsCount, 
                alert: errorLogsCount > 0,
                isError: true 
              },
              { id: 'override', label: 'Manual Overrides', count: manualOverridesCount, alert: manualOverridesCount > 0 },
              { id: 'config', label: 'Config & Logo', count: configChangesCount },
              { id: 'transaction', label: 'Weighments', count: transactionChangesCount },
              { id: 'security', label: 'Security & Roles', count: securityChangesCount }
            ].map(tab => {
              const isActive = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id as any)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold border-2 transition-all flex items-center gap-1.5 ${
                    isActive
                      ? tab.isError
                        ? 'bg-rose-600 text-white border-rose-600 shadow-[1px_1px_0px_#000]'
                        : tab.alert
                        ? 'bg-amber-600 text-white border-amber-600 shadow-[1px_1px_0px_#000]'
                        : 'bg-slate-950 text-white border-slate-950 shadow-[1px_1px_0px_#000]'
                      : tab.isError && tab.count > 0
                      ? 'bg-rose-50 text-rose-800 border-rose-300 hover:border-rose-500'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {tab.isError ? (
                    <AlertOctagon className={`w-3 h-3 ${isActive ? 'text-white' : 'text-rose-600'}`} />
                  ) : tab.alert ? (
                    <AlertTriangle className={`w-3 h-3 ${isActive ? 'text-white' : 'text-amber-600'}`} />
                  ) : null}
                  <span>{tab.label}</span>
                  <span className={`text-[10px] px-1 rounded ${
                    isActive 
                      ? 'bg-white/20 text-white' 
                      : tab.isError && tab.count > 0
                      ? 'bg-rose-200 text-rose-900'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Date Controls */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search error code, reason, user..."
                className="w-full bg-white border-2 border-slate-950 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-900 font-mono focus:outline-hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Date Range Selector */}
            <select
              value={dateRange}
              onChange={e => setDateRange(e.target.value as any)}
              className="bg-white border-2 border-slate-950 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-hidden"
            >
              <option value="all">All Dates</option>
              <option value="today">Today Only</option>
              <option value="7days">Past 7 Days</option>
              <option value="30days">Past 30 Days</option>
            </select>
          </div>
        </div>

        {/* Audit Logs Table */}
        <div className="overflow-x-auto border-2 border-slate-950 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-white font-mono uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-3.5">Timestamp</th>
                <th className="py-3 px-3.5">Category & Status</th>
                <th className="py-3 px-3.5">Event / Action</th>
                <th className="py-3 px-3.5">Operator & Role</th>
                <th className="py-3 px-3.5">Module</th>
                <th className="py-3 px-3.5">Root Cause & Diagnostic Trail</th>
                <th className="py-3 px-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-100 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#F97316]" />
                    <span className="font-bold">Syncing audit trail and diagnostic ledger...</span>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600">No matching audit or error records found.</p>
                    <p className="text-[11px] text-slate-400 mt-1">Try relaxing search terms or selecting 'All Records'.</p>
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => {
                  const badge = getLogBadge(log);
                  const BadgeIcon = badge.icon;
                  const isErr = isErrorLog(log);
                  const isOverride = log.action.toLowerCase().includes('override') || log.details.toLowerCase().includes('override');

                  return (
                    <tr 
                      key={log.id} 
                      className={`hover:bg-slate-50 transition-colors ${
                        isErr 
                          ? 'bg-rose-50/50 border-l-4 border-l-rose-600' 
                          : isOverride 
                          ? 'bg-amber-50/40 border-l-4 border-l-amber-500' 
                          : ''
                      }`}
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-3.5 whitespace-nowrap text-slate-700 font-bold text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{new Date(log.timestamp).toLocaleDateString()}</span>
                          <span className="text-slate-400 text-[10px]">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                        </div>
                      </td>

                      {/* Security / Error Category Badge */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded border ${badge.className}`}>
                            <BadgeIcon className="w-2.5 h-2.5 shrink-0" />
                            {badge.label}
                          </span>
                          {log.errorCode && (
                            <span className="text-[9px] font-black font-mono bg-slate-900 text-rose-400 px-1.5 py-0.2 rounded border border-rose-900/50">
                              {log.errorCode}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action Event */}
                      <td className="py-3 px-3.5 font-black whitespace-nowrap">
                        <span className={isErr ? 'text-rose-950 font-black' : 'text-slate-900'}>
                          {log.action}
                        </span>
                        {log.endpoint && (
                          <span className="block text-[10px] font-mono text-slate-400 font-normal">
                            {log.endpoint}
                          </span>
                        )}
                      </td>

                      {/* Operator & Role */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900">{log.username}</span>
                          <span className="text-[9px] font-bold uppercase bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-300">
                            {log.role}
                          </span>
                        </div>
                      </td>

                      {/* Module */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="text-[10px] font-bold text-slate-600 uppercase">
                          {log.module}
                        </span>
                      </td>

                      {/* Root Cause & Diagnostic Trail Details */}
                      <td className="py-3 px-3.5 max-w-xs md:max-w-md">
                        {isErr ? (
                          <div className="space-y-0.5">
                            <div className="flex items-start gap-1 text-rose-900 font-bold text-[11px]">
                              <AlertOctagon className="w-3 h-3 text-rose-600 shrink-0 mt-0.5" />
                              <span className="break-words">
                                {log.errorReason || log.details}
                              </span>
                            </div>
                            {log.resolution && (
                              <p className="text-[10px] text-slate-500 font-normal truncate">
                                ↳ <span className="font-bold text-slate-700">Resolution:</span> {log.resolution}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className={isOverride ? 'font-black text-amber-900' : 'text-slate-700'}>
                            {log.details}
                          </span>
                        )}
                      </td>

                      {/* Inspect Button */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className={`p-1.5 rounded border-2 shadow-[1px_1px_0px_#000] active:translate-y-[1px] transition-all ${
                            isErr
                              ? 'border-rose-600 bg-rose-50 hover:bg-rose-100 text-rose-800'
                              : 'border-slate-950 bg-white hover:bg-slate-100 text-slate-800'
                          }`}
                          title="Inspect full audit and error diagnostics"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info ticker */}
        <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-slate-500 pt-2 border-t border-slate-100">
          <span>
            Showing <strong>{filteredLogs.length}</strong> of <strong>{auditLogs.length}</strong> total events
            {errorLogsCount > 0 && (
              <span className="ml-2 text-rose-600 font-bold">
                ({errorLogsCount} errors flagged)
              </span>
            )}
          </span>
          <span className="flex items-center gap-1 text-slate-400">
            <Lock className="w-3 h-3 text-slate-400" />
            Append-only audit trail protected against tamper alterations
          </span>
        </div>
      </div>

      {/* Audit & Error Log Inspection Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border-2 border-slate-950 rounded-xl max-w-2xl w-full shadow-[8px_8px_0px_#0F172A] p-6 space-y-4 my-8 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b-2 border-slate-950 pb-3">
              <div className="flex items-center gap-2">
                {isErrorLog(selectedLog) ? (
                  <AlertOctagon className="w-5 h-5 text-rose-600" />
                ) : selectedLog.action.toLowerCase().includes('override') ? (
                  <ShieldAlert className="w-5 h-5 text-amber-600" />
                ) : (
                  <Shield className="w-5 h-5 text-[#F97316]" />
                )}
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider font-mono">
                  {isErrorLog(selectedLog) ? 'Error Diagnostic & Root Cause Inspection' : 'Audit Record Inspection'}
                </h3>
              </div>
              <button 
                type="button"
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-900 font-bold"
              >
                ✕
              </button>
            </div>

            {/* Error Diagnostics High-Alert Banner */}
            {isErrorLog(selectedLog) ? (
              <div className="bg-rose-50 border-2 border-rose-600 rounded-lg p-3 text-xs text-rose-950 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-black flex items-center gap-1.5 text-rose-800 uppercase tracking-wide">
                    <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                    Operational Error Traced
                  </p>
                  {selectedLog.errorCode && (
                    <span className="font-mono bg-rose-600 text-white px-2 py-0.5 rounded font-black text-[10px]">
                      {selectedLog.errorCode}
                    </span>
                  )}
                </div>

                {/* Explicit Reason for Error */}
                <div className="bg-white p-3 rounded border border-rose-300 space-y-1">
                  <span className="text-[10px] uppercase font-black text-rose-700 block">
                    Reason for Error / Root Cause:
                  </span>
                  <p className="font-bold text-slate-900 text-sm leading-snug">
                    {selectedLog.errorReason || selectedLog.details}
                  </p>
                </div>

                {/* Suggested Admin Resolution */}
                {selectedLog.resolution && (
                  <div className="bg-emerald-50/80 p-2.5 rounded border border-emerald-300 space-y-0.5">
                    <span className="text-[10px] uppercase font-black text-emerald-800 flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-emerald-600" />
                      Recommended Administrator Remediation:
                    </span>
                    <p className="text-slate-800 font-medium">
                      {selectedLog.resolution}
                    </p>
                  </div>
                )}
              </div>
            ) : selectedLog.action.toLowerCase().includes('override') || selectedLog.details.toLowerCase().includes('override') ? (
              <div className="bg-amber-50 border-2 border-amber-500 rounded-lg p-3 text-xs text-amber-950 space-y-1">
                <p className="font-black flex items-center gap-1.5 text-amber-800">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  Manual Telemetry Override Event
                </p>
                <p className="text-slate-700">
                  The scale weight for this operation was manually supplied by the operator rather than read directly from the weighing indicator load-cells.
                </p>
              </div>
            ) : null}

            {/* Attributes Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[9px] text-slate-400 uppercase font-black block mb-0.5">Event Log ID</span>
                <span className="font-black text-slate-900 break-all text-[11px]">{selectedLog.id}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[9px] text-slate-400 uppercase font-black block mb-0.5">Timestamp (UTC)</span>
                <span className="font-bold text-slate-900 text-[11px]">{new Date(selectedLog.timestamp).toLocaleString()}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[9px] text-slate-400 uppercase font-black block mb-0.5">Operator (Role)</span>
                <span className="font-black text-slate-900 text-[11px]">{selectedLog.username} ({selectedLog.role})</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[9px] text-slate-400 uppercase font-black block mb-0.5">Target Module</span>
                <span className="font-bold text-slate-900 uppercase text-[11px]">{selectedLog.module}</span>
              </div>
            </div>

            {/* Action & Endpoint */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Action Executed</span>
                <span className="font-black text-slate-900 text-sm">{selectedLog.action}</span>
              </div>
              {selectedLog.endpoint && (
                <div className="sm:text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Service Endpoint</span>
                  <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded text-[11px] font-bold">
                    {selectedLog.endpoint}
                  </span>
                </div>
              )}
            </div>

            {/* Full Details / Payload */}
            <div className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-xs space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-black block">Payload & Technical Details</span>
              <p className="whitespace-pre-wrap leading-relaxed text-emerald-400">{selectedLog.details}</p>
            </div>

            {/* Stack Trace (if error occurred) */}
            {selectedLog.stack && (
              <div className="bg-slate-950 text-rose-300 p-3 rounded-lg font-mono text-[11px] space-y-1 border border-rose-900/50 max-h-48 overflow-y-auto">
                <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-black">
                  <span className="flex items-center gap-1">
                    <Terminal className="w-3 h-3 text-rose-500" />
                    Exception Stack Trace
                  </span>
                  <span>Node.js / Client Runtime</span>
                </div>
                <pre className="whitespace-pre-wrap text-[10px] leading-tight text-rose-200">
                  {selectedLog.stack}
                </pre>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyLogId(selectedLog.id)}
                  className="px-3 py-1.5 border-2 border-slate-950 rounded-lg text-xs font-mono font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                >
                  {copiedId === selectedLog.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : null}
                  {copiedId === selectedLog.id ? 'ID Copied!' : 'Copy Event ID'}
                </button>

                {isErrorLog(selectedLog) && (
                  <button
                    type="button"
                    onClick={() => handleCopyDiagnosticReport(selectedLog)}
                    className="px-3 py-1.5 border-2 border-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg text-xs font-mono font-bold text-rose-900 flex items-center gap-1"
                  >
                    {copiedTrace ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-rose-600" />}
                    {copiedTrace ? 'Report Copied!' : 'Copy Diagnostic Report'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-1.5 bg-slate-950 text-white rounded-lg text-xs font-mono font-black border-2 border-slate-950 shadow-[2px_2px_0px_#000]"
              >
                Close Ledger
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
