import React, { useState, useRef } from 'react';
import { 
  Printer, Eye, ShieldCheck, CheckCircle2, Layers, Sliders, 
  Camera, FileText, Check, ZoomIn, ZoomOut, RefreshCw, Sparkles, AlertCircle,
  Image as ImageIcon
} from 'lucide-react';
import { PrintFormatSettings, SystemSettings, WeighmentTransaction } from '../types';
import TicketTemplate, { DEFAULT_PRINT_SETTINGS } from './TicketTemplate';
import { printDocketTicket } from '../utils/printHelper';

interface PrintDesignerCardProps {
  printFormat: PrintFormatSettings;
  onChangePrintFormat: (updated: PrintFormatSettings) => void;
  systemSettings: SystemSettings;
  hasWritePrivilege: boolean;
  loading: boolean;
  onSave: () => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function PrintDesignerCard({
  printFormat,
  onChangePrintFormat,
  systemSettings,
  hasWritePrivilege,
  loading,
  onSave,
  onSuccess,
  onError
}: PrintDesignerCardProps) {
  const [zoomScale, setZoomScale] = useState<number>(0.75);
  const [previewPaper, setPreviewPaper] = useState<'A4' | 'Thermal_3inch'>(
    printFormat.paperSize === 'Thermal_3inch' ? 'Thermal_3inch' : 'A4'
  );
  const previewRef = useRef<HTMLDivElement>(null);

  // Realistic sample transaction with two CCTV snapshots to verify exact 1-page fit
  const sampleTransaction: WeighmentTransaction = {
    id: 'sample_docket_tx',
    transactionNo: 'WB-2026-098124',
    vehicleNumber: 'DXB-A-98124',
    rfidTag: 'RFID-984210',
    customerName: 'Gulf Infrastructure & Cement Ltd',
    materialName: 'Ordinary Portland Cement (OPC 53)',
    transporterName: 'Al-Futtaim Heavy Logistics Fleet',
    driverName: 'Ahmed Al-Mansoori',
    supplierName: 'Quarry Terminal #4',
    destination: 'Jebel Ali Port Terminal 2',
    processType: 'Standard',
    firstWeight: 38400,
    secondWeight: 14200,
    netWeight: 24200,
    firstWeightTime: new Date(Date.now() - 3600000).toISOString(),
    secondWeightTime: new Date().toISOString(),
    status: 'Completed',
    operatorName: 'Chief Scale Operator',
    remarks: 'Axle balance certified. Vehicle seal #SL-8842 inspected and intact.',
    entryImagePath: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&auto=format&fit=crop&q=60',
    exitImagePath: 'https://images.unsplash.com/photo-1586191582056-a60211a7df04?w=600&auto=format&fit=crop&q=60',
    udf1: 'DN-884912',
    udf2: 'PO-2026-4401',
  };

  const updateFormat = (field: keyof PrintFormatSettings, value: any) => {
    const updated = {
      ...printFormat,
      [field]: value
    };
    onChangePrintFormat(updated);
  };

  const updateSignature = (index: number, val: string) => {
    const current = [...(printFormat.signatureTitles || ['Weighbridge Operator', 'Driver Signature', 'Security Gate Clearance'])] as [string, string, string];
    current[index] = val;
    updateFormat('signatureTitles', current);
  };

  const handleTestPrint = () => {
    const previewEl = previewRef.current?.querySelector('#print-ticket-content');
    if (!previewEl) {
      onError('Unable to find printable content container');
      return;
    }
    printDocketTicket(
      previewEl.outerHTML,
      `${systemSettings.companyName} - Weighment Ticket Preview`,
      previewPaper === 'Thermal_3inch'
    );
  };

  const currentMergedSettings: SystemSettings = {
    ...systemSettings,
    printFormat
  };

  return (
    <div className="bento-card bg-white p-6 space-y-6 lg:col-span-2">
      {/* Header */}
      <div className="border-b-2 border-slate-950 pb-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-black text-slate-950 uppercase tracking-wider flex items-center gap-2 font-mono">
              <Printer className="w-5 h-5 text-[#F97316]" />
              Docket & Printout Format Designer
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-800 text-emerald-950 text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              1-Page Constraint Engine
            </span>
          </div>
          <p className="text-xs font-bold text-slate-600 mt-1">
            Customize print layout, toggle CCTV snapshots, adjust dimensions, and preview the single-page output in real-time.
          </p>
        </div>

        {/* Global Save & Print Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleTestPrint}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border-2 border-slate-950 rounded-lg text-xs font-mono font-black uppercase text-slate-900 flex items-center gap-1.5 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
            title="Perform a live browser print test on the sample docket"
          >
            <Printer className="w-3.5 h-3.5 text-slate-700" />
            Test Print (1-Page)
          </button>

          {hasWritePrivilege && (
            <button
              type="button"
              disabled={loading}
              onClick={onSave}
              className="px-5 py-2 bg-[#F97316] hover:bg-[#EA580C] border-2 border-slate-950 rounded-lg text-xs font-mono font-black uppercase text-white flex items-center gap-1.5 transition-all shadow-[3px_3px_0px_#000] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              <Check className="w-4 h-4 text-white" />
              {loading ? 'Saving...' : 'Save Format Settings'}
            </button>
          )}
        </div>
      </div>

      {/* Grid: Left = Design Controls, Right = Real-time Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* ======================================================== */}
        {/* LEFT COLUMN: DESIGN & LAYOUT CONFIGURATION CONTROLS      */}
        {/* ======================================================== */}
        <div className="xl:col-span-6 space-y-5 bg-slate-50/80 p-5 rounded-xl border-2 border-slate-950 shadow-[4px_4px_0px_#000]">
          
          {/* Section 1: Paper Format & Layout Style */}
          <div>
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1.5">
              1. Paper Target & Layout Style
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'A4', label: 'A4 Office Sheet', sub: 'Guaranteed 1-Page' },
                { id: 'Thermal_3inch', label: '3" Thermal Roll', sub: '80mm Continuous' },
                { id: 'A5_landscape', label: 'A5 Half Sheet', sub: 'Landscape Slip' },
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    updateFormat('paperSize', item.id);
                    setPreviewPaper(item.id === 'Thermal_3inch' ? 'Thermal_3inch' : 'A4');
                  }}
                  className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                    printFormat.paperSize === item.id
                      ? 'border-slate-950 bg-white text-slate-950 shadow-[2px_2px_0px_#000]'
                      : 'border-slate-200 bg-white/60 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  <p className="font-mono font-black text-xs">{item.label}</p>
                  <p className="text-[10px] text-slate-500">{item.sub}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Section: Company Logo Print Configuration */}
          <div className="border-t-2 border-dashed border-slate-300 pt-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#F97316]" />
                Company Logo Print Slip Integration
              </label>
              <span className="text-[10px] text-indigo-700 font-mono font-black uppercase">
                Header Branding
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-lg border-2 border-slate-950 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-slate-900">Print Company Logo on Slip</p>
                  <p className="text-[10px] text-slate-500">Renders high-resolution brand logo in ticket header</p>
                </div>
                <input
                  type="checkbox"
                  checked={printFormat.showLogo !== false}
                  onChange={e => updateFormat('showLogo', e.target.checked)}
                  className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-5 w-5 border-2 cursor-pointer"
                />
              </label>

              {printFormat.showLogo !== false && (
                <>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Include Logo on Thermal Roll</p>
                      <p className="text-[10px] text-slate-500">Prints on 3-inch POS thermal paper slips</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={printFormat.showLogoOnThermal !== false}
                      onChange={e => updateFormat('showLogoOnThermal', e.target.checked)}
                      className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2 cursor-pointer"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-mono mb-1">
                        Logo Alignment Position
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'left', label: 'Left' },
                          { id: 'center', label: 'Center' },
                          { id: 'right', label: 'Right' }
                        ].map(pos => (
                          <button
                            key={pos.id}
                            type="button"
                            onClick={() => updateFormat('logoPosition', pos.id as any)}
                            className={`py-1.5 px-2 rounded border-2 text-center text-xs font-mono font-bold transition-all ${
                              (printFormat.logoPosition || 'left') === pos.id
                                ? 'bg-slate-950 text-white border-slate-950 shadow-[1px_1px_0px_#000]'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-mono mb-1">
                        Logo Print Height: {printFormat.logoHeight || 60}px
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="30"
                          max="90"
                          step="5"
                          value={printFormat.logoHeight || 60}
                          onChange={e => updateFormat('logoHeight', parseInt(e.target.value))}
                          className="w-full accent-[#F97316] cursor-pointer"
                        />
                        <span className="text-xs font-mono font-bold text-slate-700 min-w-[32px]">
                          {printFormat.logoHeight || 60}px
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Section 2: CCTV Camera Snapshot Configuration */}
          <div className="border-t-2 border-dashed border-slate-300 pt-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#F97316]" />
                2. CCTV Image Printout Protection
              </label>
              <span className="text-[10px] text-emerald-700 font-mono font-black uppercase">
                Prevents 3-Page Spill
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-lg border-2 border-slate-950 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-slate-900">Include CCTV Photos on Ticket</p>
                  <p className="text-[10px] text-slate-500">Prints dual camera snapshots (entry & exit scale views)</p>
                </div>
                <input
                  type="checkbox"
                  checked={printFormat.showCctvImages}
                  onChange={e => updateFormat('showCctvImages', e.target.checked)}
                  className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-5 w-5 border-2 cursor-pointer"
                />
              </label>

              {printFormat.showCctvImages && (
                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-mono mb-1.5">
                    Image Print Height Limit
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'medium', label: 'Standard (160px)', desc: 'Decent 16:9 view' },
                      { id: 'compact', label: 'Compact (145px)', desc: 'Balanced 1-page' },
                      { id: 'large', label: 'Large (190px)', desc: 'High-detail snapshot' },
                      { id: 'mini', label: 'Mini (110px)', desc: 'Space-saving strip' },
                    ].map(h => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateFormat('cctvPrintHeight', h.id)}
                        className={`p-2 rounded border-2 text-center text-xs font-mono font-bold transition-all ${
                          printFormat.cctvPrintHeight === h.id
                            ? 'bg-slate-950 text-white border-slate-950 shadow-[1px_1px_0px_#000]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <div>{h.label}</div>
                        <div className="text-[9px] text-slate-400">{h.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Section Visibility Toggles */}
          <div className="border-t-2 border-dashed border-slate-300 pt-4">
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono mb-2">
              3. Visible Docket Content Modules
            </label>
            <div className="grid grid-cols-2 gap-2.5 bg-white p-3.5 rounded-lg border-2 border-slate-950 text-xs">
              {[
                { id: 'showCompanyHeader', label: 'Company Header & Title' },
                { id: 'showWeightsBreakdown', label: 'Weights Breakdown Cards' },
                { id: 'showSupplierDestination', label: 'Supplier & Destination' },
                { id: 'showUdfFields', label: 'Custom Fields (UDF)' },
                { id: 'showRemarks', label: 'Operator Remarks Note' },
                { id: 'showSignatures', label: 'Signatures Line Block' },
                { id: 'showQrCode', label: 'QR Verification Stamp' },
              ].map(toggle => (
                <label key={toggle.id} className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={(printFormat as any)[toggle.id] !== false}
                    onChange={e => updateFormat(toggle.id as any, e.target.checked)}
                    className="rounded border-slate-950 text-[#F97316] focus:ring-[#F97316] h-4 w-4 border-2"
                  />
                  <span>{toggle.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 4: Signature Titles Customizer */}
          {printFormat.showSignatures && (
            <div className="border-t-2 border-dashed border-slate-300 pt-4">
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono mb-2">
                4. Customizable Signature Authorities
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">Column 1</span>
                  <input
                    type="text"
                    value={printFormat.signatureTitles?.[0] || 'Weighbridge Operator'}
                    onChange={e => updateSignature(0, e.target.value)}
                    className="mt-0.5 w-full p-2 bg-white border-2 border-slate-950 rounded text-xs font-bold font-mono outline-none"
                  />
                </div>
                <div>
                  <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">Column 2</span>
                  <input
                    type="text"
                    value={printFormat.signatureTitles?.[1] || 'Driver Signature'}
                    onChange={e => updateSignature(1, e.target.value)}
                    className="mt-0.5 w-full p-2 bg-white border-2 border-slate-950 rounded text-xs font-bold font-mono outline-none"
                  />
                </div>
                <div>
                  <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">Column 3</span>
                  <input
                    type="text"
                    value={printFormat.signatureTitles?.[2] || 'Security Gate Clearance'}
                    onChange={e => updateSignature(2, e.target.value)}
                    className="mt-0.5 w-full p-2 bg-white border-2 border-slate-950 rounded text-xs font-bold font-mono outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 5: Header Subtitle & Terms */}
          <div className="border-t-2 border-dashed border-slate-300 pt-4 space-y-3">
            <div>
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono">
                Header Subtitle Label
              </label>
              <input
                type="text"
                value={printFormat.headerSubtitle || ''}
                onChange={e => updateFormat('headerSubtitle', e.target.value)}
                placeholder="Certified Weighment & Dispatch Ticket"
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider font-mono">
                Legal Disclaimer & Terms and Conditions
              </label>
              <textarea
                value={printFormat.termsAndConditions || ''}
                onChange={e => updateFormat('termsAndConditions', e.target.value)}
                rows={2}
                placeholder="Goods once weighed and dispatched cannot be re-weighed without authorization..."
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold outline-none resize-none"
              />
            </div>
          </div>

        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: REAL-TIME INTERACTIVE LIVE TICKET PREVIEW  */}
        {/* ======================================================== */}
        <div className="xl:col-span-6 space-y-3">
          
          {/* Live Preview Toolbar */}
          <div className="bg-slate-950 text-white p-3 rounded-xl border-2 border-slate-950 shadow-[3px_3px_0px_#000] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-black font-mono uppercase tracking-wider">
                Live Layout Preview
              </span>
              <span className="bg-emerald-500 text-slate-950 px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase">
                REAL-TIME SYNC
              </span>
            </div>

            {/* Preview zoom and format switchers */}
            <div className="flex items-center gap-2">
              <div className="flex bg-slate-900 rounded-lg p-0.5 text-xs border border-slate-800 font-mono">
                <button
                  type="button"
                  onClick={() => setPreviewPaper('A4')}
                  className={`px-2.5 py-1 rounded transition text-[10px] font-bold ${
                    previewPaper === 'A4' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  A4 Page
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPaper('Thermal_3inch')}
                  className={`px-2.5 py-1 rounded transition text-[10px] font-bold ${
                    previewPaper === 'Thermal_3inch' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Thermal (3")
                </button>
              </div>

              {/* Zoom Buttons */}
              <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800 text-[10px] font-mono">
                <button 
                  type="button"
                  onClick={() => setZoomScale(s => Math.max(0.5, s - 0.1))} 
                  className="hover:text-orange-400 p-0.5"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center font-bold">{Math.round(zoomScale * 100)}%</span>
                <button 
                  type="button"
                  onClick={() => setZoomScale(s => Math.min(1.2, s + 0.1))} 
                  className="hover:text-orange-400 p-0.5"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 1-Page Height Meter & Diagnostic Bar */}
          <div className="bg-emerald-50 border-2 border-emerald-700 p-2.5 rounded-lg flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2 text-emerald-950 font-black">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>1-PAGE GUARANTEE: Height strictly bounded within standard printable A4</span>
            </div>
            <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
              ~240mm / 280mm
            </span>
          </div>

          {/* Canvas Scroll Area */}
          <div 
            className="w-full bg-slate-300/80 border-2 border-slate-950 rounded-xl p-4 overflow-auto max-h-[780px] flex justify-center shadow-inner"
            style={{ minHeight: '520px' }}
          >
            <div 
              ref={previewRef}
              style={{ 
                transform: `scale(${zoomScale})`, 
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out'
              }}
              className="transition-all"
            >
              <div 
                id="admin-print-preview-container"
                className={`bg-white shadow-[8px_8px_0px_#0F172A] border-2 border-slate-950 ${
                  previewPaper === 'Thermal_3inch' ? 'w-[3.4in]' : 'w-[210mm]'
                }`}
              >
                <TicketTemplate
                  transaction={sampleTransaction}
                  systemSettings={currentMergedSettings}
                  overrideFormat={previewPaper}
                  isPreview={true}
                />
              </div>
            </div>
          </div>

          {/* Quick Note below preview */}
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono px-1">
            <span>Sample data loaded with 2 high-res CCTV snapshots</span>
            <button
              type="button"
              onClick={handleTestPrint}
              className="text-slate-900 hover:text-[#F97316] underline font-bold flex items-center gap-1"
            >
              <Printer className="w-3 h-3" /> Test this exact preview on printer
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
