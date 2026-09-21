import React, { useState } from 'react';
import { Mail, Send, CheckCircle2, AlertTriangle, X, FileText, Loader2 } from 'lucide-react';
import { SystemSettings } from '../types';
import { api } from '../utils/api';

interface EmailReportModalProps {
  reportType: string;
  dateRange?: string;
  summaryText: string;
  transactionsCount: number;
  systemSettings: SystemSettings;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export default function EmailReportModal({
  reportType,
  dateRange,
  summaryText,
  transactionsCount,
  systemSettings,
  onClose,
  onSuccess
}: EmailReportModalProps) {
  const emailSettings = systemSettings.emailSettings;
  const initialRecipient = emailSettings?.defaultEmail || 'dispatch@dgminerals.com';

  const [recipientInput, setRecipientInput] = useState<string>(initialRecipient);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successResult, setSuccessResult] = useState<{ message: string; recipients: string[]; status: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessResult(null);

    const recipients = recipientInput
      .split(/[,;\s]+/)
      .map(e => e.trim())
      .filter(e => e.length > 3 && e.includes('@'));

    if (recipients.length === 0) {
      setErrorMsg('Please enter at least one valid recipient email address.');
      return;
    }

    setSending(true);
    try {
      const res = await api.sendReportEmail({
        recipients,
        reportType,
        dateRange,
        summaryText,
        transactionsCount
      });

      if (res.success) {
        setSuccessResult({
          message: res.message,
          recipients: res.recipients,
          status: res.status
        });
        if (onSuccess) {
          onSuccess(`Report sent to ${res.recipients.join(', ')}`);
        }
      } else {
        setErrorMsg(res.message || 'Failed to dispatch report email.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error occurred while sending report email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-slate-950 px-6 py-4 flex items-center justify-between border-b-4 border-slate-950 text-white">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-orange-400" />
            <div>
              <h3 className="font-mono font-black text-sm uppercase tracking-wider text-white">
                Email Operations Report
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">
                Manual Report Summary Dispatch
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 bg-slate-50 overflow-y-auto">
          
          {/* Success Banner */}
          {successResult && (
            <div className="p-3 bg-emerald-50 border-2 border-emerald-600 rounded-xl space-y-1 text-emerald-950">
              <div className="flex items-center gap-2 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Report Dispatched Successfully!</span>
                <span className="text-[9px] font-mono uppercase bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded font-black">
                  {successResult.status}
                </span>
              </div>
              <p className="text-xs">{successResult.message}</p>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border-2 border-rose-600 rounded-lg flex items-start gap-2 text-rose-950 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Failed to Send Report:</strong>
                {errorMsg}
              </div>
            </div>
          )}

          {/* Report Metadata */}
          <div className="bg-white p-4 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000] space-y-2 text-xs">
            <div className="flex items-center gap-2 text-slate-900 font-bold border-b pb-2">
              <FileText className="w-4 h-4 text-orange-500" />
              <span className="uppercase font-mono">{reportType} Report</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500 font-mono uppercase block">Total Records</span>
                <span className="font-mono font-black text-slate-900">{transactionsCount} Transactions</span>
              </div>
              <div>
                <span className="text-slate-500 font-mono uppercase block">Date Filter</span>
                <span className="font-mono font-bold text-slate-900">{dateRange || 'All Records'}</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-mono font-black text-slate-900 uppercase">
                Recipient Email(s) <span className="text-rose-500">*</span>
              </label>
              <input 
                type="text"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder="director@plant.com, logistics@company.com"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
                required
              />
              <p className="text-[10px] text-slate-500 font-mono">
                Separate multiple emails with commas.
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-mono font-black text-slate-900 uppercase">
                Report Preview Summary
              </label>
              <pre className="p-3 bg-slate-900 text-slate-100 text-[11px] rounded-lg border-2 border-slate-950 overflow-x-auto max-h-32 whitespace-pre-wrap font-mono">
                {summaryText}
              </pre>
            </div>

            <div className="pt-3 flex items-center justify-end gap-3 border-t-2 border-slate-200">
              <button 
                type="button"
                onClick={onClose}
                className="px-4 py-2 border-2 border-slate-950 text-slate-800 text-xs font-black uppercase font-mono rounded-lg hover:bg-slate-100 transition shadow-[2px_2px_0px_#000]"
              >
                Close
              </button>

              <button 
                type="submit"
                disabled={sending}
                className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase font-mono rounded-lg transition border-2 border-slate-950 shadow-[3px_3px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Report Email</span>
                  </>
                )}
              </button>
            </div>
          </form>

        </div>

      </div>
    </div>
  );
}
