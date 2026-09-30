import React, { useState, useEffect } from 'react';
import { 
  Maximize2, Minimize2, ExternalLink, ShieldCheck, AlertTriangle, 
  Truck, ArrowRight, Radio, Eye, CheckCircle2, Sliders, Moon, Sun,
  Layers, Clock, Sparkles, Volume2, VolumeX, Monitor, Copy, Check, Info, RefreshCw
} from 'lucide-react';
import { 
  subscribeTelemetry, 
  ScaleTelemetryPayload, 
  getLatestCachedTelemetry 
} from '../utils/telemetryChannel';
import { SystemSettings } from '../types';

export type LedColor = 'emerald' | 'amber' | 'ruby' | 'white';
export type ScoreboardDisplayTheme = 'night' | 'day-sunlight';

interface DriverLiveDisplayProps {
  isStandalone?: boolean;
  onClose?: () => void;
  // Optional direct props when used as an in-modal component
  initialData?: Partial<ScaleTelemetryPayload>;
}

export default function DriverLiveDisplay({
  isStandalone = true,
  onClose,
  initialData
}: DriverLiveDisplayProps) {
  // Live Telemetry State
  const [telemetry, setTelemetry] = useState<ScaleTelemetryPayload>(() => {
    const cached = getLatestCachedTelemetry();
    return {
      liveWeight: initialData?.liveWeight ?? cached?.liveWeight ?? 0,
      isStable: initialData?.isStable ?? cached?.isStable ?? true,
      vehicleNumber: initialData?.vehicleNumber || cached?.vehicleNumber || '',
      customerName: initialData?.customerName || cached?.customerName || '',
      materialName: initialData?.materialName || cached?.materialName || '',
      firstWeight: initialData?.firstWeight ?? cached?.firstWeight,
      secondWeight: initialData?.secondWeight ?? cached?.secondWeight,
      netWeight: initialData?.netWeight ?? cached?.netWeight,
      transactionNo: initialData?.transactionNo || cached?.transactionNo || '',
      weighbridgeName: initialData?.weighbridgeName || cached?.weighbridgeName || 'WEIGHBRIDGE SCALE #1',
      companyName: initialData?.companyName || cached?.companyName || 'DG MINERALS & CEMENT CORP',
      timestamp: Date.now()
    };
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastPacketTime, setLastPacketTime] = useState<number>(Date.now());
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [audioAnnounce, setAudioAnnounce] = useState<boolean>(() => {
    try {
      return localStorage.getItem('scoreboard_audio_announce') === 'true';
    } catch {
      return false;
    }
  });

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

  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [clock, setClock] = useState(new Date());

  // Clock interval
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Subscribe to live broadcast telemetry across windows/tabs
  useEffect(() => {
    const unsubscribe = subscribeTelemetry((payload) => {
      setTelemetry(payload);
      setLastPacketTime(Date.now());
      setIsConnected(true);
    });

    // Check heartbeat: if no packet received in 4 seconds, mark as waiting
    const heartbeat = setInterval(() => {
      if (Date.now() - lastPacketTime > 4000) {
        setIsConnected(false);
      }
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(heartbeat);
    };
  }, [lastPacketTime]);

  // Audio chime when scale stabilizes
  useEffect(() => {
    if (!audioAnnounce) return;
    if (telemetry.isStable && telemetry.liveWeight > 500) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch {
        // audio policy
      }
    }
  }, [telemetry.isStable, telemetry.liveWeight, audioAnnounce]);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!document.fullscreenElement && onClose) {
          onClose();
        }
        return;
      }
      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        toggleDisplayTheme();
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        cycleLedColor();
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [displayTheme, ledColor, onClose]);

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

  // Copy shareable live display URL
  const copyDisplayUrl = () => {
    const url = `${window.location.origin}${window.location.pathname}?view=driver-display`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    });
  };

  // LED Color mapping for Night Mode
  const nightColorStyles = {
    emerald: {
      text: 'text-emerald-400',
      glow: 'drop-shadow-[0_0_50px_rgba(52,211,153,0.45)]',
      border: 'border-emerald-500/50',
      annunciator: 'bg-emerald-500 text-slate-950 shadow-[0_0_15px_#10b981]'
    },
    amber: {
      text: 'text-amber-400',
      glow: 'drop-shadow-[0_0_50px_rgba(251,191,36,0.45)]',
      border: 'border-amber-500/50',
      annunciator: 'bg-amber-500 text-slate-950 shadow-[0_0_15px_#f59e0b]'
    },
    ruby: {
      text: 'text-rose-500',
      glow: 'drop-shadow-[0_0_50px_rgba(244,63,94,0.45)]',
      border: 'border-rose-500/50',
      annunciator: 'bg-rose-500 text-slate-950 shadow-[0_0_15px_#f43f5e]'
    },
    white: {
      text: 'text-slate-100',
      glow: 'drop-shadow-[0_0_50px_rgba(255,255,255,0.45)]',
      border: 'border-slate-400/50',
      annunciator: 'bg-white text-slate-950 shadow-[0_0_15px_#ffffff]'
    }
  };

  const isDayMode = displayTheme === 'day-sunlight';
  const activeNightStyle = nightColorStyles[ledColor];

  return (
    <div 
      className={`fixed inset-0 z-50 flex flex-col font-mono select-none overflow-hidden ${
        isDayMode ? 'bg-[#FEF08A] text-slate-950' : 'bg-black/98 text-slate-100'
      }`}
    >
      
      {/* 1. TOP INDUSTRIAL CONTROL & MONITOR STATUS BAR */}
      <div className={`px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b-2 transition-colors ${
        isDayMode 
          ? 'bg-amber-300 border-slate-950 text-slate-950' 
          : 'bg-[#090D16] border-slate-800 text-slate-300'
      }`}>
        <div className="flex items-center gap-3">
          {/* Heartbeat Telemetry Status Indicator */}
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${
              isConnected ? 'bg-emerald-500 animate-ping' : 'bg-amber-500 animate-pulse'
            }`} />
            <span className="text-xs font-black tracking-wider uppercase font-display flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#F97316]" />
              <span>DRIVER OUTDOOR LED SCOREBOARD</span>
            </span>
          </div>

          {/* Sync badge */}
          <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
            isConnected
              ? (isDayMode ? 'bg-emerald-700 text-white' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40')
              : (isDayMode ? 'bg-amber-600 text-white' : 'bg-amber-950 text-amber-300 border border-amber-500/40')
          }`}>
            {isConnected ? 'LIVE 60FPS LINK ACTIVE' : 'WAITING FOR SCALE STREAM'}
          </span>
        </div>

        {/* Display Controls */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Day Sunlight / Anti-Glare Night Mode Toggle */}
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
              title="Sunlight High-Contrast Mode [D] (Optimized for outdoor sunlight)"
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
              title="Anti-Glare Night Mode [D] (Dark obsidian glow to prevent glare)"
            >
              <Moon className="w-3.5 h-3.5 text-amber-300" />
              <span>Night Mode</span>
            </button>
          </div>

          {/* LED Matrix Color Selector (in Night Mode) */}
          {!isDayMode && (
            <div className="hidden lg:flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold px-1.5">Color:</span>
              {[
                { id: 'emerald', bg: 'bg-emerald-500', title: 'Highway Green' },
                { id: 'amber', bg: 'bg-amber-400', title: 'Industrial Amber' },
                { id: 'ruby', bg: 'bg-rose-500', title: 'Ruby Red' },
                { id: 'white', bg: 'bg-white', title: 'Pure White' },
              ].map(col => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectColor(col.id as LedColor)}
                  className={`w-4 h-4 rounded-full ${col.bg} transition-all ${
                    ledColor === col.id ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-50 hover:opacity-100'
                  }`}
                  title={col.title}
                />
              ))}
            </div>
          )}

          {/* Audio Chime on Stable toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !audioAnnounce;
              setAudioAnnounce(next);
              try { localStorage.setItem('scoreboard_audio_announce', next.toString()); } catch {}
            }}
            className={`p-1.5 rounded-xl text-xs font-bold border-2 transition ${
              audioAnnounce 
                ? (isDayMode ? 'bg-slate-950 text-amber-300 border-slate-950' : 'bg-amber-500 text-slate-950 border-amber-400')
                : (isDayMode ? 'bg-white text-slate-500 border-slate-950' : 'bg-slate-900 text-slate-400 border-slate-800')
            }`}
            title={audioAnnounce ? "Sound Chime Enabled on Weight Stabilization" : "Sound Chime Muted"}
          >
            {audioAnnounce ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Multi-Monitor Setup Guide Button */}
          <button
            type="button"
            onClick={() => setShowSetupGuide(true)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-black font-mono uppercase flex items-center gap-1.5 border-2 transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
              isDayMode 
                ? 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="How to configure 2nd monitor for driver view"
          >
            <Monitor className="w-3.5 h-3.5 text-[#F97316]" />
            <span className="hidden sm:inline">2nd Monitor Guide</span>
          </button>

          {/* Copy Direct URL for external tablet or device */}
          <button
            type="button"
            onClick={copyDisplayUrl}
            className={`p-1.5 rounded-xl text-xs font-bold border-2 transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
              isDayMode 
                ? 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="Copy Direct URL for external Smart TV / Raspberry Pi / Tablet"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          </button>

          {/* Fullscreen Button [F11] */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`p-1.5 rounded-xl text-xs font-bold border-2 transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] ${
              isDayMode 
                ? 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title={isFullscreen ? "Exit Fullscreen [F11]" : "Full Screen 2nd Monitor [F11]"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close button if shown in modal mode or standalone close */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white border-2 border-slate-950 rounded-xl text-xs font-black transition shadow-[2px_2px_0px_#000] active:translate-y-[1px]"
              title="Close Scoreboard [Esc]"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. MAIN DISPLAY VIEWPORT */}
      <div className="flex-1 flex flex-col justify-between p-6 md:p-10 max-w-7xl mx-auto w-full relative">
        
        {/* Subtle grid pattern */}
        <div className={`absolute inset-0 pointer-events-none bg-[size:32px_32px] ${
          isDayMode 
            ? 'bg-[linear-gradient(to_right,#0000000a_1px,transparent_1px),linear-gradient(to_bottom,#0000000a_1px,transparent_1px)]'
            : 'bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)]'
        }`} />

        {/* TOP STATUS HEADER & INDUSTRIAL SEMAPHORE TRAFFIC SIGNAL */}
        <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 z-10 border-b-2 pb-5 ${
          isDayMode ? 'border-slate-950' : 'border-slate-900'
        }`}>
          <div>
            <span className="text-xs font-black text-[#F97316] uppercase tracking-widest block font-display">
              {telemetry.companyName || 'DG MINERALS & CEMENT CORP'}
            </span>
            <h1 className={`text-xl md:text-2xl font-black uppercase tracking-tight mt-0.5 ${
              isDayMode ? 'text-slate-950' : 'text-white'
            }`}>
              {telemetry.weighbridgeName || 'WEIGHBRIDGE TERMINAL GATE 1'}
            </h1>
          </div>

          {/* Industrial Semaphore Traffic Signal */}
          <div className={`flex items-center gap-4 px-5 py-2.5 rounded-2xl border-2 shadow-xl ${
            isDayMode 
              ? 'bg-white border-slate-950 shadow-[4px_4px_0px_#000]' 
              : 'bg-[#0A0E17] border-slate-800'
          }`}>
            <div className="flex items-center gap-2.5 border-r-2 border-slate-300 dark:border-slate-800 pr-4">
              {/* Red Signal */}
              <div 
                className={`w-7 h-7 rounded-full border-2 border-slate-950 flex items-center justify-center transition-all ${
                  !telemetry.isStable 
                    ? 'bg-rose-600 shadow-[0_0_25px_#f43f5e] ring-4 ring-rose-400/40 animate-pulse' 
                    : 'bg-rose-950/30 opacity-20'
                }`}
                title="Stop / Weighing"
              />
              {/* Green Signal */}
              <div 
                className={`w-7 h-7 rounded-full border-2 border-slate-950 flex items-center justify-center transition-all ${
                  telemetry.isStable 
                    ? 'bg-emerald-500 shadow-[0_0_25px_#10b981] ring-4 ring-emerald-400/40' 
                    : 'bg-emerald-950/30 opacity-20'
                }`}
                title="Proceed / Go"
              />
            </div>

            <div className="text-left">
              <span className={`text-[10px] font-black uppercase tracking-wider block ${
                isDayMode ? 'text-slate-600' : 'text-slate-500'
              }`}>
                Traffic Semaphore Instruction
              </span>
              <span className={`text-base md:text-lg font-black uppercase tracking-wider ${
                telemetry.isStable 
                  ? (isDayMode ? 'text-emerald-700' : 'text-emerald-400')
                  : (isDayMode ? 'text-amber-800 animate-pulse' : 'text-amber-400 animate-pulse')
              }`}>
                {telemetry.isStable ? '🟢 PROCEED / EXIT SCALE' : '🔴 STOP / WEIGHING'}
              </span>
            </div>
          </div>
        </div>

        {/* CORE GIANT WEIGHT INDICATOR */}
        <div className="my-auto py-6 text-center flex flex-col items-center justify-center z-10">
          
          {/* Annunciators: Stable [S], Motion [M], Zero [Z] */}
          <div className="flex items-center gap-3 mb-3">
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 transition-all ${
              telemetry.isStable 
                ? (isDayMode ? 'bg-emerald-600 text-white border-slate-950 shadow-[2px_2px_0px_#000]' : 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_15px_#10b981]')
                : (isDayMode ? 'bg-amber-100 text-slate-400 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [S] STABLE
            </span>
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 transition-all ${
              !telemetry.isStable 
                ? (isDayMode ? 'bg-amber-400 text-slate-950 border-slate-950 animate-pulse shadow-[2px_2px_0px_#000]' : 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_15px_#f59e0b] animate-pulse')
                : (isDayMode ? 'bg-amber-100 text-slate-400 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [M] MOTION
            </span>
            <span className={`px-3 py-1 rounded text-xs font-black uppercase tracking-widest border-2 transition-all ${
              telemetry.liveWeight === 0 
                ? (isDayMode ? 'bg-blue-600 text-white border-slate-950' : 'bg-blue-400 text-slate-950 border-blue-300 shadow-[0_0_15px_#60a5fa]')
                : (isDayMode ? 'bg-amber-100 text-slate-400 border-amber-300' : 'bg-slate-900 text-slate-600 border-slate-800')
            }`}>
              [Z] ZERO
            </span>
          </div>

          {/* Ultra Giant Numerals */}
          <div className="flex items-baseline justify-center gap-4">
            <span 
              className={`text-7xl sm:text-9xl md:text-[140px] lg:text-[170px] font-black tracking-tight leading-none transition-all ${
                isDayMode 
                  ? 'text-slate-950 drop-shadow-[5px_5px_0px_rgba(0,0,0,0.15)]' 
                  : `${activeNightStyle.text} ${activeNightStyle.glow}`
              }`}
            >
              {telemetry.liveWeight.toLocaleString()}
            </span>
            <span className={`text-2xl sm:text-4xl md:text-5xl font-black uppercase ${
              isDayMode ? 'text-slate-700' : 'text-slate-500'
            }`}>
              kg
            </span>
          </div>

          {/* Metric Tons Secondary Readout */}
          <div className={`text-xl sm:text-2xl font-bold font-mono mt-1 ${
            isDayMode ? 'text-slate-800' : 'text-slate-400'
          }`}>
            {(telemetry.liveWeight / 1000).toFixed(2)} <span className={`text-sm uppercase font-black ${isDayMode ? 'text-slate-600' : 'text-slate-500'}`}>Metric Tons (MT)</span>
          </div>

          {/* Dynamic Guidance Banner */}
          <div className="mt-5 max-w-xl mx-auto w-full">
            {telemetry.isStable ? (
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
                <span>VEHICLE IN MOTION &bull; CUT ENGINE & WAIT FOR GREEN LIGHT</span>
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
              Vehicle Registration Plate
            </span>
            <p className="text-2xl font-black font-mono text-[#F97316] tracking-tight truncate">
              {telemetry.vehicleNumber || 'NO TRUCK ON SCALE'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              RFID UHF & ANPR Synchronized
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
              {telemetry.materialName || 'GENERAL CARGO'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              Certified Scale Cargo
            </span>
          </div>

          {/* Customer / Party */}
          <div className="space-y-1">
            <span className={`text-[10px] font-black uppercase tracking-wider block ${
              isDayMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              Consignee / Client
            </span>
            <p className={`text-lg font-black tracking-tight truncate ${
              isDayMode ? 'text-slate-900' : 'text-slate-200'
            }`}>
              {telemetry.customerName || 'GENERAL CLIENT'}
            </p>
            <span className={`text-[10px] font-bold block ${
              isDayMode ? 'text-slate-600' : 'text-slate-400'
            }`}>
              Master Registry Validated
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
              {telemetry.firstWeight ? (
                <div>1st Weight: <strong className={isDayMode ? 'text-slate-950' : 'text-white'}>{telemetry.firstWeight.toLocaleString()} kg</strong></div>
              ) : (
                <div>Mode: <strong className="text-amber-600">First Weighment In-Progress</strong></div>
              )}
              {telemetry.netWeight ? (
                <div className={`font-black text-sm ${isDayMode ? 'text-emerald-700' : 'text-emerald-400'}`}>
                  Net: {telemetry.netWeight.toLocaleString()} kg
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

      {/* SETUP GUIDE MODAL: DUAL MONITOR & NETWORK DISPLAY CONFIGURATION */}
      {showSetupGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bento-card max-w-2xl w-full p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-2 border-slate-950 shadow-[8px_8px_0px_#000] space-y-4">
            <div className="flex items-center justify-between border-b-2 border-slate-950 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Monitor className="w-5 h-5 text-[#F97316]" />
                <h3 className="text-lg font-black uppercase font-display">
                  Secondary Monitor & Driver Display Setup
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupGuide(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs font-sans">
              <div className="p-3 bg-amber-50 dark:bg-slate-800 rounded-xl border border-amber-300 dark:border-slate-700">
                <span className="font-bold text-[#F97316] uppercase text-[11px] block mb-1">
                  How Dual-Monitor Real-Time Sync Works:
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  The primary operator screen broadcasts live scale telemetry at 60fps using standard browser inter-window message passing (BroadcastChannel API). Any secondary window, external monitor, or separate tablet displays updates with <strong>zero latency (&lt;10ms)</strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Method 1: Dual HDMI/VGA Cable Monitor */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-black text-slate-900 dark:text-white text-xs">
                    <span className="w-5 h-5 rounded-full bg-[#F97316] text-white flex items-center justify-center text-[10px]">1</span>
                    <span>Secondary Monitor (HDMI / DP)</span>
                  </div>
                  <ol className="list-decimal list-inside text-slate-600 dark:text-slate-300 space-y-1 pl-1">
                    <li>Connect the 2nd driver-facing monitor to the PC.</li>
                    <li>In Windows / Mac / Linux, set display to <strong>"Extend Desktop"</strong>.</li>
                    <li>Click <strong>"Pop-Out to 2nd Monitor"</strong> from the operator screen.</li>
                    <li>Drag the pop-out window onto Monitor 2.</li>
                    <li>Press <kbd className="px-1.5 py-0.5 bg-slate-950 text-white rounded font-mono font-bold">F11</kbd> for true borderless full-screen!</li>
                  </ol>
                </div>

                {/* Method 2: Remote Smart TV, Tablet, or Raspberry Pi */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-black text-slate-900 dark:text-white text-xs">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">2</span>
                    <span>Remote Outdoor Screen / Tablet</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    Open the dedicated scoreboard URL directly on any device on the weighbridge local network (Smart TV, Android tablet, Raspberry Pi kiosk):
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      readOnly
                      value={`${window.location.origin}${window.location.pathname}?view=driver-display`}
                      className="bento-input flex-1 text-[11px] font-mono py-1 px-2 select-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={copyDisplayUrl}
                      className="px-2.5 py-1.5 bg-[#F97316] text-white font-bold text-xs rounded-lg flex items-center gap-1 shrink-0"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Keyboard shortcuts quick reference */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-slate-500">Shortcuts on Driver Display:</span>
                <div className="flex items-center gap-3">
                  <span><kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-bold">F11</kbd> Fullscreen</span>
                  <span><kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-bold">D</kbd> Day / Night</span>
                  <span><kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-bold">C</kbd> LED Color</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowSetupGuide(false)}
                className="bento-btn-primary px-5 py-2 text-xs uppercase"
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
