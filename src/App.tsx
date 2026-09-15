import React, { useState, useEffect } from 'react';
import { api } from './utils/api';
import { User, SystemSettings, WeighmentTransaction, WeighingControllerSettings } from './types';

// Components
import Sidebar from './components/Sidebar';
import LoginScreen from './components/LoginScreen';
import DashboardView from './components/DashboardView';
import WeighmentScreen from './components/WeighmentScreen';
import MasterViews from './components/MasterViews';
import ReportsView from './components/ReportsView';
import SettingsView from './components/SettingsView';
import AdminView from './components/AdminView';
import TicketPrint from './components/TicketPrint';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userPrivileges, setUserPrivileges] = useState<string[]>([]);
  const [activeView, setActiveView] = useState<string>(() => {
    try {
      return localStorage.getItem('wb_active_view') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  
  // Dashboard & global assets state
  const [transactions, setTransactions] = useState<WeighmentTransaction[]>([]);
  const [controllerSettings, setControllerSettings] = useState<WeighingControllerSettings>({
    ipAddress: '192.168.1.150',
    portNumber: 8001,
    connectionType: 'TCP/IP',
    timeout: 3000,
    status: 'Connected'
  });

  const [systemSettings, setSystemSettings] = useState<SystemSettings>({
    companyName: 'DG Minerals & Cement Corp',
    weighbridgeName: 'Weighbridge Gate No. 1'
  });

  // Printing Overlay ticket state
  const [printingTicket, setPrintingTicket] = useState<WeighmentTransaction | null>(null);

  // Authenticate session on load
  useEffect(() => {
    const sessionStr = localStorage.getItem('wb_session');
    if (sessionStr) {
      try {
        const cachedUser = JSON.parse(sessionStr);
        handleLoginEstablish(cachedUser);
      } catch (e) {
        localStorage.removeItem('wb_session');
      }
    }
    syncGlobalState();
  }, []);

  const syncGlobalState = async () => {
    try {
      const [s, txs, ctrl] = await Promise.all([
        api.getSystemSettings(),
        api.getTransactions(),
        api.getControllerSettings()
      ]);
      setSystemSettings(s);
      setTransactions(txs);
      setControllerSettings(ctrl);
    } catch (err) {
      // Ignore fallback silences
    }
  };

  // Re-sync whenever navigation triggers
  const handleNavigate = (view: string) => {
    setActiveView(view);
    try {
      localStorage.setItem('wb_active_view', view);
    } catch {
      // ignore
    }
    syncGlobalState();
  };

  const handleLoginEstablish = async (usr: any) => {
    setUser(usr);
    try {
      // Pull dynamic privileges list from roles registry
      const roles = await api.getRoles();
      const matchRole = roles.find(r => r.id === usr.roleId);
      if (matchRole) {
        setUserPrivileges(matchRole.privileges);
      } else {
        // Simple fallback
        setUserPrivileges([]);
      }
    } catch (err) {
      setUserPrivileges([]);
    }
    
    // Preserve previously selected view or default to dashboard
    try {
      const saved = localStorage.getItem('wb_active_view');
      if (saved) {
        setActiveView(saved);
      } else {
        setActiveView('dashboard');
      }
    } catch {
      setActiveView('dashboard');
    }
    syncGlobalState();
  };

  const handleLogout = () => {
    localStorage.removeItem('wb_session');
    localStorage.removeItem('wb_active_view');
    setUser(null);
    setUserPrivileges([]);
    setActiveView('dashboard');
  };

  // Triggers print dialog from anywhere (operator screen, report reprint)
  const triggerPrintDocket = (tx: WeighmentTransaction) => {
    setPrintingTicket(tx);
  };

  if (!user) {
    return <LoginScreen onLoginSuccess={handleLoginEstablish} />;
  }

  return (
    <div className="flex h-screen bg-[#0F172A] overflow-hidden">
      
      {/* 1. NAVIGATION BAR SHELL */}
      <Sidebar 
        currentView={activeView}
        onNavigate={handleNavigate}
        userPrivileges={userPrivileges}
        currentUser={{
          username: user.username,
          roleName: user.roleId === 'r_admin' ? 'Admin' : user.roleId === 'r_supervisor' ? 'Supervisor' : user.roleId === 'r_operator' ? 'Operator' : 'Viewer'
        }}
        onLogout={handleLogout}
        systemSettings={systemSettings}
      />

      {/* 2. INNER DESKTOP WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC] overflow-hidden relative font-sans">
        
        {/* UPPER STATUS BAR (CONTROL CABIN HEADER HUD) */}
        <header className="bg-white border-b-2 border-slate-950 px-6 py-4 flex items-center justify-between z-10 shrink-0">
          <div className="flex flex-col text-left">
            <h2 className="text-xs font-bold text-[#F97316] uppercase tracking-widest font-mono">
              DG WMS SYSTEM // OPERATIONAL STATUS
            </h2>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5">
              {systemSettings.companyName} — <span className="text-slate-600 underline decoration-[#F97316] decoration-2">{systemSettings.weighbridgeName}</span>
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* UTC Status clock */}
            <div className="hidden sm:flex flex-col text-right font-mono text-[10px] text-slate-500 font-bold">
              <span className="text-slate-900 uppercase">TERMINAL ACTIVE [UTC]</span>
              <span>2026-07-07 04:09:11</span>
            </div>

            {/* Micro role badge */}
            <div className="bg-white border-2 border-slate-950 rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-[2px_2px_0px_#0f172a]">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse border border-slate-950"></div>
              <div className="text-left leading-none">
                <p className="text-[10px] font-black text-slate-900 uppercase">{user.username}</p>
                <p className="text-[9px] text-[#F97316] font-extrabold mt-0.5 font-mono">{user.roleId.replace('r_', '').toUpperCase()}</p>
              </div>
            </div>
          </div>
        </header>

        {/* MAIN VIEW CONTROLLER WORKSPACE */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            
            {activeView === 'dashboard' && (
              <DashboardView 
                transactions={transactions}
                controllerSettings={controllerSettings}
                onNavigate={handleNavigate}
                onViewTicket={triggerPrintDocket}
              />
            )}

            {activeView === 'weighment' && (
              <WeighmentScreen 
                onTicketSaved={triggerPrintDocket}
                userPrivileges={userPrivileges}
              />
            )}

            {activeView === 'master_data' && (
              <MasterViews 
                userPrivileges={userPrivileges}
              />
            )}

            {activeView === 'reports' && (
              <ReportsView 
                onPrintTicket={triggerPrintDocket}
                userPrivileges={userPrivileges}
              />
            )}

            {activeView === 'controller_settings' && (
              <SettingsView 
                onSettingsSaved={syncGlobalState}
                userPrivileges={userPrivileges}
              />
            )}

            {activeView === 'user_management' && (
              <AdminView 
                userPrivileges={userPrivileges}
              />
            )}

          </div>
        </main>

      </div>

      {/* 3. SECURITY TICKET PRINTER OVERLAY DIALOG */}
      {printingTicket && (
        <TicketPrint 
          transaction={printingTicket}
          systemSettings={systemSettings}
          onClose={() => setPrintingTicket(null)}
        />
      )}

    </div>
  );
}
