import React, { useRef, useState } from 'react';
import { Printer, X, Download, ShieldCheck, FileText, Camera } from 'lucide-react';
import { WeighmentTransaction, SystemSettings } from '../types';

interface TicketPrintProps {
  transaction: WeighmentTransaction;
  systemSettings: SystemSettings;
  onClose: () => void;
}

export default function TicketPrint({ transaction, systemSettings, onClose }: TicketPrintProps) {
  const [printFormat, setPrintFormat] = useState<'A4' | 'Thermal'>('A4');
  const printAreaRef = useRef<HTMLDivElement>(null);

  const accentColorMap = {
    orange: { text: 'text-[#F97316]', bg: 'bg-[#F97316]', hex: '#F97316', border: 'border-[#F97316]' },
    emerald: { text: 'text-emerald-600', bg: 'bg-emerald-600', hex: '#10B981', border: 'border-emerald-600' },
    slate: { text: 'text-slate-800', bg: 'bg-slate-800', hex: '#475569', border: 'border-slate-800' },
    blue: { text: 'text-blue-600', bg: 'bg-blue-600', hex: '#3B82F6', border: 'border-blue-500' },
  };

  const activeColor = accentColorMap[systemSettings.accentColor || 'orange'] || accentColorMap.orange;

  const handlePrint = () => {
    const printContent = printAreaRef.current?.innerHTML;
    
    // Simple window-print emulation using iframe or overriding body
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>${systemSettings.ticketTitle || 'Weighment Certificate'} - ${transaction.transactionNo}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700;800&display=swap');
              body { 
                font-family: 'Inter', sans-serif; 
                background: white; 
                color: black; 
                margin: 0; 
                padding: 20px;
              }
              .font-mono { font-family: 'JetBrains Mono', monospace; }
              .text-accent { color: ${activeColor.hex}; }
              .bg-accent { background-color: ${activeColor.hex}; }
              .border-accent { border-color: ${activeColor.hex}; }
              ${printFormat === 'Thermal' ? `
                body { 
                  width: 3in; 
                  padding: 10px; 
                  font-size: 11px;
                }
                .no-print { display: none; }
                .divider { border-bottom: 2px dashed black; margin: 8px 0; }
                .header { text-align: center; }
                .logo { font-size: 14px; font-weight: bold; }
                .grid-2 { display: flex; justify-content: space-between; margin: 3px 0; }
                .weight-box { border: 2px solid black; padding: 5px; text-align: center; margin: 8px 0; font-weight: bold; }
                .cctv-thumbnail { display: none; }
              ` : `
                .divider { border-bottom: 2px solid #000; margin: 15px 0; }
                .grid-container { display: grid; grid-template-cols: repeat(2, 1fr); gap: 15px; }
                .header-container { display: flex; justify-content: space-between; align-items: flex-start; }
                .weight-card { border: 2px solid #000; padding: 12px; border-radius: 8px; background-color: #F8FAFC; text-align: center; }
                .cctv-thumbnail { border: 2px solid #000; border-radius: 6px; padding: 4px; display: inline-block; width: 45%; margin-right: 5%; }
                .cctv-container { display: flex; margin-top: 15px; }
              `}
            </style>
          </head>
          <body>
            ${printContent}
            <script>
              window.onload = function() {
                window.print();
                window.close();
              }
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const formattedFirstTime = new Date(transaction.firstWeightTime).toLocaleString();
  const formattedSecondTime = transaction.secondWeightTime 
    ? new Date(transaction.secondWeightTime).toLocaleString() 
    : 'N/A';

  const showRfid = systemSettings.showRfid !== false;
  const showDriver = systemSettings.showDriver !== false;
  const showTransporter = systemSettings.showTransporter !== false;
  const showCctv = systemSettings.showCctv !== false;

  return (
    <div id="print-modal-container" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Controls Header */}
        <div className="bg-slate-950 px-6 py-4 flex items-center justify-between border-b-4 border-slate-950 text-white">
          <div className="flex items-center gap-2 text-white font-black text-xs uppercase tracking-wider font-mono">
            <FileText className={`w-5 h-5 ${activeColor.text}`} />
            <span>Weighment Ticket Printer</span>
          </div>
          <div className="flex items-center gap-4">
            {/* Format Selector toggles */}
            <div className="flex bg-slate-900 rounded-lg p-1 text-xs border border-slate-800">
              <button 
                onClick={() => setPrintFormat('A4')}
                className={`px-3 py-1.5 rounded-md transition font-bold ${printFormat === 'A4' ? `${activeColor.bg} text-white shadow-[1px_1px_0px_#000]` : 'text-slate-400 hover:text-white'}`}
              >
                A4 Sheet
              </button>
              <button 
                onClick={() => setPrintFormat('Thermal')}
                className={`px-3 py-1.5 rounded-md transition font-bold ${printFormat === 'Thermal' ? `${activeColor.bg} text-white shadow-[1px_1px_0px_#000]` : 'text-slate-400 hover:text-white'}`}
              >
                Thermal (3")
              </button>
            </div>
            
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Ticket Canvas Area */}
        <div className="flex-1 overflow-y-auto p-8 bg-slate-100 flex justify-center border-b-2 border-slate-200">
          
          <div 
            ref={printAreaRef}
            className={`bg-white text-slate-900 border-2 border-slate-950 p-8 ${
              printFormat === 'Thermal' 
                ? 'w-[3.5in] text-xs font-mono shadow-[4px_4px_0px_#000]' 
                : 'w-[210mm] min-h-[297mm] leading-relaxed shadow-[6px_6px_0px_#000]'
            }`}
          >
            {printFormat === 'A4' ? (
              /* ======================================================== */
              /* A4 DOCUMENT FORMAT                                       */
              /* ======================================================== */
              <div className="space-y-6 text-left">
                {/* Company Header */}
                <div className="flex justify-between items-start border-b-2 border-slate-950 pb-4">
                  <div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase font-display">{systemSettings.companyName}</h1>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mt-1">{systemSettings.weighbridgeName}</p>
                    <p className={`text-[10px] font-black font-mono uppercase tracking-wider mt-1 text-accent`}>{systemSettings.ticketTitle || 'Weighment Certificate'}</p>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border-2 border-slate-950 text-[10px] font-black text-emerald-950 uppercase tracking-wide">
                      <ShieldCheck className="w-3.5 h-3.5" /> SECURE TICKET
                    </span>
                    <p className="text-xs font-black font-mono text-slate-900 mt-2 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded">DOCKET ID: {transaction.transactionNo}</p>
                  </div>
                </div>

                {/* Grid info details */}
                <div className="grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Vehicle Details</p>
                    <table className="w-full mt-1.5 border-collapse text-xs">
                      <tbody>
                        <tr className="border-b border-slate-200">
                          <td className="py-2 font-bold text-slate-500 w-1/3">Vehicle No:</td>
                          <td className="py-2 font-black font-mono text-slate-950 text-sm">{transaction.vehicleNumber}</td>
                        </tr>
                        {showRfid && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500">RFID Tag:</td>
                            <td className="py-2 font-mono text-slate-950 font-bold">{transaction.rfidTag || 'N/A'}</td>
                          </tr>
                        )}
                        {showDriver && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500">Driver Name:</td>
                            <td className="py-2 font-black text-slate-950">{transaction.driverName || 'N/A'}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Weighment Process</p>
                    <table className="w-full mt-1.5 border-collapse text-xs">
                      <tbody>
                        <tr className="border-b border-slate-200">
                          <td className="py-2 font-bold text-slate-500 w-1/3">Process Type:</td>
                          <td className="py-2 font-black text-slate-950 uppercase">{transaction.processType} Weighment</td>
                        </tr>
                        <tr className="border-b border-slate-200">
                          <td className="py-2 font-bold text-slate-500">Customer/Co:</td>
                          <td className="py-2 font-black text-slate-950 truncate max-w-[180px]">{transaction.customerName}</td>
                        </tr>
                        <tr className="border-b border-slate-200">
                          <td className="py-2 font-bold text-slate-500">Material Desc:</td>
                          <td className="py-2 font-black text-slate-950 truncate max-w-[180px]">{transaction.materialName}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-y-4 text-sm">
                  <div>
                    <table className="w-full border-collapse text-xs">
                      <tbody>
                        {showTransporter && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500 w-[16.6%]">Transporter:</td>
                            <td className="py-2 font-black text-slate-950">{transaction.transporterName}</td>
                          </tr>
                        )}
                        {transaction.source && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500 w-[16.6%]">Cargo Source:</td>
                            <td className="py-2 font-black text-slate-950">{transaction.source}</td>
                          </tr>
                        )}
                        {transaction.destination && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500 w-[16.6%]">Destination:</td>
                            <td className="py-2 font-black text-slate-950">{transaction.destination}</td>
                          </tr>
                        )}
                        {systemSettings.udfConfigs && systemSettings.udfConfigs.filter(u => u.enabled).map(u => {
                          const val = (transaction as any)[u.id];
                          if (!val) return null;
                          return (
                            <tr key={u.id} className="border-b border-slate-200">
                              <td className="py-2 font-bold text-slate-500 w-[16.6%]">{u.label}:</td>
                              <td className="py-2 font-black text-slate-950">{val}</td>
                            </tr>
                          );
                        })}
                        {transaction.remarks && (
                          <tr className="border-b border-slate-200">
                            <td className="py-2 font-bold text-slate-500">Remarks/Notes:</td>
                            <td className="py-2 font-bold text-slate-900 italic">"{transaction.remarks}"</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Core Weights Table */}
                <div className="border-2 border-slate-950 rounded-xl overflow-hidden mt-4 shadow-[2px_2px_0px_#000]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950 text-white uppercase text-[10px] font-mono tracking-wider font-black">
                      <tr>
                        <th className="py-3 px-4">Weighment Phase</th>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4 text-right">Captured Load (kg)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                      <tr>
                        <td className="py-3 px-4 font-black text-slate-800">First Weighment (Gross/Tare)</td>
                        <td className="py-3 px-4 text-slate-500 font-mono">{formattedFirstTime}</td>
                        <td className="py-3 px-4 text-right font-mono font-black text-slate-950">{transaction.firstWeight.toLocaleString()} kg</td>
                      </tr>
                      {transaction.processType === 'Standard' && (
                        <tr>
                          <td className="py-3 px-4 font-black text-slate-800">Second Weighment (Tare/Gross)</td>
                          <td className="py-3 px-4 text-slate-500 font-mono">{formattedSecondTime}</td>
                          <td className="py-3 px-4 text-right font-mono font-black text-slate-950">
                            {transaction.secondWeight ? `${transaction.secondWeight.toLocaleString()} kg` : 'N/A'}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-slate-50 border-t-2 border-slate-950">
                        <td className="py-4 px-4 font-black text-slate-900 uppercase">Calculated Net Weight</td>
                        <td className="py-4 px-4 text-[10px] font-black text-slate-500 uppercase tracking-wide font-mono">
                          {transaction.processType === 'Standard' 
                            ? '| First Weight - Second Weight |' 
                            : 'First Weight - Stored Master Tare'}
                        </td>
                        <td className={`py-4 px-4 text-right font-mono text-lg font-black text-accent`}>
                          {transaction.netWeight.toLocaleString()} kg
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* CCTV Verification Images if available */}
                {showCctv && (transaction.entryImagePath || transaction.exitImagePath) && (
                  <div className="border-2 border-slate-950 rounded-xl p-4 bg-slate-50 shadow-[2px_2px_0px_#000]">
                    <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5 font-mono">
                      <Camera className={`w-4 h-4 text-accent`} /> CCTV IMAGE SECURE FOOTPRINT
                    </h4>
                    <div className="flex gap-4">
                      {transaction.entryImagePath && (
                        <div className="flex-1 bg-slate-950 border-2 border-slate-950 rounded-lg p-2 text-center">
                          <p className="text-[9px] font-mono font-black text-slate-400 mb-1">ENTRY CAPTURE [CAM-01]</p>
                          <div className="aspect-video bg-slate-900 overflow-hidden rounded relative flex items-center justify-center">
                            <img 
                              src={transaction.entryImagePath} 
                              alt="Entry Scale Capture" 
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[8px] font-mono text-emerald-400">
                              {transaction.firstWeight} kg
                            </div>
                          </div>
                        </div>
                      )}
                      {(transaction.processType === 'Standard' || transaction.processType === 'Single') && transaction.exitImagePath && (
                        <div className="flex-1 bg-slate-950 border-2 border-slate-950 rounded-lg p-2 text-center">
                          <p className="text-[9px] font-mono font-black text-slate-400 mb-1">EXIT CAPTURE [CAM-02]</p>
                          <div className="aspect-video bg-slate-900 overflow-hidden rounded relative flex items-center justify-center">
                            <img 
                              src={transaction.exitImagePath} 
                              alt="Exit Scale Capture" 
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[8px] font-mono text-amber-400">
                              {transaction.secondWeight || transaction.firstWeight} kg
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Footer Signatures */}
                <div className="pt-16 grid grid-cols-2 gap-12 text-xs">
                  <div className="text-center border-t-2 border-slate-950 pt-3">
                    <p className="font-black text-slate-950 uppercase tracking-wide text-[10px] font-mono">{transaction.operatorName}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Weighbridge Operator</p>
                  </div>
                  <div className="text-center border-t-2 border-slate-950 pt-3">
                    <div className="h-5"></div> {/* spacer */}
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Receiver / Driver Signature</p>
                  </div>
                </div>

                <div className="text-center text-[10px] text-slate-500 pt-8 border-t-2 border-dashed border-slate-200 font-mono font-bold uppercase tracking-wide">
                  {systemSettings.ticketFooter || 'This is a computer-generated weighment certificate securely verified via cryptographic token tags.'}
                </div>
              </div>
            ) : (
              /* ======================================================== */
              /* THERMAL 3-INCH COMPACT FORMAT                           */
              /* ======================================================== */
              <div className="space-y-4 font-mono text-[11px] leading-tight text-black text-left">
                <div className="text-center space-y-1">
                  <h2 className="text-xs font-black uppercase tracking-wider">{systemSettings.companyName}</h2>
                  <p className="font-bold">{systemSettings.weighbridgeName}</p>
                  <p className={`text-[9px] font-black uppercase text-accent`}>{systemSettings.ticketTitle || 'COMPACT THERMAL RECEIPT'}</p>
                  <div className="border-b-2 border-dashed border-slate-950 my-2"></div>
                </div>

                <div className="space-y-1 font-bold">
                  <div className="flex justify-between">
                    <span>TICKET NO:</span>
                    <span className="font-black">{transaction.transactionNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>VEHICLE:</span>
                    <span className="font-black">{transaction.vehicleNumber}</span>
                  </div>
                  {showRfid && transaction.rfidTag && (
                    <div className="flex justify-between">
                      <span>RFID TAG:</span>
                      <span>{transaction.rfidTag}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>PROCESS:</span>
                    <span className="uppercase">{transaction.processType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CUSTOMER:</span>
                    <span className="max-w-[150px] truncate">{transaction.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>MATERIAL:</span>
                    <span className="max-w-[150px] truncate">{transaction.materialName}</span>
                  </div>
                  {showDriver && transaction.driverName && (
                    <div className="flex justify-between">
                      <span>DRIVER:</span>
                      <span>{transaction.driverName}</span>
                    </div>
                  )}
                  {transaction.source && (
                    <div className="flex justify-between">
                      <span>SOURCE:</span>
                      <span>{transaction.source}</span>
                    </div>
                  )}
                  {transaction.destination && (
                    <div className="flex justify-between">
                      <span>DESTINATION:</span>
                      <span>{transaction.destination}</span>
                    </div>
                  )}
                  {systemSettings.udfConfigs && systemSettings.udfConfigs.filter(u => u.enabled).map(u => {
                    const val = (transaction as any)[u.id];
                    if (!val) return null;
                    return (
                      <div key={u.id} className="flex justify-between">
                        <span className="uppercase">{u.label}:</span>
                        <span>{val}</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-between">
                    <span>OPERATOR:</span>
                    <span>{transaction.operatorName}</span>
                  </div>
                </div>

                <div className="border-b-2 border-dashed border-slate-950 my-2"></div>

                <div className="space-y-1 font-bold">
                  <div className="flex justify-between font-black text-sm">
                    <span>WEIGHMENT 1:</span>
                    <span>{transaction.firstWeight.toLocaleString()} kg</span>
                  </div>
                  <div className="text-[9px] text-right text-slate-500">{formattedFirstTime}</div>
                  
                  {transaction.processType === 'Standard' && (
                    <>
                      <div className="flex justify-between font-black text-sm mt-1">
                        <span>WEIGHMENT 2:</span>
                        <span>{transaction.secondWeight ? `${transaction.secondWeight.toLocaleString()} kg` : 'N/A'}</span>
                      </div>
                      <div className="text-[9px] text-right text-slate-500">{formattedSecondTime}</div>
                    </>
                  )}
                </div>

                <div className="border-b-2 border-dashed border-slate-950 my-2"></div>

                <div className="flex justify-between text-xs font-black bg-slate-950 text-white p-1.5 border-2 border-slate-950">
                  <span>NET WEIGHT:</span>
                  <span>{transaction.netWeight.toLocaleString()} kg</span>
                </div>

                {transaction.remarks && (
                  <div className="mt-2 italic text-[10px] font-bold">
                    Note: "{transaction.remarks}"
                  </div>
                )}

                <div className="pt-8 space-y-6">
                  <div className="flex justify-between">
                    <div className="text-center w-[45%] border-t-2 border-slate-950 pt-1 font-bold">
                      <span>Operator</span>
                    </div>
                    <div className="text-center w-[45%] border-t-2 border-slate-950 pt-1 font-bold">
                      <span>Driver/Recv</span>
                    </div>
                  </div>
                  <div className="text-center text-[8px] font-bold uppercase">
                    {systemSettings.ticketFooter || 'THANK YOU FOR DRIVING SAFELY'}<br />
                    {new Date().toISOString().substring(0, 19).replace('T', ' ')}
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Modal Controls Footer */}
        <div className="bg-slate-100 px-6 py-4 flex items-center justify-between border-t-2 border-slate-200">
          <p className="text-xs text-slate-500 font-bold uppercase tracking-wider font-mono">
            Format: <span className="text-slate-900 font-black">{printFormat === 'A4' ? 'A4 Office Sheet' : '3" Thermal Roll'}</span>
          </p>
          <div className="flex items-center gap-3">
            <button 
              onClick={onClose}
              className="px-4 py-2.5 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-50 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
            >
              Close
            </button>
            <button 
              onClick={handlePrint}
              className={`px-5 py-2.5 text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2 rounded-lg border-2 border-slate-950 text-white transition-all shadow-[4px_4px_0px_#000] active:translate-y-[1px] active:shadow-none cursor-pointer ${activeColor.bg}`}
            >
              <Printer className="w-4 h-4" /> Print Docket
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
