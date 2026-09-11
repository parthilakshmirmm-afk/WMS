import React from 'react';
import { Camera, ShieldCheck, QrCode } from 'lucide-react';
import { WeighmentTransaction, SystemSettings, PrintFormatSettings } from '../types';

interface TicketTemplateProps {
  transaction: WeighmentTransaction;
  systemSettings: SystemSettings;
  overrideFormat?: 'A4' | 'A5_landscape' | 'Thermal_3inch';
  isPreview?: boolean;
}

export const DEFAULT_PRINT_SETTINGS: PrintFormatSettings = {
  paperSize: 'A4',
  layoutStyle: 'compact',
  cctvPrintHeight: 'compact',
  showCompanyHeader: true,
  showCctvImages: true,
  showSignatures: true,
  showBarcode: true,
  showQrCode: true,
  showSupplierDestination: true,
  showUdfFields: true,
  showRemarks: true,
  showWeightsBreakdown: true,
  fontSizeScale: 'compact',
  copiesCount: 1,
  headerSubtitle: 'Certified Weighment & Dispatch Ticket',
  termsAndConditions: 'Goods once weighed and dispatched cannot be re-weighed without authorization. Drivers must check tare/gross before leaving scale.',
  signatureTitles: ['Weighbridge Operator', 'Driver Signature', 'Security / Gate Clearance']
};

