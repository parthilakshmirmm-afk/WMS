import React, { useState, useEffect } from 'react';
import { Sun, Moon, Radio, Monitor } from 'lucide-react';
import { api } from './utils/api';
import { User, SystemSettings, WeighmentTransaction, WeighingControllerSettings } from './types';
import { openDriverDisplayWindow } from './utils/telemetryChannel';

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
import DriverScoreboardModal from './components/DriverScoreboardModal';
import DriverLiveDisplay from './components/DriverLiveDisplay';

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

  // Day / Night High-Contrast Booth Theme
  const [theme, setTheme] = useState<'day' | 'night'>(() => {
    try {
      return (localStorage.getItem('weighbridge_theme') as 'day' | 'night') || 'day';
    } catch {
      return 'day';
    }
  });

  const [showGlobalScoreboard, setShowGlobalScoreboard] = useState(false);

  const toggleTheme = () => {
    const next = theme === 'day' ? 'night' : 'day';
    setTheme(next);
    try {
      localStorage.setItem('weighbridge_theme', next);
    } catch {}
  };
  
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
  const [clockTime, setClockTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setClockTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Global F3 & F11 listeners for Theme & Scoreboard
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      // Don't intercept if activeView is weighment, since weighment handles its own contextual F3/F11
      if (activeView === 'weighment') return;

      if (e.key === 'F3') {
        e.preventDefault();
        toggleTheme();
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        setShowGlobalScoreboard(prev => !prev);
        return;
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [activeView, theme]);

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

  // Check if this window was opened as a dedicated 2nd monitor Driver Display
  const isDriverDisplayRoute = typeof window !== 'undefined' && (
    window.location.search.includes('view=driver-display') ||
    window.location.hash.includes('driver-display') ||
    activeView === 'driver-display'
  );

  if (isDriverDisplayRoute) {
    return (
      <DriverLiveDisplay 
        isStandalone={true}
        onClose={() => {
          if (window.opener) {
            window.close();
          } else {
            // Remove search param
            const url = new URL(window.location.href);
            url.searchParams.delete('view');
            window.location.href = url.pathname;
          }
        }}
      />
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={handleLoginEstablish} />;
  }

  return (
    <div className={`flex h-screen overflow-hidden ${theme === 'night' ? 'theme-night bg-[#070A0F]' : 'bg-[#0F172A]'}`}>
      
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
      <div className={`flex-1 flex flex-col min-w-0 overflow-hidden relative font-sans ${theme === 'night' ? 'bg-[#070A0F] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'}`}>
        
        {/* UPPER STATUS BAR (CONTROL CABIN HEADER HUD) */}
        <header className={`${theme === 'night' ? 'bg-[#090E17] border-slate-800 text-white' : 'bg-white border-slate-950 text-slate-900'} border-b-2 px-6 py-3.5 flex items-center justify-between z-10 shrink-0 transition-colors`}>
          <div className="flex flex-col text-left">
            <h2 className="text-xs font-bold text-[#F97316] uppercase tracking-widest font-mono">
              DG WMS SYSTEM // OPERATIONAL STATUS
            </h2>
            <p className="text-sm font-extrabold mt-0.5">
              {systemSettings.companyName} — <span className="underline decoration-[#F97316] decoration-2">{systemSettings.weighbridgeName}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Driver Scoreboard Launch Button */}
            <button
              type="button"
              onClick={() => setShowGlobalScoreboard(true)}
              className="px-3 py-1.5 bg-[#F97316] hover:bg-orange-600 text-white rounded-lg border-2 border-slate-950 text-xs font-mono font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none transition"
              title="Launch Driver Remote LED Scoreboard Display [F11]"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Scoreboard</span>
              <kbd className="bg-black/30 px-1 py-0.2 rounded text-[9px] border border-white/20">F11</kbd>
            </button>

            {/* Pop out to 2nd Monitor directly */}
            <button
              type="button"
              onClick={async () => {
                await openDriverDisplayWindow();
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg border-2 border-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none transition"
              title="Pop-out Live Driver Display onto Secondary Monitor (HDMI / Dual Screen)"
            >
              <Monitor className="w-3.5 h-3.5 text-[#F97316]" />
              <span className="hidden sm:inline">2nd Monitor Pop-Out</span>
            </button>

            {/* Day / Night High-Contrast Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className={`px-3 py-1.5 rounded-lg border-2 text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none ${
                theme === 'night'
                  ? 'bg-slate-900 text-amber-300 border-amber-500/70 hover:bg-slate-800'
                  : 'bg-white text-slate-800 border-slate-950 hover:bg-slate-100'
              }`}
              title="Toggle Day / Night High-Contrast Booth Mode [F3]"
            >
              {theme === 'night' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden md:inline">Night Mode</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-600" />
                  <span className="hidden md:inline">Day Mode</span>
                </>
              )}
              <kbd className="bg-slate-950/20 px-1 py-0.2 rounded text-[9px] border border-current/30">F3</kbd>
            </button>

            {/* UTC Status live clock */}
            <div className="hidden lg:flex flex-col text-right font-mono text-[10px] text-slate-400 font-bold">
              <span className="uppercase text-[#F97316]">TERMINAL ACTIVE</span>
              <span>{clockTime.toLocaleTimeString()} &bull; {clockTime.toLocaleDateString()}</span>
            </div>

            {/* Micro role badge */}
            <div className={`border-2 rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-[2px_2px_0px_#000] ${
              theme === 'night' ? 'bg-[#0B1120] border-slate-700 text-white' : 'bg-white border-slate-950 text-slate-900'
            }`}>
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse border border-slate-950"></div>
              <div className="text-left leading-none">
                <p className="text-[10px] font-black uppercase">{user.username}</p>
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
                theme={theme}
                onToggleTheme={toggleTheme}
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

      {/* 4. DRIVER REMOTE SCOREBOARD MODAL (GLOBAL LAUNCHER) */}
      {showGlobalScoreboard && (
        <DriverScoreboardModal
          isOpen={showGlobalScoreboard}
          onClose={() => setShowGlobalScoreboard(false)}
          liveWeight={transactions[0]?.netWeight || 28450}
          isStable={true}
          vehicleNumber={transactions[0]?.vehicleNumber || 'MH12AB1234'}
          customerName={transactions[0]?.customerName || 'Ultratech Cement Ltd'}
          materialName={transactions[0]?.materialName || 'Limestone 20mm'}
          firstWeight={transactions[0]?.firstWeight || 38200}
          secondWeight={transactions[0]?.secondWeight || 9750}
          netWeight={transactions[0]?.netWeight || 28450}
          transactionNo={transactions[0]?.transactionNo || 'WB-2026-0042'}
          systemSettings={systemSettings}
        />
      )}

    </div>
  );
}
