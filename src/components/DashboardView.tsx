import React from 'react';
import { 
  TrendingUp, Clock, CheckCircle2, RefreshCw, AlertCircle, PlayCircle, 
  Activity, Radio, Camera, ShieldAlert, FileText, ArrowRightLeft, Calendar 
} from 'lucide-react';
import { WeighmentTransaction, WeighingControllerSettings } from '../types';

interface DashboardViewProps {
  transactions: WeighmentTransaction[];
  controllerSettings: WeighingControllerSettings;
  onNavigate: (view: string) => void;
  onViewTicket: (tx: WeighmentTransaction) => void;
}

export default function DashboardView({
  transactions,
  controllerSettings,
  onNavigate,
  onViewTicket
}: DashboardViewProps) {
  
  // Calculate today's stats based on the current system date 2026-07-07 or UTC matching
  const todayStr = new Date().toISOString().substring(0, 10);
  
  const todayTransactions = transactions.filter(t => t.firstWeightTime.startsWith(todayStr));
  const completedTxs = transactions.filter(t => t.status === 'Completed' && !t.isCancelled);
  const pendingTxs = transactions.filter(t => t.status === 'Pending' && !t.isCancelled);
  const cancelledTxs = transactions.filter(t => t.isCancelled);

  const singleWeighments = transactions.filter(t => t.processType === 'Single' && t.status === 'Completed' && !t.isCancelled);
  const standardWeighments = transactions.filter(t => t.processType === 'Standard' && t.status === 'Completed' && !t.isCancelled);

  // Today's loads processed
  const totalLoadsProcessed = completedTxs.reduce((sum, t) => sum + (t.netWeight || 0), 0);

  const recentTransactions = [...transactions]
    .sort((a, b) => new Date(b.firstWeightTime).getTime() - new Date(a.firstWeightTime).getTime())
    .slice(0, 5);

  return (
    <div id="dashboard-view" className="space-y-6">
      
      {/* Overview stats layout */}
      <div className="flex items-center justify-between border-b-2 border-slate-950 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight font-display">Industrial Operations Terminal</h1>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">Real-time throughput metrics, loading telemetry, and peripheral device monitoring</p>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border-2 border-slate-950 text-xs text-slate-900 font-mono font-bold shadow-[2px_2px_0px_#0f172a]">
          <Calendar className="w-4 h-4 text-[#F97316]" />
          SYSTEM_DATE: 2026-07-07
        </div>
      </div>

      {/* Grid Counters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        {/* Total Today */}
        <div className="bento-card p-5 bg-white flex items-center justify-between group hover:translate-y-[-2px]">
          <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Transactions Today</p>
            <p className="text-3xl font-black text-slate-900 tracking-tight leading-none my-1">{todayTransactions.length}</p>
            <p className="text-[9px] text-[#F97316] font-bold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3 text-[#F97316]" /> Active Scale Ingress
            </p>
          </div>
          <div className="w-10 h-10 bg-orange-50 text-[#F97316] rounded border-2 border-slate-950 flex items-center justify-center shadow-[2px_2px_0px_#0f172a]">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
        </div>

        {/* Pending list */}
        <div 
          onClick={() => onNavigate('weighment')}
          className="bento-card p-5 bg-white flex items-center justify-between group hover:translate-y-[-2px] cursor-pointer"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Pending Vehicles</p>
            <p className="text-3xl font-black text-amber-500 tracking-tight leading-none my-1">{pendingTxs.length}</p>
            <p className="text-[9px] text-slate-500 font-bold">Awaiting Second Tare</p>
          </div>
          <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded border-2 border-slate-950 flex items-center justify-center shadow-[2px_2px_0px_#0f172a]">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Completed list */}
        <div className="bento-card p-5 bg-white flex items-center justify-between group hover:translate-y-[-2px]">
          <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Completed Tickets</p>
            <p className="text-3xl font-black text-emerald-600 tracking-tight leading-none my-1">{completedTxs.length}</p>
            <p className="text-[9px] text-slate-500 font-bold">Fully certified weights</p>
          </div>
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded border-2 border-slate-950 flex items-center justify-center shadow-[2px_2px_0px_#0f172a]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Single Weighment count */}
        <div className="bento-card p-5 bg-white flex items-center justify-between group hover:translate-y-[-2px]">
          <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Single Weighments</p>
            <p className="text-3xl font-black text-slate-800 tracking-tight leading-none my-1">{singleWeighments.length}</p>
            <p className="text-[9px] text-slate-500 font-bold">One-step process tare</p>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 rounded border-2 border-slate-950 flex items-center justify-center shadow-[2px_2px_0px_#0f172a]">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        {/* Standard Weighment count */}
        <div className="bento-card p-5 bg-white flex items-center justify-between group hover:translate-y-[-2px]">
          <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Standard Weighments</p>
            <p className="text-3xl font-black text-slate-800 tracking-tight leading-none my-1">{standardWeighments.length}</p>
            <p className="text-[9px] text-slate-500 font-bold">Two-step first/second</p>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 rounded border-2 border-slate-950 flex items-center justify-center shadow-[2px_2px_0px_#0f172a]">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Operational split: telemetry + recent activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Telemetry status cards (Left column) */}
        <div className="space-y-6">
          <div className="bento-card p-5 bg-white space-y-4">
            <h2 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-2 font-mono border-b border-slate-100 pb-2">
              <Radio className="w-4 h-4 text-[#F97316]" /> Peripheral Device Status
            </h2>
 
            {/* Weighing controller status bar */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded border-2 border-slate-950 flex items-center justify-center ${
                  controllerSettings.status === 'Connected' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                }`}>
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900">Weighing Controller</h4>
                  <p className="text-[10px] font-mono font-bold text-slate-500">IP: {controllerSettings.ipAddress}:{controllerSettings.portNumber}</p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold border border-slate-950 ${
                controllerSettings.status === 'Connected' ? 'bg-emerald-100 text-emerald-950' : 'bg-red-100 text-red-950'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${controllerSettings.status === 'Connected' ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                {controllerSettings.status}
              </span>
            </div>
 
            {/* RFID lookup status bar */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded border-2 border-slate-950 bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900">RFID Scanner</h4>
                  <p className="text-[10px] font-mono font-bold text-slate-500">Frequency: UHF 865 MHz</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-950 border border-slate-950">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                ACTIVE
              </span>
            </div>
 
            {/* CCTV status bar */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded border-2 border-slate-950 bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900">CCTV IP Camera feeds</h4>
                  <p className="text-[10px] font-mono font-bold text-slate-500">Channel 1 & Channel 2</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-950 border border-slate-950">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                LIVE
              </span>
            </div>
          </div>
 
          {/* Operational Quick Actions */}
          <div className="bento-card-dark p-5 space-y-4">
            <div>
              <h3 className="text-sm font-black tracking-tight text-white font-display">Active Weighment Panel</h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Quick-launch scale terminal to receive vehicles</p>
            </div>
            <button
              onClick={() => onNavigate('weighment')}
              className="bento-btn-primary w-full py-2.5 px-4 flex items-center justify-center gap-2"
            >
              <PlayCircle className="w-4 h-4" /> Start Weighment Operations
            </button>
          </div>
        </div>
 
        {/* Recent Transactions list (Right 2 columns) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bento-card p-5 bg-white space-y-4">
            <div className="flex items-center justify-between border-b-2 border-slate-950 pb-3">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-widest font-mono">
                Latest Weighbridge Log entries
              </h2>
              <button 
                onClick={() => onNavigate('reports')}
                className="text-xs text-[#F97316] font-bold hover:underline"
              >
                View all logs →
              </button>
            </div>
 
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-950 font-bold text-slate-900 bg-slate-50">
                    <th className="py-3 px-2">Ticket No</th>
                    <th className="py-3 px-2">Vehicle No</th>
                    <th className="py-3 px-2">Process</th>
                    <th className="py-3 px-2">Material</th>
                    <th className="py-3 px-2">Net Weight</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-950">
                  {recentTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 font-bold italic">
                        No transactions logged in system database yet.
                      </td>
                    </tr>
                  ) : (
                    recentTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-2 font-mono font-black text-slate-900">{tx.transactionNo}</td>
                        <td className="py-3 px-2 font-mono font-black text-slate-700">{tx.vehicleNumber}</td>
                        <td className="py-3 px-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-black border-2 border-slate-950 shadow-[1px_1px_0px_rgba(0,0,0,0.15)] ${
                            tx.processType === 'Single' ? 'bg-sky-50 text-sky-900' : 'bg-indigo-50 text-indigo-900'
                          }`}>
                            {tx.processType}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-slate-900 font-bold truncate max-w-[120px]" title={tx.materialName}>{tx.materialName}</td>
                        <td className="py-3 px-2 font-mono font-black text-slate-900">
                          {tx.netWeight ? `${tx.netWeight.toLocaleString()} kg` : '0 kg'}
                        </td>
                        <td className="py-3 px-2">
                          {tx.isCancelled ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-black text-rose-900 bg-rose-50 px-1.5 py-0.5 rounded border-2 border-slate-950">
                              <ShieldAlert className="w-3 h-3 text-rose-600" /> CANCELLED
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 text-[9px] font-black rounded px-1.5 py-0.5 border-2 border-slate-950 ${
                              tx.status === 'Completed' ? 'bg-emerald-50 text-emerald-950' : 'bg-amber-50 text-amber-950'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${tx.status === 'Completed' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                              {tx.status.toUpperCase()}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right">
                          {tx.status === 'Completed' ? (
                            <button
                              onClick={() => onViewTicket(tx)}
                              className="px-2.5 py-1.5 bento-btn-secondary text-[10px]"
                            >
                              Print Ticket
                            </button>
                          ) : (
                            <button
                              onClick={() => onNavigate('weighment')}
                              className="px-2.5 py-1.5 bento-btn-primary text-[10px]"
                            >
                              Load Weight
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
 
      </div>
    </div>
  );
}