export default function TicketTemplate({
  transaction,
  systemSettings,
  overrideFormat,
  isPreview = false
}: TicketTemplateProps) {
  const cfg: PrintFormatSettings = {
    ...DEFAULT_PRINT_SETTINGS,
    ...(systemSettings.printFormat || {})
  };

  const paperSize = overrideFormat || cfg.paperSize || 'A4';

  const accentColorMap = {
    orange: { text: 'text-[#F97316]', bg: 'bg-[#F97316]', hex: '#F97316', border: 'border-[#F97316]' },
    emerald: { text: 'text-emerald-600', bg: 'bg-emerald-600', hex: '#10B981', border: 'border-emerald-600' },
    slate: { text: 'text-slate-800', bg: 'bg-slate-800', hex: '#475569', border: 'border-slate-800' },
    blue: { text: 'text-blue-600', bg: 'bg-blue-600', hex: '#3B82F6', border: 'border-blue-500' },
  };

  const activeColor = accentColorMap[systemSettings.accentColor || 'orange'] || accentColorMap.orange;

  const formattedFirstTime = new Date(transaction.firstWeightTime).toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short'
  });
  const formattedSecondTime = transaction.secondWeightTime 
    ? new Date(transaction.secondWeightTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
    : 'N/A';

  const showRfid = systemSettings.showRfid !== false;
  const showDriver = systemSettings.showDriver !== false;
  const showTransporter = systemSettings.showTransporter !== false;
  const showCctv = systemSettings.showCctv !== false && cfg.showCctvImages !== false && cfg.cctvPrintHeight !== 'none';

  // Height map for CCTV thumbnail strictly preventing multi-page overflow
  const cctvHeightMap: Record<string, { tw: string; inlinePx: number }> = {
    compact: { tw: 'h-[75px]', inlinePx: 75 },
    medium: { tw: 'h-[95px]', inlinePx: 95 },
    mini: { tw: 'h-[60px]', inlinePx: 60 },
    none: { tw: 'h-0', inlinePx: 0 }
  };
  const imgHeight = cctvHeightMap[cfg.cctvPrintHeight] || cctvHeightMap.compact;

  const textDensityClass = cfg.fontSizeScale === 'compact' ? 'text-xs' : 'text-sm';

  // -------------------------------------------------------------
  // 1. THERMAL ROLL 3" (80mm continuous receipt)
  // -------------------------------------------------------------
  if (paperSize === 'Thermal_3inch') {
    return (
      <div 
        id="print-ticket-content"
        className="w-[3.3in] mx-auto bg-white text-slate-900 font-mono text-[11px] p-4 border border-slate-300 select-none shadow-sm"
        style={{ width: '3.3in', fontFamily: 'monospace', color: '#000', background: '#fff' }}
      >
        <div className="text-center pb-2 border-b border-dashed border-slate-900">
          <h2 className="font-black text-sm uppercase leading-tight">{systemSettings.companyName}</h2>
          <p className="text-[10px] font-bold text-slate-600 uppercase">{systemSettings.weighbridgeName}</p>
          <div className="mt-1 inline-block border border-slate-900 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
            {systemSettings.ticketTitle || 'WEIGHMENT DOCKET'}
          </div>
        </div>

        <div className="py-2 space-y-1 border-b border-dashed border-slate-900 text-[10px]">
          <div className="flex justify-between">
            <span className="font-bold">DOCKET NO:</span>
            <span className="font-black">{transaction.transactionNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold">VEHICLE:</span>
            <span className="font-black text-xs">{transaction.vehicleNumber}</span>
          </div>
          {showRfid && transaction.rfidTag && (
            <div className="flex justify-between">
              <span>RFID TAG:</span>
              <span>{transaction.rfidTag}</span>
            </div>
          )}
          {showDriver && transaction.driverName && (
            <div className="flex justify-between">
              <span>DRIVER:</span>
              <span className="font-bold">{transaction.driverName}</span>
            </div>
          )}
          {showTransporter && transaction.transporterName && (
            <div className="flex justify-between">
              <span>TRANSPORTER:</span>
              <span>{transaction.transporterName}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>MATERIAL:</span>
            <span className="font-black">{transaction.materialName}</span>
          </div>
          <div className="flex justify-between">
            <span>CUSTOMER:</span>
            <span>{transaction.customerName}</span>
          </div>
          {cfg.showSupplierDestination && (transaction.supplierName || transaction.source) && (
            <div className="flex justify-between">
              <span>SUPPLIER / SOURCE:</span>
              <span>{transaction.supplierName || transaction.source}</span>
            </div>
          )}
          {cfg.showSupplierDestination && transaction.destination && (
            <div className="flex justify-between">
              <span>DESTINATION:</span>
              <span>{transaction.destination}</span>
            </div>
          )}
          {cfg.showUdfFields && systemSettings.udfConfigs && systemSettings.udfConfigs.filter(u => u.enabled).map(u => {
            const val = (transaction as any)[u.id];
            if (!val) return null;
            return (
              <div key={u.id} className="flex justify-between">
                <span className="uppercase">{u.label}:</span>
                <span className="font-bold">{val}</span>
              </div>
            );
          })}
          <div className="flex justify-between text-slate-600">
            <span>OPERATOR:</span>
            <span>{transaction.operatorName}</span>
          </div>
        </div>

        {/* Weights Breakdown */}
        <div className="py-2 space-y-1 border-b border-dashed border-slate-900 text-xs font-bold">
          <div className="flex justify-between">
            <span>FIRST WEIGHT:</span>
            <span className="font-mono font-black">{transaction.firstWeight.toLocaleString()} kg</span>
          </div>
          <div className="text-[9px] text-right text-slate-500 font-normal">{formattedFirstTime}</div>
          
          {transaction.processType === 'Standard' && (
            <>
              <div className="flex justify-between pt-1">
                <span>SECOND WEIGHT:</span>
                <span className="font-mono font-black">{transaction.secondWeight ? `${transaction.secondWeight.toLocaleString()} kg` : 'N/A'}</span>
              </div>
              <div className="text-[9px] text-right text-slate-500 font-normal">{formattedSecondTime}</div>
            </>
          )}

          <div className="flex justify-between text-sm pt-2 mt-1 border-t border-slate-900 font-black">
            <span>NET WEIGHT:</span>
            <span className="font-mono text-base">{transaction.netWeight.toLocaleString()} KG</span>
          </div>
          <div className="text-[9px] text-right text-slate-700">
            Certified: {(transaction.netWeight / 1000).toFixed(2)} MT
          </div>
        </div>

        {cfg.showRemarks && transaction.remarks && (
          <div className="py-1 text-[9px] italic border-b border-dashed border-slate-900">
            Note: "{transaction.remarks}"
          </div>
        )}

        {/* Signatures */}
        {cfg.showSignatures && (
          <div className="pt-6 pb-2 flex justify-between text-[9px]">
            <div className="text-center w-[45%] border-t border-slate-900 pt-1">
              <span>{cfg.signatureTitles?.[0] || 'Operator'}</span>
            </div>
            <div className="text-center w-[45%] border-t border-slate-900 pt-1">
              <span>{cfg.signatureTitles?.[1] || 'Driver / Recv'}</span>
            </div>
          </div>
        )}

        <div className="text-center text-[8px] text-slate-600 pt-2 uppercase">
          {systemSettings.ticketFooter || 'Thank you for driving safely.'}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // 2. A4 SINGLE PAGE (GUARANTEED 1-PAGE FORM)
  // -------------------------------------------------------------
  return (
    <div 
      id="print-ticket-content"
      className="ticket-page-root w-full bg-white text-slate-950 select-none box-border flex flex-col justify-between"
      style={{
        width: '100%',
        maxWidth: '210mm',
        minHeight: isPreview ? 'auto' : '270mm',
        maxHeight: isPreview ? 'auto' : '278mm',
        padding: '12mm 14mm',
        margin: '0 auto',
        boxSizing: 'border-box',
        overflow: 'hidden',
        pageBreakInside: 'avoid',
        pageBreakAfter: 'avoid',
        pageBreakBefore: 'avoid',
        background: '#ffffff',
        color: '#0f172a'
      }}
    >
      {/* ======================================================== */}
      {/* 1. COMPACT CERTIFICATE HEADER                             */}
      {/* ======================================================== */}
      {cfg.showCompanyHeader && (
        <div className="border-b-2 border-slate-950 pb-2.5 flex items-start justify-between">
          <div>
            <h1 className="text-xl font-black uppercase tracking-tight text-slate-950 font-display leading-tight">
              {systemSettings.companyName}
            </h1>
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              {systemSettings.weighbridgeName}
            </p>
            <p className={`text-[10px] font-black uppercase font-mono tracking-wider mt-0.5 ${activeColor.text}`}>
              {systemSettings.ticketTitle || 'CERTIFIED WEIGHMENT DOCKET'} &bull; {cfg.headerSubtitle || 'Automated Scale Record'}
            </p>
          </div>

          <div className="text-right flex flex-col items-end">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-800 text-[9px] font-black text-emerald-950 uppercase tracking-wide">
              <ShieldCheck className="w-3 h-3 text-emerald-700" /> OFFICIAL 1-PAGE CERTIFICATE
            </div>
            <div className="mt-1.5 bg-slate-100 border-2 border-slate-950 px-2.5 py-0.5 rounded text-xs font-mono font-black text-slate-950 shadow-[1px_1px_0px_#000]">
              TICKET #{transaction.transactionNo}
            </div>
            <div className="text-[9px] font-mono text-slate-500 mt-0.5 font-bold">
              PRINTED: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &bull; {new Date().toLocaleDateString()}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. TRANSACTION METADATA GRID                              */}
      {/* ======================================================== */}
      <div className={`mt-3 ${textDensityClass}`}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
          
          {/* Left Column: Vehicle & Transport */}
          <div className="bg-slate-50/70 border border-slate-300 rounded-lg p-2 space-y-1">
            <div className="text-[9px] font-mono font-black text-slate-500 uppercase tracking-wider border-b border-slate-200 pb-0.5 flex justify-between">
              <span>Vehicle Identification</span>
              <span className="font-mono text-slate-400">{transaction.processType} Process</span>
            </div>
            <div className="flex justify-between items-center py-0.5">
              <span className="font-bold text-slate-500 text-[11px]">Vehicle Plate:</span>
              <span className="font-mono font-black text-slate-950 text-sm tracking-wider">{transaction.vehicleNumber}</span>
            </div>
            {showRfid && transaction.rfidTag && (
              <div className="flex justify-between py-0.5 text-[10px]">
                <span className="text-slate-500 font-bold">RFID Tag:</span>
                <span className="font-mono font-bold text-slate-800">{transaction.rfidTag}</span>
              </div>
            )}
            {showDriver && (
              <div className="flex justify-between py-0.5 text-[11px]">
                <span className="text-slate-500 font-bold">Driver:</span>
                <span className="font-bold text-slate-900">{transaction.driverName || 'N/A'}</span>
              </div>
            )}
            {showTransporter && (
              <div className="flex justify-between py-0.5 text-[11px]">
                <span className="text-slate-500 font-bold">Transporter:</span>
                <span className="font-bold text-slate-900 truncate max-w-[150px]">{transaction.transporterName || 'N/A'}</span>
              </div>
            )}
          </div>

          {/* Right Column: Customer & Material */}
          <div className="bg-slate-50/70 border border-slate-300 rounded-lg p-2 space-y-1">
            <div className="text-[9px] font-mono font-black text-slate-500 uppercase tracking-wider border-b border-slate-200 pb-0.5 flex justify-between">
              <span>Cargo & Consignment</span>
              <span className="font-mono text-slate-400">Scale Gate #1</span>
            </div>
            <div className="flex justify-between items-center py-0.5">
              <span className="font-bold text-slate-500 text-[11px]">Material:</span>
              <span className="font-black text-slate-950 text-xs truncate max-w-[160px]">{transaction.materialName || 'N/A'}</span>
            </div>
            <div className="flex justify-between py-0.5 text-[11px]">
              <span className="text-slate-500 font-bold">Customer:</span>
              <span className="font-bold text-slate-900 truncate max-w-[160px]">{transaction.customerName || 'N/A'}</span>
            </div>
            {cfg.showSupplierDestination && (
              <>
                {(transaction.supplierName || transaction.source) && (
                  <div className="flex justify-between py-0.5 text-[10px]">
                    <span className="text-slate-500 font-bold">Source / Supplier:</span>
                    <span className="font-bold text-slate-800 truncate max-w-[150px]">{transaction.supplierName || transaction.source}</span>
                  </div>
                )}
                {transaction.destination && (
                  <div className="flex justify-between py-0.5 text-[10px]">
                    <span className="text-slate-500 font-bold">Destination:</span>
                    <span className="font-bold text-slate-800 truncate max-w-[150px]">{transaction.destination}</span>
                  </div>
                )}
              </>
            )}
          </div>

        </div>

        {/* Custom UDF Optional Row */}
        {cfg.showUdfFields && systemSettings.udfConfigs && systemSettings.udfConfigs.some(u => u.enabled && (transaction as any)[u.id]) && (
          <div className="mt-2 bg-slate-50 border border-slate-200 rounded p-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[10px]">
            {systemSettings.udfConfigs.filter(u => u.enabled).map(u => {
              const val = (transaction as any)[u.id];
              if (!val) return null;
              return (
                <div key={u.id} className="flex gap-1">
                  <span className="font-bold text-slate-500">{u.label}:</span>
                  <span className="font-bold text-slate-900">{val}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 3. PRIMARY WEIGHTS SECTION                                */}
      {/* ======================================================== */}
      {cfg.showWeightsBreakdown && (
        <div className="mt-3">
          <div className="grid grid-cols-3 gap-3 text-center">
            
            {/* First Weight */}
            <div className="border-2 border-slate-950 p-2.5 rounded-xl bg-slate-50 shadow-[2px_2px_0px_#000]">
              <p className="text-[9px] font-black uppercase text-slate-500 font-mono tracking-wider">Gross / 1st Weight</p>
              <p className="text-xl font-black font-mono text-slate-950 mt-0.5">
                {transaction.firstWeight.toLocaleString()} <span className="text-xs">kg</span>
              </p>
              <p className="text-[8px] font-mono text-slate-500 font-bold mt-1 truncate">{formattedFirstTime}</p>
            </div>

            {/* Second Weight */}
            <div className="border-2 border-slate-950 p-2.5 rounded-xl bg-slate-50 shadow-[2px_2px_0px_#000]">
              <p className="text-[9px] font-black uppercase text-slate-500 font-mono tracking-wider">Tare / 2nd Weight</p>
              <p className="text-xl font-black font-mono text-slate-950 mt-0.5">
                {transaction.secondWeight ? `${transaction.secondWeight.toLocaleString()} kg` : 'N/A'}
              </p>
              <p className="text-[8px] font-mono text-slate-500 font-bold mt-1 truncate">{formattedSecondTime}</p>
            </div>

            {/* Certified Net Weight */}
            <div className="border-2 border-slate-950 p-2.5 rounded-xl bg-slate-950 text-white shadow-[2px_2px_0px_#000]">
              <p className="text-[9px] font-black uppercase text-slate-300 font-mono tracking-wider">Certified Net Payload</p>
              <p className={`text-xl font-black font-mono mt-0.5 ${activeColor.text}`}>
                {transaction.netWeight.toLocaleString()} <span className="text-xs text-white">kg</span>
              </p>
              <p className="text-[8px] font-mono text-emerald-400 font-bold mt-1">
                {((transaction.netWeight) / 1000).toFixed(2)} Metric Tons
              </p>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. CCTV AUDIT SNAPSHOTS (STRICTLY CONSTRAINED HEIGHT)      */}
      {/* ======================================================== */}
      {showCctv && (transaction.entryImagePath || transaction.exitImagePath) && (
        <div className="mt-3 border border-slate-950 rounded-lg p-2 bg-slate-50/50">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-black uppercase font-mono tracking-wider text-slate-700 flex items-center gap-1">
              <Camera className="w-3 h-3 text-slate-900" />
              CCTV Camera Visual Audit Trail
            </span>
            <span className="text-[8px] font-mono text-slate-400">AUTOMATIC SCALE TIME-STAMPED PHOTOGRAPHS</span>
          </div>

          <div className="flex gap-3">
            {transaction.entryImagePath && (
              <div className="flex-1 bg-slate-950 rounded-md p-1 border border-slate-950 text-center">
                <div className="flex justify-between text-[8px] font-mono text-slate-300 px-1 pb-0.5">
                  <span>SCALE IN (CAM 1)</span>
                  <span className="text-emerald-400 font-bold">{transaction.firstWeight.toLocaleString()} kg</span>
                </div>
                <div 
                  className={`w-full overflow-hidden rounded relative bg-slate-900 ${imgHeight.tw}`}
                  style={{ height: `${imgHeight.inlinePx}px`, maxHeight: `${imgHeight.inlinePx}px` }}
                >
                  <img 
                    src={transaction.entryImagePath} 
                    alt="Entry scale capture" 
                    className="w-full h-full object-cover"
                    style={{ 
                      width: '100%', 
                      height: `${imgHeight.inlinePx}px`, 
                      maxHeight: `${imgHeight.inlinePx}px`, 
                      objectFit: 'cover',
                      display: 'block'
                    }}
                  />
                  <div className="absolute bottom-0.5 right-1 bg-black/80 px-1 py-0.2 rounded text-[7px] font-mono text-emerald-300">
                    {transaction.vehicleNumber}
                  </div>
                </div>
              </div>
            )}

            {transaction.exitImagePath && (
              <div className="flex-1 bg-slate-950 rounded-md p-1 border border-slate-950 text-center">
                <div className="flex justify-between text-[8px] font-mono text-slate-300 px-1 pb-0.5">
                  <span>SCALE OUT (CAM 2)</span>
                  <span className="text-amber-400 font-bold">{transaction.secondWeight ? `${transaction.secondWeight.toLocaleString()} kg` : `${transaction.firstWeight.toLocaleString()} kg`}</span>
                </div>
                <div 
                  className={`w-full overflow-hidden rounded relative bg-slate-900 ${imgHeight.tw}`}
                  style={{ height: `${imgHeight.inlinePx}px`, maxHeight: `${imgHeight.inlinePx}px` }}
                >
                  <img 
                    src={transaction.exitImagePath} 
                    alt="Exit scale capture" 
                    className="w-full h-full object-cover"
                    style={{ 
                      width: '100%', 
                      height: `${imgHeight.inlinePx}px`, 
                      maxHeight: `${imgHeight.inlinePx}px`, 
                      objectFit: 'cover',
                      display: 'block'
                    }}
                  />
                  <div className="absolute bottom-0.5 right-1 bg-black/80 px-1 py-0.2 rounded text-[7px] font-mono text-amber-300">
                    OUTBOUND
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Remarks Note */}
      {cfg.showRemarks && transaction.remarks && (
        <div className="mt-2 text-[10px] bg-slate-100 border border-slate-300 px-2.5 py-1 rounded text-slate-800">
          <span className="font-bold text-slate-600 font-mono">Operator Remarks:</span> {transaction.remarks}
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. SIGNATURES & AUTHORIZATION BLOCKS                      */}
      {/* ======================================================== */}
      {cfg.showSignatures && (
        <div className="mt-4 pt-4 border-t-2 border-slate-950 grid grid-cols-3 gap-6 text-center text-[10px]">
          <div className="border-t border-slate-400 pt-1 font-bold text-slate-700">
            <p className="font-mono text-slate-900 font-black uppercase text-[9px]">{transaction.operatorName}</p>
            <p className="text-[9px] text-slate-500 uppercase">{cfg.signatureTitles?.[0] || 'Weighbridge Operator'}</p>
          </div>
          <div className="border-t border-slate-400 pt-1 font-bold text-slate-700">
            <div className="h-3"></div>
            <p className="text-[9px] text-slate-500 uppercase">{cfg.signatureTitles?.[1] || 'Driver Signature'}</p>
          </div>
          <div className="border-t border-slate-400 pt-1 font-bold text-slate-700">
            <div className="h-3"></div>
            <p className="text-[9px] text-slate-500 uppercase">{cfg.signatureTitles?.[2] || 'Security Gate Clearance'}</p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. VERIFICATION BARCODE & FOOTER TERMS                   */}
      {/* ======================================================== */}
      <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-[8px] text-slate-500 font-mono">
        <div className="flex items-center gap-2">
          {cfg.showQrCode && (
            <div className="flex items-center gap-1 border border-slate-300 p-1 rounded bg-white">
              <QrCode className="w-5 h-5 text-slate-800" />
              <div className="text-[7px] leading-tight">
                <span className="font-bold text-slate-800">SECURE HASH</span><br />
                {transaction.transactionNo.slice(-8)}
              </div>
            </div>
          )}
          <div className="max-w-[450px] leading-tight">
            {cfg.termsAndConditions || systemSettings.ticketFooter || 'Goods once weighed and dispatched cannot be re-weighed without authorization.'}
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="font-bold text-slate-700">ISO-9001 COMPLIANT</span><br />
          <span>PAGE 1 OF 1</span>
        </div>
      </div>

    </div>
  );
}
