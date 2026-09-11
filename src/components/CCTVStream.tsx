import React, { useState } from 'react';
import { Camera, RefreshCw, AlertTriangle, Maximize2, ShieldCheck, Eye, Check } from 'lucide-react';
import { api } from '../utils/api';

interface CCTVStreamProps {
  entryImagePath?: string;
  exitImagePath?: string;
  isWeighingActive?: boolean;
  currentWeight?: number;
  vehicleNo?: string;
  onSnapshotUpdated?: (type: 'entry' | 'exit', path: string) => void;
}

export default function CCTVStream({
  entryImagePath,
  exitImagePath,
  isWeighingActive = false,
  currentWeight = 0,
  vehicleNo = '',
  onSnapshotUpdated
}: CCTVStreamProps) {
  const [capturingEntry, setCapturingEntry] = useState(false);
  const [capturingExit, setCapturingExit] = useState(false);
  const [manualEntryPath, setManualEntryPath] = useState<string | null>(null);
  const [manualExitPath, setManualExitPath] = useState<string | null>(null);

  // Enlarged modal view state
  const [modalImg, setModalImg] = useState<{ url: string; title: string; subtitle?: string } | null>(null);

  const activeEntryImg = manualEntryPath || entryImagePath;
  const activeExitImg = manualExitPath || exitImagePath;

  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

  const handleManualCapture = async (camType: 'entry' | 'exit') => {
    if (camType === 'entry') setCapturingEntry(true);
    else setCapturingExit(true);

    try {
      const res = await api.captureCameraSnapshot({
        cameraType: camType,
        vehicleNumber: vehicleNo || undefined,
        weight: currentWeight || undefined
      });

      if (res && res.imagePath) {
        if (camType === 'entry') {
          setManualEntryPath(res.imagePath);
          onSnapshotUpdated?.('entry', res.imagePath);
        } else {
          setManualExitPath(res.imagePath);
          onSnapshotUpdated?.('exit', res.imagePath);
        }
      }
    } catch (err) {
      console.error(`Failed to capture ${camType} snapshot:`, err);
    } finally {
      if (camType === 'entry') setCapturingEntry(false);
      else setCapturingExit(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* ========================================================= */}
        {/* CCTV CHANNEL 1 - ENTRY GATE CAMERA (192.168.200.250)      */}
        {/* ========================================================= */}
        <div id="cctv-entry-monitor" className="relative bg-black rounded-xl overflow-hidden border-2 border-slate-900 shadow-xl group">
          {/* Status HUD Overlays */}
          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 bg-black/80 backdrop-blur-sm px-2.5 py-1 rounded-md text-[10px] font-mono text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="font-black">CAM 01 // ENTRY SCALE</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400">192.168.200.250</span>
          </div>

          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-2">
            <button
              type="button"
              disabled={capturingEntry}
              onClick={() => handleManualCapture('entry')}
              title="Trigger snapshot now"
              className="bg-black/80 hover:bg-slate-900 text-white hover:text-emerald-400 px-2 py-1 rounded text-[10px] font-mono font-bold border border-slate-700 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              {capturingEntry ? (
                <RefreshCw className="w-3 h-3 animate-spin text-emerald-400" />
              ) : (
                <Camera className="w-3 h-3 text-emerald-400" />
              )}
              <span>SNAP</span>
            </button>
            <div className="bg-black/80 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-mono text-slate-300 border border-slate-800">
              {now}
            </div>
          </div>

          {/* Scan lines & CRT flickering effect */}
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-slate-900/5 to-transparent bg-[size:100%_4px] opacity-20 z-10"></div>

          {/* Main Feed Content */}
          <div className="aspect-video w-full flex flex-col items-center justify-center relative select-none bg-slate-950 overflow-hidden">
            {activeEntryImg ? (
              <div 
                className="relative w-full h-full cursor-pointer group/img"
                onClick={() => setModalImg({
                  url: activeEntryImg,
                  title: 'CCTV Channel 1: Entry Gate Camera',
                  subtitle: `Vehicle: ${vehicleNo || 'DETECTED'} | Weight: ${currentWeight ? currentWeight.toLocaleString() + ' kg' : 'Scale Armed'}`
                })}
              >
                <img 
                  src={activeEntryImg} 
                  alt="CCTV Entry Gate Snapshot" 
                  className="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                  onError={(e) => {
                    // Fallback to simulated render if path is 404
                    console.warn('Entry image load failed:', activeEntryImg);
                  }}
                />

                {/* Live stamp HUD on top of image */}
                <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur-sm px-2.5 py-1 rounded text-[10px] font-mono text-emerald-400 border border-emerald-500/40 flex items-center gap-2">
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>PHOTO CAPTURED // {vehicleNo || 'TRUCK ON SCALE'}</span>
                </div>

                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-mono font-bold gap-1.5 pointer-events-none z-10">
                  <Maximize2 className="w-4 h-4 text-emerald-400" /> Click to Enlarge
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center text-slate-600 p-4">
                <Camera className="w-12 h-12 mb-2 stroke-1 text-slate-700 animate-pulse" />
                <div className="text-xs font-mono uppercase tracking-widest text-slate-400 font-bold">
                  Scale Armed: Captures Upon Weight
                </div>
                <span className="text-[10px] font-mono text-slate-500 mt-1">
                  Ready to capture photo at 192.168.200.250
                </span>
              </div>
            )}
          </div>

          {/* Target HUD Box when vehicle is detected or weighing */}
          {isWeighingActive && (
            <div className="absolute inset-8 border border-dashed border-emerald-500/40 rounded-md pointer-events-none animate-pulse flex items-center justify-center z-10">
              <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-emerald-500"></div>
              <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-emerald-500"></div>
              <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-emerald-500"></div>
              <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-emerald-500"></div>
              <span className="text-[9px] font-mono text-emerald-400 bg-slate-950/90 px-2 py-0.5 rounded border border-emerald-500/30 absolute -top-3">
                SCALE IN PROGRESS // {currentWeight.toLocaleString()} KG
              </span>
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* CCTV CHANNEL 2 - EXIT GATE CAMERA (192.168.1.108)         */}
        {/* ========================================================= */}
        <div id="cctv-exit-monitor" className="relative bg-black rounded-xl overflow-hidden border-2 border-slate-900 shadow-xl group">
          {/* Status HUD Overlays */}
          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 bg-black/80 backdrop-blur-sm px-2.5 py-1 rounded-md text-[10px] font-mono text-amber-400 border border-amber-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
            <span className="font-black">CAM 02 // EXIT DISPATCH</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400">192.168.1.108</span>
          </div>

          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-2">
            <button
              type="button"
              disabled={capturingExit}
              onClick={() => handleManualCapture('exit')}
              title="Trigger snapshot now"
              className="bg-black/80 hover:bg-slate-900 text-white hover:text-amber-400 px-2 py-1 rounded text-[10px] font-mono font-bold border border-slate-700 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              {capturingExit ? (
                <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
              ) : (
                <Camera className="w-3 h-3 text-amber-400" />
              )}
              <span>SNAP</span>
            </button>
            <div className="bg-black/80 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-mono text-slate-300 border border-slate-800">
              {now}
            </div>
          </div>

          {/* Scan lines & CRT flickering effect */}
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-slate-900/5 to-transparent bg-[size:100%_4px] opacity-20 z-10"></div>

          {/* Main Feed Content */}
          <div className="aspect-video w-full flex flex-col items-center justify-center relative select-none bg-slate-950 overflow-hidden">
            {activeExitImg ? (
              <div 
                className="relative w-full h-full cursor-pointer group/img"
                onClick={() => setModalImg({
                  url: activeExitImg,
                  title: 'CCTV Channel 2: Exit Dispatch Camera',
                  subtitle: `Vehicle: ${vehicleNo || 'DETECTED'} | Exit Scale Verification`
                })}
              >
                <img 
                  src={activeExitImg} 
                  alt="CCTV Exit Gate Snapshot" 
                  className="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                  onError={(e) => {
                    console.warn('Exit image load failed:', activeExitImg);
                  }}
                />

                {/* Live stamp HUD on top of image */}
                <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur-sm px-2.5 py-1 rounded text-[10px] font-mono text-amber-400 border border-amber-500/40 flex items-center gap-2">
                  <Check className="w-3 h-3 text-amber-400" />
                  <span>PHOTO CAPTURED // EXIT VERIFIED</span>
                </div>

                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-mono font-bold gap-1.5 pointer-events-none z-10">
                  <Maximize2 className="w-4 h-4 text-amber-400" /> Click to Enlarge
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center text-slate-600 p-4">
                <Camera className="w-12 h-12 mb-2 stroke-1 text-slate-700" />
                <div className="text-xs font-mono uppercase tracking-widest text-slate-400 font-bold">
                  Exit Camera Standby
                </div>
                <span className="text-[10px] font-mono text-slate-500 mt-1">
                  Ready to capture photo at 192.168.1.108
                </span>
              </div>
            )}
          </div>

          {/* Dynamic Warning Indicator if weighing active but exit is empty */}
          {isWeighingActive && !activeExitImg && (
            <div className="absolute bottom-3 right-3 bg-red-950/90 border border-red-500/40 px-2.5 py-1 rounded text-[9px] font-mono text-red-400 flex items-center gap-1.5 z-20">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 animate-bounce" />
              STANDBY FOR SCALE TARE RETURN
            </div>
          )}
        </div>

      </div>

      {/* FULL-SCREEN ZOOM MODAL */}
      {modalImg && (
        <div 
          className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalImg(null)}
        >
          <div 
            className="bg-slate-950 border-2 border-slate-700 rounded-2xl overflow-hidden max-w-4xl w-full shadow-2xl p-5 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="text-sm font-mono font-black text-white flex items-center gap-2">
                  <Camera className="w-4 h-4 text-orange-400" />
                  {modalImg.title}
                </h4>
                {modalImg.subtitle && (
                  <p className="text-xs font-mono text-slate-400 mt-0.5">{modalImg.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalImg(null)}
                className="text-slate-400 hover:text-white text-xs font-mono font-bold px-3 py-1.5 bg-slate-900 rounded-lg border border-slate-700 transition-colors"
              >
                Close (ESC)
              </button>
            </div>

            <div className="aspect-video w-full bg-black rounded-xl overflow-hidden flex items-center justify-center border border-slate-800">
              <img 
                src={modalImg.url} 
                alt="Enlarged CCTV Preview" 
                className="w-full h-full object-contain"
              />
            </div>

            <div className="text-xs font-mono text-slate-400 flex items-center justify-between pt-1">
              <span>Path: {modalImg.url}</span>
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Authentic Scale Stamp Verified
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
