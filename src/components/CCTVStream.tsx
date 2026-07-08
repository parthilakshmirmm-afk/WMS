import React from 'react';
import { Camera, RefreshCw, AlertTriangle } from 'lucide-react';

interface CCTVStreamProps {
  entryImagePath?: string;
  exitImagePath?: string;
  isWeighingActive?: boolean;
  currentWeight?: number;
  vehicleNo?: string;
}

export default function CCTVStream({
  entryImagePath,
  exitImagePath,
  isWeighingActive = false,
  currentWeight = 0,
  vehicleNo = ''
}: CCTVStreamProps) {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* CCTV CHANNEL 1 - ENTRY GATE */}
      <div id="cctv-entry-monitor" className="relative bg-black rounded-lg overflow-hidden border-2 border-slate-800 shadow-lg group">
        {/* Status HUD Overlays */}
        <div className="absolute top-2 left-2 z-10 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-emerald-400 flex items-center gap-1.5 border border-emerald-500/30">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          CAM 01 // ENTRY SCALE
        </div>
        <div className="absolute top-2 right-2 z-10 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-slate-300">
          {now} UTC
        </div>

        {/* Scan lines & CRT flickering effect */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-slate-900/5 to-transparent bg-[size:100%_4px] opacity-20"></div>

        {/* Main Feed Content */}
        <div className="aspect-video w-full flex flex-col items-center justify-center p-4 text-center select-none bg-slate-950">
          {entryImagePath ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              {/* High-fidelity mock Vector Camera image of a truck */}
              <div className="absolute inset-4 border border-emerald-500/20 rounded flex flex-col items-center justify-center bg-slate-900/80 p-4">
                <div className="w-20 h-10 bg-slate-700 rounded-lg relative flex items-center justify-center border border-slate-600 shadow-inner">
                  <div className="w-4 h-4 bg-slate-500 absolute -right-2 top-3 rounded-r"></div>
                  <div className="w-5 h-5 bg-slate-800 rounded-full absolute bottom-[-4px] left-2 border-2 border-slate-600"></div>
                  <div className="w-5 h-5 bg-slate-800 rounded-full absolute bottom-[-4px] right-2 border-2 border-slate-600"></div>
                  <span className="text-[9px] font-mono text-slate-300 tracking-wider font-bold">SCALE-IN</span>
                </div>
                <div className="mt-3 text-xs font-mono text-emerald-400 bg-black/80 px-2 py-1 rounded border border-emerald-500/20">
                  VEHICLE: {vehicleNo || 'DETECTED'}
                </div>
              </div>
              <div className="absolute bottom-2 left-2 text-[9px] font-mono text-emerald-500/70">
                PATH: {entryImagePath}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-slate-600">
              <Camera className="w-12 h-12 mb-2 stroke-1 text-slate-700 animate-pulse" />
              <div className="text-xs font-mono uppercase tracking-widest text-slate-500">No Entry Image Available</div>
              <span className="text-[10px] font-mono text-slate-700 mt-1">Scale sensor inactive</span>
            </div>
          )}
        </div>

        {/* Target HUD Box */}
        {isWeighingActive && (
          <div className="absolute inset-8 border border-dashed border-orange-500/40 rounded-md pointer-events-none animate-pulse flex items-center justify-center">
            <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-orange-500"></div>
            <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-orange-500"></div>
            <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-orange-500"></div>
            <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-orange-500"></div>
            <span className="text-[9px] font-mono text-orange-400 bg-slate-950/90 px-1 rounded absolute -top-2.5">TARGET ACTIVE // AUTO_FOCUS</span>
          </div>
        )}
      </div>

      {/* CCTV CHANNEL 2 - EXIT GATE */}
      <div id="cctv-exit-monitor" className="relative bg-black rounded-lg overflow-hidden border-2 border-slate-800 shadow-lg group">
        {/* Status HUD Overlays */}
        <div className="absolute top-2 left-2 z-10 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-amber-500 flex items-center gap-1.5 border border-amber-500/30">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          CAM 02 // EXIT DISPATCH
        </div>
        <div className="absolute top-2 right-2 z-10 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-slate-300">
          {now} UTC
        </div>

        {/* Scan lines & CRT flickering effect */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-slate-900/5 to-transparent bg-[size:100%_4px] opacity-20"></div>

        {/* Main Feed Content */}
        <div className="aspect-video w-full flex flex-col items-center justify-center p-4 text-center select-none bg-slate-950">
          {exitImagePath ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              {/* High-fidelity mock Vector Camera image of a truck */}
              <div className="absolute inset-4 border border-amber-500/20 rounded flex flex-col items-center justify-center bg-slate-900/80 p-4">
                <div className="w-20 h-10 bg-slate-700 rounded-lg relative flex items-center justify-center border border-slate-600 shadow-inner">
                  <div className="w-4 h-4 bg-slate-500 absolute -left-2 top-3 rounded-l"></div>
                  <div className="w-5 h-5 bg-slate-800 rounded-full absolute bottom-[-4px] left-2 border-2 border-slate-600"></div>
                  <div className="w-5 h-5 bg-slate-800 rounded-full absolute bottom-[-4px] right-2 border-2 border-slate-600"></div>
                  <span className="text-[9px] font-mono text-slate-300 tracking-wider font-bold">SCALE-OUT</span>
                </div>
                <div className="mt-3 text-xs font-mono text-amber-400 bg-black/80 px-2 py-1 rounded border border-amber-500/20">
                  VEHICLE: {vehicleNo || 'DETECTED'}
                </div>
              </div>
              <div className="absolute bottom-2 left-2 text-[9px] font-mono text-amber-500/70">
                PATH: {exitImagePath}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-slate-600">
              <Camera className="w-12 h-12 mb-2 stroke-1 text-slate-700" />
              <div className="text-xs font-mono uppercase tracking-widest text-slate-500">No Exit Image Available</div>
              <span className="text-[10px] font-mono text-slate-700 mt-1">Standby mode</span>
            </div>
          )}
        </div>

        {/* Dynamic Warning Indicator if weighing active but exit is empty */}
        {isWeighingActive && !exitImagePath && (
          <div className="absolute bottom-3 right-3 bg-red-950/80 border border-red-500/40 px-2 py-1 rounded text-[9px] font-mono text-red-400 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-red-500 animate-bounce" />
            STANDBY FOR SCALE TARE
          </div>
        )}
      </div>
    </div>
  );
}
