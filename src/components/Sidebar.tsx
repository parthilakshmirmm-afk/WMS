import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Truck, Users, Package, Compass, Settings, 
  Database, LogOut, Clock, ShieldCheck, Activity, Terminal, ListTodo, Radio,
  Monitor, ExternalLink
} from 'lucide-react';
import { openDriverDisplayWindow } from '../utils/telemetryChannel';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  userPrivileges: string[];
  currentUser: any;
  onLogout: () => void;
  systemSettings: any;
}

export default function Sidebar({
  currentView,
  onNavigate,
  userPrivileges,
  currentUser,
  onLogout,
  systemSettings
}: SidebarProps) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const hasPrivilege = (priv: string) => {
    return userPrivileges.includes(priv);
  };

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, privilege: 'view_dashboard' },
    { id: 'weighment', label: 'Weighing Terminal', icon: Activity, privilege: 'create_transaction' },
    { id: 'master_data', label: 'Master Registries', icon: Database, privilege: 'manage_vehicles' }, // vehicles, customers, materials, transporters, drivers
    { id: 'reports', label: 'Transaction Reports', icon: Compass, privilege: 'view_reports' },
    { id: 'controller_settings', label: 'Controller Settings', icon: Radio, privilege: 'change_settings' },
    { id: 'user_management', label: 'User Management', icon: Users, privilege: 'manage_users' }
  ];

  const filteredMenuItems = menuItems.filter(item => hasPrivilege(item.privilege));

  return (
    <div id="sidebar-container" className="w-64 bg-[#0F172A] text-slate-100 flex flex-col border-r-2 border-slate-950 shrink-0 font-sans">
      
      {/* Branding Header */}
      <div className="p-6 border-b-2 border-slate-950">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#F97316] rounded flex items-center justify-center font-bold font-mono text-white text-base border-2 border-slate-950 shadow-[2px_2px_0px_#000]">
            W
          </div>
          <div>
            <h2 className="font-bold text-sm tracking-tight uppercase text-white">DG WMS</h2>
            <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">SYSTEMS v2.4</p>
          </div>
        </div>
      </div>

      {/* Operator Session HUD */}
      <div className="p-4 bg-slate-900/80 border-2 border-slate-950 mx-4 my-4 rounded-xl flex items-center gap-3 shadow-[3px_3px_0px_rgba(0,0,0,0.4)]">
        <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center border-2 border-slate-950">
          <ShieldCheck className="w-4 h-4 text-[#F97316]" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate uppercase">{currentUser?.username || 'Operator'}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span className="text-[9px] text-slate-400 font-mono tracking-wide uppercase font-bold">{currentUser?.roleName || 'Operator'}</span>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 space-y-1.5 mt-2">
        {filteredMenuItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentView === item.id || 
            (item.id === 'master_data' && ['vehicles', 'customers', 'contracts', 'materials', 'transporters', 'drivers', 'sources', 'destinations'].includes(currentView));
          
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold rounded-lg transition-all duration-100 group ${
                isActive 
                  ? 'bg-slate-800 text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000]' 
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100 border-2 border-transparent'
              }`}
            >
              <IconComponent className={`w-4 h-4 shrink-0 transition-colors ${
                isActive ? 'text-[#F97316]' : 'text-slate-500 group-hover:text-slate-300'
              }`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* 2nd Monitor Driver Display Quick Launch */}
      <div className="px-3 mb-3">
        <button
          type="button"
          onClick={async () => {
            await openDriverDisplayWindow();
          }}
          className="w-full flex items-center justify-between px-3 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-lg border-2 border-slate-950 text-xs font-bold transition shadow-[2px_2px_0px_#000] active:translate-y-[1px]"
          title="Open Driver-Facing LED Display on 2nd Monitor (HDMI / Dual Screen)"
        >
          <span className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#F97316]" />
            <span>2nd Monitor Display</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>

      {/* Real-time System Clock */}
      <div className="p-4 mx-4 bg-slate-950 border-2 border-slate-950 rounded-xl space-y-2 mb-4 shadow-[3px_3px_0px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-1.5 text-[9px] font-mono font-bold text-slate-500 tracking-wider uppercase">
          <Clock className="w-3.5 h-3.5 text-slate-600" /> SYSTEM TIME [UTC]
        </div>
        <div className="text-lg font-bold font-mono text-emerald-400 tracking-widest leading-none">
          {time.toTimeString().substring(0, 8)}
        </div>
        <div className="text-[9px] font-mono text-slate-500 uppercase font-bold">
          {time.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
        </div>
      </div>

      {/* Logout Actions */}
      <div className="p-4 border-t-2 border-slate-950 mt-auto bg-slate-950/40">
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-between px-4 py-2.5 text-xs text-rose-400 font-bold hover:bg-rose-950/20 hover:text-rose-300 rounded-lg transition border-2 border-transparent hover:border-rose-950"
        >
          <span className="flex items-center gap-2">
            <LogOut className="w-4 h-4" /> Logout
          </span>
          <span className="text-[9px] font-mono bg-rose-950/50 text-rose-400 px-1.5 py-0.5 rounded uppercase font-bold border border-rose-900/50">QUIT</span>
        </button>
      </div>

    </div>
  );
}
