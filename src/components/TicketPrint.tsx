import React, { useRef, useState } from 'react';
import { Printer, X, FileText, CheckCircle2, Mail, MessageSquare } from 'lucide-react';
import { WeighmentTransaction, SystemSettings } from '../types';
import TicketTemplate from './TicketTemplate';
import { printDocketTicket } from '../utils/printHelper';
import EmailDocketModal from './EmailDocketModal';
import WhatsAppDocketModal from './WhatsAppDocketModal';

interface TicketPrintProps {
  transaction: WeighmentTransaction;
  systemSettings: SystemSettings;
  onClose: () => void;
}

export default function TicketPrint({ transaction, systemSettings, onClose }: TicketPrintProps) {
  const defaultPaper = systemSettings.printFormat?.paperSize === 'Thermal_3inch' ? 'Thermal' : 'A4';
  const [printFormat, setPrintFormat] = useState<'A4' | 'Thermal'>(defaultPaper);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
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
    if (!printContent) return;

    printDocketTicket(
      printContent,
      `${systemSettings.ticketTitle || 'Weighment Certificate'} - ${transaction.transactionNo}`,
      printFormat === 'Thermal'
    );
  };

  return (
    <div id="print-modal-container" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Controls Header */}
        <div className="bg-slate-950 px-6 py-4 flex items-center justify-between border-b-4 border-slate-950 text-white">
          <div className="flex items-center gap-2 text-white font-black text-xs uppercase tracking-wider font-mono">
            <FileText className={`w-5 h-5 ${activeColor.text}`} />
            <span>Weighment Ticket Printer</span>
            <span className="hidden sm:inline-flex items-center gap-1 ml-2 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 text-[10px] font-mono font-bold">
              <CheckCircle2 className="w-3 h-3" /> 1-PAGE GUARANTEE
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Format Selector toggles */}
            <div className="flex bg-slate-900 rounded-lg p-1 text-xs border border-slate-800 font-mono">
              <button 
                onClick={() => setPrintFormat('A4')}
                className={`px-3 py-1.5 rounded-md transition font-bold ${printFormat === 'A4' ? `${activeColor.bg} text-white shadow-[1px_1px_0px_#000]` : 'text-slate-400 hover:text-white'}`}
              >
                A4 Single Page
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
              title="Close Printer Dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Ticket Canvas Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-200/80 flex justify-center border-b-2 border-slate-200">
          
          <div 
            ref={printAreaRef}
            className={`bg-white text-slate-900 border-2 border-slate-950 transition-all ${
              printFormat === 'Thermal' 
                ? 'w-[3.4in] p-2 shadow-[4px_4px_0px_#000]' 
                : 'w-[210mm] max-w-full shadow-[6px_6px_0px_#000]'
            }`}
          >
            <TicketTemplate 
              transaction={transaction} 
              systemSettings={systemSettings}
              overrideFormat={printFormat === 'Thermal' ? 'Thermal_3inch' : 'A4'}
              isPreview={false}
            />
          </div>

        </div>

        {/* Modal Controls Footer */}
        <div className="bg-slate-100 px-6 py-4 flex items-center justify-between border-t-2 border-slate-200">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wider font-mono">
              Output Format: <span className="text-slate-950 font-black">{printFormat === 'A4' ? 'A4 Office Sheet (Single Page)' : '3" Thermal Roll (Continuous)'}</span>
            </span>
            <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-bold">
              Images Clamped to 1-Page
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button 
              type="button"
              onClick={() => setShowEmailModal(true)}
              className="px-4 py-2.5 border-2 border-slate-950 bg-white hover:bg-slate-50 text-slate-900 text-xs font-black rounded-lg transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none font-mono uppercase flex items-center gap-2 cursor-pointer"
              title="Email Docket (includes Company Logo and CCTV Snapshots)"
            >
              <Mail className="w-4 h-4 text-orange-500" />
              <span>Email Docket</span>
            </button>
            <button 
              type="button"
              onClick={() => setShowWhatsAppModal(true)}
              className="px-4 py-2.5 border-2 border-slate-950 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 text-xs font-black rounded-lg transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none font-mono uppercase flex items-center gap-2 cursor-pointer"
              title="Send Docket by WhatsApp (Fast text-only without first and second images)"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>Send by WhatsApp</span>
            </button>
            <button 
              onClick={onClose}
              className="px-4 py-2.5 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-50 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none font-mono uppercase"
            >
              Close
            </button>
            <button 
              onClick={handlePrint}
              className={`px-6 py-2.5 text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2 rounded-lg border-2 border-slate-950 text-white transition-all shadow-[4px_4px_0px_#000] active:translate-y-[1px] active:shadow-none cursor-pointer ${activeColor.bg}`}
            >
              <Printer className="w-4 h-4" /> Print Docket (1 Page)
            </button>
          </div>
        </div>

      </div>

      {showEmailModal && (
        <EmailDocketModal
          transaction={transaction}
          systemSettings={systemSettings}
          onClose={() => setShowEmailModal(false)}
          onSwitchToWhatsApp={() => {
            setShowEmailModal(false);
            setShowWhatsAppModal(true);
          }}
        />
      )}

      {showWhatsAppModal && (
        <WhatsAppDocketModal
          transaction={transaction}
          systemSettings={systemSettings}
          onClose={() => setShowWhatsAppModal(false)}
        />
      )}
    </div>
  );
}
