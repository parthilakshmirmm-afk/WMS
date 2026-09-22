import React, { useState, useEffect } from 'react';
import { Mail, Send, CheckCircle2, AlertTriangle, X, Building2, User, Truck, ShieldCheck, Loader2, MessageSquare } from 'lucide-react';
import { WeighmentTransaction, SystemSettings, Customer } from '../types';
import { api } from '../utils/api';

interface EmailDocketModalProps {
  transaction: WeighmentTransaction;
  systemSettings: SystemSettings;
  customers?: Customer[];
  onClose: () => void;
  onSuccess?: (message: string) => void;
  onSwitchToWhatsApp?: () => void;
}

export default function EmailDocketModal({
  transaction,
  systemSettings,
  customers = [],
  onClose,
  onSuccess,
  onSwitchToWhatsApp
}: EmailDocketModalProps) {
  const emailSettings = systemSettings.emailSettings;
  const isEmailEnabled = emailSettings?.enabled ?? true;
  const isAutoMode = emailSettings?.dispatchMode === 'automatic';

  // Find linked company email from Company Master
  const linkedCompany = customers.find(c => 
    c.customerName.trim().toLowerCase() === (transaction.customerName || '').trim().toLowerCase() ||
    c.customerName.trim().toLowerCase() === (transaction.supplierName || '').trim().toLowerCase()
  );
  const companyMasterEmail = linkedCompany?.email?.trim();

  // Initial recipients
  const [includeCompanyEmail, setIncludeCompanyEmail] = useState<boolean>(
    Boolean(companyMasterEmail && (emailSettings?.sendToCompanyEmail ?? true))
  );

  const initialDefault = emailSettings?.defaultEmail || 'dispatch@dgminerals.com';
  const [recipientInput, setRecipientInput] = useState<string>(initialDefault);
  const [customSubject, setCustomSubject] = useState<string>(
    `Weighment Certificate Docket #${transaction.transactionNo} - ${transaction.vehicleNumber} (${(transaction.netWeight || 0).toLocaleString()} kg Net)`
  );
  const [customMessage, setCustomMessage] = useState<string>('');

  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successResult, setSuccessResult] = useState<{ message: string; recipients: string[]; status: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessResult(null);

    // Parse recipients
    const manualList = recipientInput
      .split(/[,;\s]+/)
      .map(e => e.trim())
      .filter(e => e.length > 3 && e.includes('@'));

    const allRecipients = new Set<string>(manualList);
    if (includeCompanyEmail && companyMasterEmail) {
      allRecipients.add(companyMasterEmail.toLowerCase());
    }

    const finalList = Array.from(allRecipients);

    if (finalList.length === 0) {
      setErrorMsg('Please specify at least one valid recipient email address.');
      return;
    }

    setSending(true);
    try {
      const res = await api.sendTransactionEmail(transaction.id || transaction.transactionNo, {
        recipients: finalList,
        customMessage: customMessage.trim() || undefined,
        includeCompanyEmail
      });

      if (res.success) {
        setSuccessResult({
          message: res.message,
          recipients: res.recipients,
          status: res.status
        });
        if (onSuccess) {
          onSuccess(`Docket #${transaction.transactionNo} emailed to ${res.recipients.join(', ')}`);
        }
      } else {
        setErrorMsg(res.message || 'Failed to dispatch email.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error occurred while sending email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-950 px-6 py-4 flex items-center justify-between border-b-4 border-slate-950 text-white">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-orange-400" />
            <div>
              <h3 className="font-mono font-black text-sm uppercase tracking-wider text-white">
                Email Weighment Docket
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">
                Manual Docket Dispatch & Notification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase border border-slate-700 ${
              isAutoMode ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'
            }`}>
              {isAutoMode ? '⚡ Auto-Dispatch Configured' : '✋ Manual-Only Mode'}
            </span>

            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50">
          
          {/* Email Service Status Banner if disabled */}
          {!isEmailEnabled && (
            <div className="p-3 bg-amber-50 border-2 border-amber-600 rounded-lg flex items-start gap-2 text-amber-950 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Email Service is currently toggled OFF in Settings</strong>
                Manual sending from this screen will still test and dispatch, but automatic sending is paused until enabled.
              </div>
            </div>
          )}

          {/* Success Banner */}
          {successResult && (
            <div className="p-4 bg-emerald-50 border-2 border-emerald-600 rounded-xl space-y-2 text-emerald-950 shadow-[2px_2px_0px_#10B981]">
              <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Email Dispatched Successfully!</span>
                <span className="text-[10px] font-mono uppercase bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-black">
                  {successResult.status}
                </span>
              </div>
              <p className="text-xs text-emerald-800">{successResult.message}</p>
              <div className="text-[11px] font-mono bg-white p-2 rounded border border-emerald-300 text-slate-800">
                <strong>Delivered To:</strong> {successResult.recipients.join(', ')}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border-2 border-rose-600 rounded-lg flex items-start gap-2 text-rose-950 text-xs shadow-[2px_2px_0px_#E11D48]">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Failed to Send Email:</strong>
                {errorMsg}
              </div>
            </div>
          )}

          {/* Docket Summary Card */}
          <div className="bg-white p-4 rounded-xl border-2 border-slate-950 shadow-[3px_3px_0px_#000] space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="font-mono font-black text-slate-900 text-sm">
                Docket #{transaction.transactionNo}
              </div>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded text-[10px] font-mono font-bold border border-slate-300">
                {transaction.weighingProcess || transaction.processType}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Vehicle</span>
                <span className="font-mono font-black text-slate-900">{transaction.vehicleNumber}</span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Company</span>
                <span className="font-bold text-slate-900 truncate block">{transaction.customerName || 'General Client'}</span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Material Cargo</span>
                <span className="font-bold text-slate-700 truncate block">{transaction.materialName || 'Load'}</span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Certified Net Weight</span>
                <span className="font-mono font-black text-emerald-700 text-sm">
                  {(transaction.netWeight || 0).toLocaleString()} kg
                </span>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSend} className="space-y-4">
            
            {/* Primary Default Email Field */}
            <div className="space-y-1">
              <label className="block text-xs font-mono font-black text-slate-900 uppercase">
                Primary / Default Recipient(s) <span className="text-rose-500">*</span>
              </label>
              <input 
                type="text"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder="dispatch@company.com, manager@plant.com"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
                required
              />
              <p className="text-[10px] text-slate-500 font-mono">
                Separate multiple addresses with commas or spaces. Defaults from System Settings.
              </p>
            </div>

            {/* Company Master Email Option */}
            <div className="p-3 bg-white border-2 border-slate-950 rounded-xl shadow-[2px_2px_0px_#000] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-orange-500" />
                  <span className="text-xs font-black uppercase text-slate-900 font-mono">
                    Company Master Email
                  </span>
                </div>
                {companyMasterEmail ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold">
                    Found in Master
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-mono font-bold">
                    No Email in Master
                  </span>
                )}
              </div>

              {companyMasterEmail ? (
                <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer pt-1">
                  <input 
                    type="checkbox"
                    checked={includeCompanyEmail}
                    onChange={(e) => setIncludeCompanyEmail(e.target.checked)}
                    className="w-4 h-4 rounded border-2 border-slate-950 text-orange-600 focus:ring-orange-500 cursor-pointer"
                  />
                  <span>
                    Also send to registered company email: <strong className="font-mono text-slate-950">{companyMasterEmail}</strong> ({linkedCompany?.customerName})
                  </span>
                </label>
              ) : (
                <p className="text-[11px] text-slate-500 italic">
                  Company "{transaction.customerName}" has no email registered in Company Master entries. You can add their email address manually above.
                </p>
              )}
            </div>

            {/* Subject Line */}
            <div className="space-y-1">
              <label className="block text-xs font-mono font-black text-slate-900 uppercase">
                Email Subject
              </label>
              <input 
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-mono"
              />
            </div>

            {/* Custom Notes / Message */}
            <div className="space-y-1">
              <label className="block text-xs font-mono font-black text-slate-900 uppercase">
                Custom Operator Message / Note <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <textarea 
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                rows={2}
                placeholder="Add special delivery remarks, driver instructions, or inspection notes..."
                className="w-full px-3 py-2 text-xs bg-white border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] focus:ring-2 focus:ring-orange-500 outline-none font-sans"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-between gap-3 border-t-2 border-slate-200">
              {onSwitchToWhatsApp ? (
                <button
                  type="button"
                  onClick={onSwitchToWhatsApp}
                  className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 border-2 border-slate-950 text-emerald-900 text-xs font-black uppercase font-mono rounded-lg transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 cursor-pointer"
                  title="Switch to WhatsApp Dispatch (Fast text-only without CCTV images)"
                >
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  <span>Send by WhatsApp</span>
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button 
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border-2 border-slate-950 text-slate-800 text-xs font-black uppercase font-mono rounded-lg hover:bg-slate-100 transition shadow-[2px_2px_0px_#000] cursor-pointer"
                >
                  Close
                </button>

                <button 
                  type="submit"
                  disabled={sending}
                  className="px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase font-mono rounded-lg transition border-2 border-slate-950 shadow-[3px_3px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Docket...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Email Docket</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </form>

        </div>

      </div>
    </div>
  );
}
