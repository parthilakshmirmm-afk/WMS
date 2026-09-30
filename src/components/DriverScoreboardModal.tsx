import React, { useState, useEffect } from 'react';
import { 
  Maximize2, Minimize2, ExternalLink, X, ShieldCheck, AlertTriangle, 
  Truck, ArrowRight, Radio, Eye, CheckCircle2, Sliders, Moon, Sun,
  Layers, Clock, Sparkles
} from 'lucide-react';
import { SystemSettings } from '../types';

interface DriverScoreboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  liveWeight: number;
  isStable: boolean;
  vehicleNumber?: string;
  customerName?: string;
  materialName?: string;
  firstWeight?: number;
  secondWeight?: number;
  netWeight?: number;
  transactionNo?: string;
  systemSettings: SystemSettings | null;
}

export type LedColor = 'emerald' | 'amber' | 'ruby' | 'white';
export type ScoreboardDisplayTheme = 'night' | 'day-sunlight';

export default function DriverScoreboardModal({
  isOpen,
  onClose,
  liveWeight,
  isStable,
  vehicleNumber,
  customerName,
  materialName,
  firstWeight,
  secondWeight,
  netWeight,
  transactionNo,
  systemSettings
}: DriverScoreboardModalProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [ledColor, setLedColor] = useState<LedColor>(() => {
    try {
      return (localStorage.getItem('scoreboard_led_color') as LedColor) || 'emerald';
    } catch {
      return 'emerald';
    }
  });

  const [displayTheme, setDisplayTheme] = useState<ScoreboardDisplayTheme>(() => {
    try {
      return (localStorage.getItem('scoreboard_display_theme') as ScoreboardDisplayTheme) || 'night';
    } catch {
      return 'night';
    }
  });

  const [popoutNotice, setPopoutNotice] = useState<string>('');
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Keyboard shortcut listener inside modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape closes modal (if not exiting native fullscreen)
      if (e.key === 'Escape') {
        if (!document.fullscreenElement) {
          onClose();
        }
        return;
      }

      // 'D' or 'd' toggles Day Sunlight / Night mode
      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        toggleDisplayTheme();
        return;
      }

      // 'C' or 'c' cycles LED color
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        cycleLedColor();
        return;
      }

      // 'F11' toggles fullscreen
      if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, displayTheme, ledColor]);

  // Toggle Day Sunlight vs Night Theme
  const toggleDisplayTheme = () => {
    const next: ScoreboardDisplayTheme = displayTheme === 'night' ? 'day-sunlight' : 'night';
    setDisplayTheme(next);
    try {
      localStorage.setItem('scoreboard_display_theme', next);
    } catch {}
  };

  // Cycle LED Color
  const cycleLedColor = () => {
    const colors: LedColor[] = ['emerald', 'amber', 'ruby', 'white'];
    const nextIdx = (colors.indexOf(ledColor) + 1) % colors.length;
    const next = colors[nextIdx];
    setLedColor(next);
    try {
      localStorage.setItem('scoreboard_led_color', next);
    } catch {}
  };

  const handleSelectColor = (col: LedColor) => {
    setLedColor(col);
    try {
      localStorage.setItem('scoreboard_led_color', col);
    } catch {}
  };

  // Handle Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Dual-Monitor Pop-out Window
  const openPopoutWindow = () => {
    try {
      const win = window.open(
        '',
        'DriverScoreboard',
        'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
      );
      if (!win) {
        setPopoutNotice('Pop-up was blocked by browser. Please enable pop-ups for dual-monitor driver scoreboard.');
        setTimeout(() => setPopoutNotice(''), 5000);
        return;
      }

      win.document.title = `Driver Remote Display - ${systemSettings?.weighbridgeName || 'Weighbridge'}`;
      win.document.body.style.margin = '0';
      win.document.body.style.backgroundColor = displayTheme === 'day-sunlight' ? '#FEF08A' : '#05070B';
      win.document.body.style.color = displayTheme === 'day-sunlight' ? '#0F172A' : '#ffffff';
      win.document.body.style.fontFamily = 'monospace';
      win.document.body.style.overflow = 'hidden';

      const isDay = displayTheme === 'day-sunlight';
      const weightColor = isDay 
        ? '#020617' 
        : (ledColor === 'emerald' ? '#10b981' : ledColor === 'amber' ? '#f59e0b' : ledColor === 'ruby' ? '#f43f5e' : '#f8fafc');
      const trafficLight = isStable ? '🟢 PROCEED / EXIT' : '🔴 WAIT / WEIGHING';
      const trafficBg = isDay ? '#1E293B' : '#0F172A';

      win.document.body.innerHTML = `
        <div style="display:flex; flex-direction:column; height:100vh; justify-content:space-between; padding:32px; box-sizing:border-box; background:${isDay ? '#FEF08A' : 'radial-gradient(circle at center, #0B1120 0%, #05070B 100%)'}; font-family:JetBrains Mono, monospace;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid ${isDay ? '#020617' : '#1e293b'}; padding-bottom:16px;">
            <div>
              <div style="font-size:22px; font-weight:900; color:#f97316; letter-spacing:2px; text-transform:uppercase;">
                ${systemSettings?.companyName || 'DG MINERALS & CEMENT CORP'}
              </div>
              <div style="font-size:14px; color:${isDay ? '#334155' : '#94a3b8'}; font-weight:800; text-transform:uppercase;">
                ${systemSettings?.weighbridgeName || 'SCALE TERMINAL #1'} &bull; OUTDOOR DRIVER SCOREBOARD
              </div>
            </div>
            <div style="font-size:18px; font-weight:900; background:${trafficBg}; padding:10px 24px; border-radius:10px; border:2px solid ${isDay ? '#020617' : '#334155'}; color:#ffffff;">
              ${trafficLight}
            </div>
          </div>

          <div style="text-align:center; padding:20px 0;">
            <div style="font-size:160px; font-weight:900; color:${weightColor}; line-height:1; letter-spacing:4px; ${isDay ? 'text-shadow: 4px 4px 0px rgba(0,0,0,0.15);' : `text-shadow: 0 0 50px ${weightColor}40;`}">
              ${liveWeight.toLocaleString()} <span style="font-size:48px; color:${isDay ? '#334155' : '#64748b'};">kg</span>
            </div>
            <div style="font-size:26px; font-weight:900; color:${isDay ? '#020617' : '#e2e8f0'}; margin-top:24px; letter-spacing:3px;">
              ${isStable ? '✔ STABLE WEIGHT CERTIFIED [S]' : '⚠ VEHICLE IN MOTION - KEEP VEHICLE STILL [M]'}
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:20px; background:${isDay ? '#ffffff' : '#0F172A'}; padding:24px; border-radius:14px; border:3px solid ${isDay ? '#020617' : '#1e293b'}; box-shadow:${isDay ? '6px 6px 0px #020617' : 'none'};">
            <div>
              <div style="font-size:11px; color:${isDay ? '#64748B' : '#94a3b8'}; text-transform:uppercase; font-weight:800;">Vehicle Registration</div>
              <div style="font-size:28px; font-weight:900; color:#f97316;">${vehicleNumber || 'NO TRUCK ON SCALE'}</div>
            </div>
            <div>
              <div style="font-size:11px; color:${isDay ? '#64748B' : '#94a3b8'}; text-transform:uppercase; font-weight:800;">Cargo Material</div>
              <div style="font-size:24px; font-weight:900; color:${isDay ? '#020617' : '#ffffff'};">${materialName || 'UNSPECIFIED'}</div>
            </div>
            <div>
              <div style="font-size:11px; color:${isDay ? '#64748B' : '#94a3b8'}; text-transform:uppercase; font-weight:800;">Customer / Consignee</div>
              <div style="font-size:22px; font-weight:900; color:${isDay ? '#020617' : '#ffffff'}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${customerName || 'GENERAL CLIENT'}</div>
            </div>
          </div>
        </div>
      `;
    } catch {
      setPopoutNotice('Unable to launch popout window. Using in-app driver display.');
      setTimeout(() => setPopoutNotice(''), 4000);
    }
  };

  if (!isOpen) return null;

  // LED Color mapping for Night Mode
  const nightColorStyles = {
    emerald: {
      text: 'text-emerald-400',
      glow: 'shadow-[0_0_50px_rgba(52,211,153,0.35)]',
      border: 'border-emerald-500/50',
      annunciator: 'bg-emerald-500 text-slate-950 shadow-[0_0_15px_#10b981]'
    },
    amber: {
      text: 'text-amber-400',
      glow: 'shadow-[0_0_50px_rgba(251,191,36,0.35)]',
      border: 'border-amber-500/50',
      annunciator: 'bg-amber-500 text-slate-950 shadow-[0_0_15px_#f59e0b]'
    },
    ruby: {
      text: 'text-rose-500',
      glow: 'shadow-[0_0_50px_rgba(244,63,94,0.35)]',
      border: 'border-rose-500/50',
      annunciator: 'bg-rose-500 text-slate-950 shadow-[0_0_15px_#f43f5e]'
    },
    white: {
      text: 'text-slate-100',
      glow: 'shadow-[0_0_50px_rgba(255,255,255,0.35)]',
      border: 'border-slate-400/50',
      annunciator: 'bg-white text-slate-950 shadow-[0_0_15px_#ffffff]'
    }
  };

  const isDayMode = displayTheme === 'day-sunlight';
  const activeNightStyle = nightColorStyles[ledColor];

  return (
    <div 
      id="driver-scoreboard-modal" 
      className={`fixed inset-0 z-50 flex flex-col font-mono select-none overflow-hidden animate-in fade-in duration-150 ${
        isDayMode ? 'bg-[#FEF08A] text-slate-950' : 'bg-black/95 text-slate-100'
      }`}
    >
      
      {/* 1. SCOREBOARD TOP CONTROL BAR */}
      <div className={`px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b-2 transition-colors ${
        isDayMode 
          ? 'bg-amber-300 border-slate-950 text-slate-950' 
          : 'bg-[#090D16] border-slate-800 text-slate-300'
      }`}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#F97316] animate-pulse" />
            <h2 className={`text-sm font-black tracking-wider uppercase font-display ${isDayMode ? 'text-slate-950' : 'text-white'}`}>
              Driver Remote Scoreboard Display
            </h2>
          </div>
          <span className={`text-xs hidden sm:inline ${isDayMode ? 'text-slate-800 font-bold' : 'text-slate-500'}`}>
            &bull; High-Visibility Scale Telemetry
          </span>
        </div>

        {/* Display Controls: Day/Night, Colors, Popout, Fullscreen, Close */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Day Sunlight / Night Mode Toggle */}
          <div className={`flex items-center p-1 rounded-xl border-2 ${
            isDayMode 
              ? 'bg-amber-200 border-slate-950' 
              : 'bg-slate-900 border-slate-800'
          }`}>
            <button
              type="button"
              onClick={() => {
                setDisplayTheme('day-sunlight');
                try { localStorage.setItem('scoreboard_display_theme', 'day-sunlight'); } catch {}
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase flex items-center gap-1.5 transition-all ${
                isDayMode
                  ? 'bg-slate-950 text-amber-300 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Day Sunlight High-Contrast Mode [D] (Optimized for outdoor sunlight readability)"
            >
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Sunlight Day</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDisplayTheme('night');
                try { localStorage.setItem('scoreboard_display_theme', 'night'); } catch {}
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase flex items-center gap-1.5 transition-all ${
                !isDayMode
                  ? 'bg-slate-800 text-white shadow-sm ring-1 ring-slate-700'
                  : 'text-slate-800 hover:text-slate-950'
              }`}
              title="Night Anti-Glare Mode [D] (Dark obsidian glow to prevent cabin glare)"
            >
              <Moon className="w-3.5 h-3.5 text-amber-300" />
              <span>Anti-Glare Night</span>
            </button>
          </div>

          {/* LED Color selector (Visible in Night Mode) */}
          {!isDayMode && (
            <div className="hidden lg:flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold px-1.5">LED Matrix:</span>
              {[
                { id: 'emerald', bg: 'bg-emerald-500', title: 'Green Matrix (Standard Highway)' },
                { id: 'amber', bg: 'bg-amber-400', title: 'Industrial Amber (Quarry Standard)' },
                { id: 'ruby', bg: 'bg-rose-500', title: 'Ruby Red (Refinery Standard)' },
                { id: 'white', bg: 'bg-white', title: 'High-Contrast White (Modern LED)' },
              ].map(col => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectColor(col.id as LedColor)}
                  className={`w-5 h-5 rounded-full ${col.bg} transition-all ${
                    ledColor === col.id ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-60 hover:opacity-100'
                  }`}
                  title={col.title}
                />
              ))}
            </div>
          )}

          {/* Popout Window button */}
          <button
            type="button"
            onClick={openPopoutWindow}
            className={`px-3 py-1.5 rounded-xl text-xs font-black font-mono uppercase flex items-center gap-1.5 border-2 transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
              isDayMode 
                ? 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="Open scoreboard in a standalone pop-up window (ideal for secondary driver-facing HDMI monitor)"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F97316]" />
            <span className="hidden sm:inline">Pop-Out Window</span>
          </button>

          {/* Fullscreen button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`p-1.5 rounded-xl text-xs font-bold border-2 transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
              isDayMode 
                ? 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title={isFullscreen ? "Exit Fullscreen [F11]" : "Enter Fullscreen Mode [F11]"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white border-2 border-slate-950 rounded-xl text-xs font-black transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ml-1"
            title="Close Scoreboard [Esc]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {popoutNotice && (
        <div className="bg-amber-100 border-b-2 border-slate-950 p-2 text-center text-xs font-bold text-amber-950">
          {popoutNotice}
        </div>
      )}

      {/* 2. SCOREBOARD MAIN VIEWPORT (Massive High-Visibility Outdoor Display) */}
      <div className="flex-1 flex flex-col justify-between p-6 md:p-10 max-w-7xl mx-auto w-full relative">
        
        {/* Subtle grid lines background overlay */}
        <div className={`absolute inset-0 pointer-events-none bg-[size:32px_32px] ${
          isDayMode 
            ? 'bg-[linear-gradient(to_right,#0000000a_1px,transparent_1px),linear-gradient(to_bottom,#0000000a_1px,transparent_1px)]'
            : 'bg-[linear-gradient(to_right,#1e293b10_1px,transparent_1px),linear-gradient(to_bottom,#1e293b10_1px,transparent_1px)]'
        }`} />

        {/* TOP STATUS HEADER & INDUSTRIAL SEMAPHORE TRAFFIC SIGNAL */}
        <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 z-10 border-b-2 pb-5 ${
          isDayMode ? 'border-slate-950' : 'border-slate-900'
        }`}>
          <div>
            <span className="text-xs font-black text-[#F97316] uppercase tracking-widest block font-display">
              {systemSettings?.companyName || 'DG MINERALS & CEMENT CORP'}
            </span>
            <h1 className={`text-xl md:text-2xl font-black uppercase tracking-tight mt-0.5 ${
              isDayMode ? 'text-slate-950' : 'text-white'
            }`}>
              {systemSettings?.weighbridgeName || 'WEIGHBRIDGE TERMINAL GATE 1'}
            </h1>
          </div>

          {/* Industrial Driver Traffic Signal / Semaphore HUD */}
          <div className={`flex items-center gap-4 px-5 py-2.5 rounded-2xl border-2 shadow-xl ${
            isDayMode 
              ? 'bg-white border-slate-950 shadow-[4px_4px_0px_#000]' 
              : 'bg-[#0A0E17] border-slate-800'
          }`}>
            {/* Traffic Signal Lights */}
            <div className="flex items-center gap-2 border-r-2 border-slate-300 dark:border-slate-800 pr-4">
              {/* Red Light */}
              <div 
                className={`w-6 h-6 rounded-full border-2 border-slate-950 flex items-center justify-center transition-all ${
                  !isStable 
                    ? 'bg-rose-600 shadow-[0_0_20px_#f43f5e] ring-2 ring-rose-400 animate-pulse' 
                    : 'bg-rose-950/30 opacity-30'
                }`}
                title="Stop / Weighing"
              />
              {/* Green Light */}
              <div 
                className={`w-6 h-6 rounded-full border-2 border-slate-950 flex items-center justify-center transition-all ${
                  isStable 
                    ? 'bg-emerald-500 shadow-[0_0_20px_#10b981] ring-2 ring-emerald-300' 
                    : 'bg-emerald-950/30 opacity-30'
                }`}
                title="Proceed / Go"
              />
            </div>

            {/* Instruction Sign */}
            <div className="text-left">
              <span className={`text-[10px] font-black uppercase tracking-wider block ${
                isDayMode ? 'text-slate-600' : 'text-slate-500'
              }`}>
                Driver Instruction
              </span>
              <span className={`text-base md:text-lg font-black uppercase tracking-wider ${
                isStable 
                  ? (isDayMode ? 'text-emerald-700' : 'text-emerald-400')
                  : (isDayMode ? 'text-amber-800 animate-pulse' : 'text-amber-400 animate-pulse')
              }`}>
                {isStable ? '🟢 PROCEED / EXIT SCALE' : '🔴 STOP / WEIGHING'}
              </span>
            </div>
          </div>
        </div>

        {/* CORE GIANT WEIGHT INDICATOR DISPLAY */}
        <div className="my-auto py-8 text-center flex flex-col items-center justify-center z-10">
          
          {/* Annunciators bar: S (Stable), M (Motion), Z (Zero) */}
          <div className="flex items-center gap-3 mb-4">
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 ${
              isStable 
                ? (isDayMode ? 'bg-emerald-600 text-white border-slate-950 shadow-[2px_2px_0px_#000]' : 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_15px_#10b981]')
                : (isDayMode ? 'bg-amber-100 text-slate-500 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [S] STABLE
            </span>
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 ${
              !isStable 
                ? (isDayMode ? 'bg-amber-400 text-slate-950 border-slate-950 animate-pulse shadow-[2px_2px_0px_#000]' : 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_15px_#f59e0b] animate-pulse')
                : (isDayMode ? 'bg-amber-100 text-slate-500 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [M] MOTION
            </span>
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 ${
              liveWeight === 0 
                ? (isDayMode ? 'bg-blue-600 text-white border-slate-950' : 'bg-blue-400 text-slate-950 border-blue-300 shadow-[0_0_15px_#60a5fa]')
                : (isDayMode ? 'bg-amber-100 text-slate-500 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [Z] ZERO
            </span>
          </div>

          {/* Ultra Giant Numerals */}
          <div className="flex items-baseline justify-center gap-4">
            <span 
              className={`text-7xl sm:text-9xl md:text-[140px] lg:text-[160px] font-black tracking-tight leading-none transition-all ${
                isDayMode 
                  ? 'text-slate-950 drop-shadow-[4px_4px_0px_rgba(0,0,0,0.12)]' 
                  : activeNightStyle.text
              }`}
              style={{
                textShadow: isDayMode 
                  ? 'none'
                  : isStable 
                    ? '0 0 40px rgba(16, 185, 129, 0.4), 0 0 80px rgba(16, 185, 129, 0.15)' 
                    : '0 0 40px rgba(245, 158, 11, 0.4)'
              }}
            >
              {liveWeight.toLocaleString()}
            </span>
            <span className={`text-2xl sm:text-4xl md:text-5xl font-black uppercase ${
              isDayMode ? 'text-slate-700' : 'text-slate-600'
            }`}>
              kg
            </span>
          </div>

          {/* Metric Tons Secondary Sub-Indicator */}
          <div className={`text-xl sm:text-2xl font-bold font-mono mt-2 ${
            isDayMode ? 'text-slate-800' : 'text-slate-400'
          }`}>
            {(liveWeight / 1000).toFixed(2)} <span className={`text-sm uppercase font-black ${isDayMode ? 'text-slate-600' : 'text-slate-500'}`}>Metric Tons (MT)</span>
          </div>

          {/* Dynamic Guidance Banner */}
          <div className="mt-6 max-w-xl mx-auto w-full">
            {isStable ? (
              <div className={`px-6 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 border-2 ${
                isDayMode
                  ? 'bg-emerald-100 border-slate-950 text-emerald-950 shadow-[3px_3px_0px_#000]'
                  : 'bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
              }`}>
                <CheckCircle2 className={`w-5 h-5 shrink-0 ${isDayMode ? 'text-emerald-700' : 'text-emerald-400'}`} />
                <span>SCALE STABILIZED & CERTIFIED &bull; READY FOR DISPATCH</span>
              </div>
            ) : (
              <div className={`px-6 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 border-2 animate-pulse ${
                isDayMode
                  ? 'bg-amber-100 border-slate-950 text-amber-950 shadow-[3px_3px_0px_#000]'
                  : 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
              }`}>
                <AlertTriangle className={`w-5 h-5 shrink-0 ${isDayMode ? 'text-amber-700' : 'text-amber-400'}`} />
                <span>VEHICLE IN MOTION &bull; CUT ENGINE & WAIT FOR STABLE SIGNAL</span>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM ACTIVE VEHICLE & MANIFEST TELEMETRY STRIP */}
        <div className={`z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-5 rounded-2xl border-2 ${
          isDayMode
            ? 'bg-white border-slate-950 shadow-[6px_6px_0px_#000]'
            : 'bg-[#0A0F1A] border-slate-800 shadow-2xl'
        }`}>
          
          {/* Vehicle Number */}
          <div className="space-y-1">
            <span className={`text-[10px] font-black uppercase tracking-wider block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              Vehicle Plate Registration
            </span>
            <p className="text-2xl font-black font-mono text-[#F97316] tracking-tight truncate">
              {vehicleNumber || 'NO VEHICLE DETECTED'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              RFID UHF & ANPR Camera Sync
            </span>
          </div>

          {/* Cargo Material */}
          <div className="space-y-1">
            <span className={`text-[10px] font-black uppercase tracking-wider block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              Cargo Material Line
            </span>
            <p className={`text-xl font-black tracking-tight truncate ${
              isDayMode ? 'text-slate-950' : 'text-white'
            }`}>
              {materialName || 'GENERAL GOODS'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              Certified Commercial Payload
            </span>
          </div>

          {/* Customer / Company */}
          <div className="space-y-1">
            <span className={`text-[10px] font-black uppercase tracking-wider block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              Consignee / Client Party
            </span>
            <p className={`text-lg font-black tracking-tight truncate ${
              isDayMode ? 'text-slate-900' : 'text-slate-200'
            }`}>
              {customerName || 'REGISTERED CLIENT'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              Verified Master Registry
            </span>
          </div>

          {/* Weight Breakdown */}
          <div className={`space-y-1 sm:col-span-2 lg:col-span-1 border-t sm:border-t-0 sm:border-l sm:pl-4 pt-2 sm:pt-0 ${
            isDayMode ? 'border-slate-300' : 'border-slate-800'
          }`}>
            <span className={`text-[10px] font-black uppercase tracking-wider block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              Docket Weight Computation
            </span>
            <div className={`text-xs font-bold space-y-0.5 ${
              isDayMode ? 'text-slate-700' : 'text-slate-300'
            }`}>
              {firstWeight ? (
                <div>1st Weight: <strong className={isDayMode ? 'text-slate-950' : 'text-white'}>{firstWeight.toLocaleString()} kg</strong></div>
              ) : (
                <div>Mode: <strong className="text-amber-600">First Weighment In-Progress</strong></div>
              )}
              {netWeight ? (
                <div className={`font-black text-sm ${isDayMode ? 'text-emerald-700' : 'text-emerald-400'}`}>
                  Net: {netWeight.toLocaleString()} kg
                </div>
              ) : null}
            </div>
            <span className={`text-[10px] font-mono block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              {clock.toLocaleTimeString()} &bull; UTC {clock.toLocaleDateString()}
            </span>
          </div>
        </div>

      </div>

    </div>
  );
}
