import React, { useState } from 'react';
import { 
  ShieldAlert, AlertTriangle, Sliders, FileText, Shield, 
  Search, Download, RefreshCw, Eye, X, Check, Clock, Calendar,
  Activity, ArrowUpDown, Filter, Lock
} from 'lucide-react';
import { AuditLog } from '../types';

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
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'override' | 'config' | 'transaction' | 'security'>('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Metrics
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
    log.module === 'Weighment' || 
    log.action.toLowerCase().includes('weighment') || 
    log.action.toLowerCase().includes('cancel') ||
    log.action.toLowerCase().includes('tare')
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
    if (categoryFilter === 'override') {
      const isOverride = log.action.toLowerCase().includes('override') || log.details.toLowerCase().includes('override');
      if (!isOverride) return false;
    } else if (categoryFilter === 'config') {
      const isConfig = log.module === 'Settings' || 
        log.action.toLowerCase().includes('setting') || 
        log.action.toLowerCase().includes('logo') || 
        log.action.toLowerCase().includes('controller') || 
        log.action.toLowerCase().includes('cctv');
      if (!isConfig) return false;
    } else if (categoryFilter === 'transaction') {
      const isTx = (
        log.module === 'Weighment' || 
        log.action.toLowerCase().includes('weighment') || 
        log.action.toLowerCase().includes('cancel') || 
        log.action.toLowerCase().includes('tare')
      ) && !log.action.toLowerCase().includes('override');
      if (!isTx) return false;
    } else if (categoryFilter === 'security') {
      const isSec = log.module === 'Auth' || 
        log.module === 'Security' || 
        log.action.toLowerCase().includes('role') || 
        log.action.toLowerCase().includes('user') || 
        log.action.toLowerCase().includes('privilege');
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
      if (!matchUser && !matchRole && !matchAction && !matchModule && !matchDetails) {
        return false;
      }
    }

    return true;
  });

  // Export to CSV
  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = ['Timestamp', 'Username', 'Role', 'Module', 'Action', 'Details'];
    const rows = filteredLogs.map(l => [
      `"${l.timestamp}"`,
      `"${l.username}"`,
      `"${l.role}"`,
      `"${l.module}"`,
      `"${(l.action || '').replace(/"/g, '""')}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`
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

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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

        {/* Manual Overrides (Security Priority) */}
        <div className={`bento-card p-4 border-2 transition-all flex flex-col justify-between ${
          manualOverridesCount > 0 
            ? 'bg-rose-50 border-rose-600 shadow-[3px_3px_0px_#e11d48]' 
            : 'bg-white border-slate-950'
        }`}>
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              Manual Weight Overrides
            </span>
            {manualOverridesCount > 0 && (
              <span className="text-[9px] bg-rose-600 text-white font-mono px-1.5 py-0.5 rounded font-black animate-pulse">
                FLAGGED
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-black font-mono ${manualOverridesCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {manualOverridesCount}
            </span>
            <span className="text-[10px] font-bold text-rose-800 font-mono">scale overrides</span>
          </div>
        </div>

        {/* Configuration Changes */}
        <div className="bento-card p-4 bg-white border-2 border-slate-950 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-[#F97316]" />
              Configuration Changes
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-slate-900">{configChangesCount}</span>
            <span className="text-[10px] font-bold text-slate-400 font-mono">settings & logo</span>
          </div>
        </div>

        {/* Transaction & Security Changes */}
        <div className="bento-card p-4 bg-white border-2 border-slate-950 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              Security & Permissions
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black font-mono text-slate-900">{securityChangesCount}</span>
            <span className="text-[10px] font-bold text-slate-400 font-mono">role/user audits</span>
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
              Security Audit Trail Ledger
            </h2>
            <p className="text-[11px] font-bold text-slate-500 mt-0.5">
              Cryptographically timestamped record of weighbridge manual overrides, branding/logo updates, and security privilege assignments.
            </p>
          </div>

          <div className="flex items-center gap-2 self-end md:self-auto">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="px-3.5 py-2 border-2 border-slate-950 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-mono font-bold rounded-lg flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] disabled:opacity-50"
              title="Download audit logs in CSV format"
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
              { id: 'all', label: 'All Records' },
              { id: 'override', label: 'Manual Overrides', alert: manualOverridesCount > 0 },
              { id: 'config', label: 'Config & Logo' },
              { id: 'transaction', label: 'Weighments' },
              { id: 'security', label: 'Security & Roles' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id as any)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold border-2 transition-all flex items-center gap-1 ${
                  categoryFilter === tab.id
                    ? tab.alert 
                      ? 'bg-rose-600 text-white border-rose-600 shadow-[1px_1px_0px_#000]'
                      : 'bg-slate-950 text-white border-slate-950 shadow-[1px_1px_0px_#000]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                {tab.alert && <AlertTriangle className="w-3 h-3 text-white" />}
                {tab.label}
              </button>
            ))}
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
                placeholder="Filter by user, vehicle, action..."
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
                <th className="py-3 px-3.5">Security Category</th>
                <th className="py-3 px-3.5">Action Event</th>
                <th className="py-3 px-3.5">Operator & Role</th>
                <th className="py-3 px-3.5">Module</th>
                <th className="py-3 px-3.5">Audit Trail & Details</th>
                <th className="py-3 px-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-100 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#F97316]" />
                    <span className="font-bold">Syncing audit trail from secure datastore...</span>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600">No matching audit events found.</p>
                    <p className="text-[11px] text-slate-400 mt-1">Try relaxing search terms or selecting 'All Records'.</p>
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => {
                  const badge = getLogBadge(log);
                  const BadgeIcon = badge.icon;
                  const isOverride = log.action.toLowerCase().includes('override') || log.details.toLowerCase().includes('override');

                  return (
                    <tr 
                      key={log.id} 
                      className={`hover:bg-slate-50 transition-colors ${
                        isOverride ? 'bg-rose-50/50' : ''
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

                      {/* Security Category Badge */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded border ${badge.className}`}>
                          <BadgeIcon className="w-2.5 h-2.5 shrink-0" />
                          {badge.label}
                        </span>
                      </td>

                      {/* Action Event */}
                      <td className="py-3 px-3.5 font-black text-slate-900 whitespace-nowrap">
                        {log.action}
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

                      {/* Audit Details */}
                      <td className="py-3 px-3.5 text-slate-800 max-w-xs md:max-w-md truncate">
                        <span className={isOverride ? 'font-black text-rose-900' : 'text-slate-700'}>
                          {log.details}
                        </span>
                      </td>

                      {/* Inspect Button */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 rounded border-2 border-slate-950 bg-white hover:bg-slate-100 text-slate-800 shadow-[1px_1px_0px_#000] active:translate-y-[1px] transition-all"
                          title="Inspect full audit record"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-700" />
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
          <span>Showing <strong>{filteredLogs.length}</strong> of <strong>{auditLogs.length}</strong> total events</span>
          <span className="flex items-center gap-1 text-slate-400">
            <Lock className="w-3 h-3 text-slate-400" />
            Append-only audit trail protected against tamper alterations
          </span>
        </div>
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-950 rounded-xl max-w-xl w-full shadow-[8px_8px_0px_#0F172A] p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b-2 border-slate-950 pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#F97316]" />
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider font-mono">
                  Audit Record Inspection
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

            {/* Severity Header Banner */}
            {selectedLog.action.toLowerCase().includes('override') || selectedLog.details.toLowerCase().includes('override') ? (
              <div className="bg-rose-50 border-2 border-rose-500 rounded-lg p-3 text-xs text-rose-950 space-y-1">
                <p className="font-black flex items-center gap-1.5 text-rose-800">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  Manual Telemetry Override Event
                </p>
                <p className="text-slate-700">
                  The scale weight for this operation was manually supplied by the operator rather than read directly from the weighing indicator load-cells.
                </p>
              </div>
            ) : null}

            {/* Attributes Matrix */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Event Log ID</span>
                <span className="font-black text-slate-900 break-all">{selectedLog.id}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Timestamp (UTC/ISO)</span>
                <span className="font-bold text-slate-900">{selectedLog.timestamp}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Operator Identity</span>
                <span className="font-black text-slate-900">{selectedLog.username} ({selectedLog.role})</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Target Module</span>
                <span className="font-bold text-slate-900 uppercase">{selectedLog.module}</span>
              </div>
            </div>

            {/* Action */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs">
              <span className="text-[10px] text-slate-400 uppercase font-black block mb-0.5">Action Executed</span>
              <span className="font-black text-slate-900 text-sm">{selectedLog.action}</span>
            </div>

            {/* Full Details Payload */}
            <div className="bg-slate-900 text-emerald-400 p-4 rounded-lg font-mono text-xs space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-black block">Payload & Justification Trail</span>
              <p className="whitespace-pre-wrap leading-relaxed">{selectedLog.details}</p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleCopyLogId(selectedLog.id)}
                className="px-3 py-1.5 border-2 border-slate-950 rounded-lg text-xs font-mono font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
              >
                {copiedId === selectedLog.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : null}
                {copiedId === selectedLog.id ? 'ID Copied!' : 'Copy Event ID'}
              </button>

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
