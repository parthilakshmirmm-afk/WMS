import React, { useState, useEffect } from 'react';
import { 
  X, 
  MessageSquare, 
  Copy, 
  Check, 
  ExternalLink, 
  Phone, 
  User, 
  Truck, 
  Building2, 
  ShieldCheck, 
  AlertCircle,
  Clock,
  Send,
  EyeOff,
  Image,
  Smartphone,
  Plus,
  Zap,
  Monitor,
  Globe,
  CheckCircle2,
  Settings
} from 'lucide-react';
import { WeighmentTransaction, SystemSettings, Customer, Transporter, Driver, WhatsAppSettings, WhatsAppDispatchMethod } from '../types';
import { api } from '../utils/api';

interface WhatsAppDocketModalProps {
  transaction: WeighmentTransaction;
  systemSettings?: SystemSettings | null;
  customers?: Customer[];
  transporters?: Transporter[];
  drivers?: Driver[];
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export default function WhatsAppDocketModal({
  transaction,
  systemSettings,
  customers: initialCustomers,
  transporters: initialTransporters,
  drivers: initialDrivers,
  onClose,
  onSuccess
}: WhatsAppDocketModalProps) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Option: Send by WhatsApp without first and second images (default true as requested)
  const [excludeImages, setExcludeImages] = useState<boolean>(true);

  // WhatsApp System Settings (Default & Optional numbers, dispatch method)
  const [whatsAppSettings, setWhatsAppSettings] = useState<WhatsAppSettings | null>(null);
  const [dispatchMode, setDispatchMode] = useState<WhatsAppDispatchMethod>('direct_api');
  const [directSent, setDirectSent] = useState(false);
  const [fallbackUrls, setFallbackUrls] = useState<{ whatsappUrl: string; desktopUrl?: string } | null>(null);

  // Contact lookups
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers || []);
  const [transporters, setTransporters] = useState<Transporter[]>(initialTransporters || []);
  const [drivers, setDrivers] = useState<Driver[]>(initialDrivers || []);

  useEffect(() => {
    // Fetch WhatsApp Settings for default & optional numbers and default dispatch method
    api.getWhatsAppSettings().then(cfg => {
      if (cfg) {
        setWhatsAppSettings(cfg);
        if (cfg.dispatchMethod) {
          setDispatchMode(cfg.dispatchMethod);
        }
        // If phone number is not yet set by driver/customer, pre-populate default
        setPhoneNumber(prev => prev || cfg.defaultPhone || '');
      }
    }).catch(() => {});

    // Fetch customer/transporter/driver lists if not provided
    if (!initialCustomers || initialCustomers.length === 0) {
      api.getCustomers().then(data => setCustomers(data || [])).catch(() => {});
    }
    if (!initialTransporters || initialTransporters.length === 0) {
      api.getTransporters().then(data => setTransporters(data || [])).catch(() => {});
    }
    if (!initialDrivers || initialDrivers.length === 0) {
      api.getDrivers().then(data => setDrivers(data || [])).catch(() => {});
    }
  }, [initialCustomers, initialTransporters, initialDrivers]);

  // Find candidate contacts
  const matchedCustomer = customers.find(c => 
    (c.customerName && transaction.customerName && c.customerName.toLowerCase() === transaction.customerName.toLowerCase()) ||
    (c.customerCode && transaction.customerName && c.customerCode.toLowerCase() === transaction.customerName.toLowerCase())
  );

  const matchedTransporter = transporters.find(t => 
    (t.transporterName && transaction.transporterName && t.transporterName.toLowerCase() === transaction.transporterName.toLowerCase()) ||
    (t.transporterCode && transaction.transporterName && t.transporterCode.toLowerCase() === transaction.transporterName.toLowerCase())
  );

  const matchedDriver = drivers.find(d => 
    d.driverName && transaction.driverName && d.driverName.toLowerCase() === transaction.driverName.toLowerCase()
  );

  // Auto-select first available phone number
  useEffect(() => {
    if (matchedDriver && matchedDriver.mobileNumber) {
      setPhoneNumber(matchedDriver.mobileNumber);
      setRecipientName(`Driver: ${matchedDriver.driverName}`);
    } else if (matchedCustomer && matchedCustomer.phone) {
      setPhoneNumber(matchedCustomer.phone);
      setRecipientName(`Customer: ${matchedCustomer.customerName}`);
    } else if (matchedTransporter && matchedTransporter.phone) {
      setPhoneNumber(matchedTransporter.phone);
      setRecipientName(`Transporter: ${matchedTransporter.transporterName}`);
    }
  }, [matchedDriver?.id, matchedCustomer?.id, matchedTransporter?.id]);

  // Format date helper
  const formatDate = (isoString?: string) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return isoString;
    }
  };

  const netWeight = transaction.netWeight !== undefined 
    ? transaction.netWeight 
    : Math.abs((transaction.firstWeight || 0) - (transaction.secondWeight || 0));
  const netWeightMT = (netWeight / 1000).toFixed(2);

  const companyTitle = (systemSettings?.companyName || 'DG Cement & Minerals Corp').toUpperCase();
  const weighbridgeTitle = systemSettings?.weighbridgeName || 'Weighbridge Gate No. 1';
  const ticketTitle = (systemSettings?.ticketTitle || 'Weighment Certificate Docket').toUpperCase();

  // Generate WhatsApp Markdown Text (Supports Option: Exclude First and Second CCTV Images)
  const generateWhatsAppMessage = () => {
    const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const lines: (string | null)[] = [
      whatsAppSettings?.customMessagePrefix ? whatsAppSettings.customMessagePrefix.trim() : null,
      `⚖️ *${companyTitle}*`,
      `📍 _${weighbridgeTitle}_`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `📋 *${ticketTitle}*`,
      `🔢 *Docket No:* #${transaction.transactionNo}`,
      `🚛 *Vehicle Reg:* *${transaction.vehicleNumber}*`,
      `🏢 *Client / Customer:* ${transaction.customerName || transaction.supplierName || 'General Client'}`,
      `📦 *Material / Cargo:* ${transaction.materialName || 'Standard Load'}`,
      transaction.transporterName ? `🚚 *Transporter:* ${transaction.transporterName}` : null,
      transaction.driverName ? `👤 *Driver:* ${transaction.driverName}` : null,
      `🔄 *Process:* ${transaction.weighingProcess || transaction.processType || 'Standard'}`,
      (transaction.source || transaction.destination) ? `🛣️ *Route:* ${transaction.source || 'Origin'} ➔ ${transaction.destination || 'Destination'}` : null,
      ``,
      `⚖️ *WEIGHT CERTIFICATION:*`,
      `├ 1️⃣ *First Weight:* ${(transaction.firstWeight || 0).toLocaleString()} kg (${formatDate(transaction.firstWeightTime)})`,
      transaction.secondWeight !== undefined ? `├ 2️⃣ *Second Weight:* ${(transaction.secondWeight || 0).toLocaleString()} kg (${formatDate(transaction.secondWeightTime)})` : null,
      `└ 🏆 *CERTIFIED NET LOAD:* *${netWeight.toLocaleString()} KG* (*${netWeightMT} MT*)`,
      ``,
      // If user toggles excludeImages to false, append the 1st and 2nd photo references
      !excludeImages && transaction.entryImagePath 
        ? `📸 *First Weight Photo:* ${transaction.entryImagePath.startsWith('http') ? transaction.entryImagePath : `${originUrl}${transaction.entryImagePath}`}` 
        : null,
      !excludeImages && transaction.exitImagePath 
        ? `📸 *Second Weight Photo:* ${transaction.exitImagePath.startsWith('http') ? transaction.exitImagePath : `${originUrl}${transaction.exitImagePath}`}` 
        : null,
      (!excludeImages && (transaction.entryImagePath || transaction.exitImagePath)) ? `` : null,
      transaction.remarks ? `💬 *Remarks:* ${transaction.remarks}` : null,
      customMessage.trim() ? `📝 *Operator Note:* ${customMessage.trim()}` : null,
      `👮 *Scale Operator:* ${transaction.operatorName || 'Authorized Scale Operator'}`,
      `🕒 *Timestamp:* ${formatDate(new Date().toISOString())}`,
      whatsAppSettings?.customMessageSuffix ? `\n${whatsAppSettings.customMessageSuffix.trim()}` : null,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      excludeImages
        ? `_Computer-generated weighment certificate (Text-only docket without CCTV images)._`
        : `_Computer-generated weighment certificate verified with CCTV inspection photos._`
    ];

    return lines.filter(line => line !== null).join('\n');
  };

  const messageText = generateWhatsAppMessage();

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setErrorMsg('Failed to copy to clipboard automatically.');
    }
  };

  const handleSendWhatsApp = async (overrideMode?: WhatsAppDispatchMethod) => {
    setErrorMsg('');
    setSuccessMsg('');
    setFallbackUrls(null);
    setDirectSent(false);

    const mode = overrideMode || dispatchMode;

    // Clean phone number (strip spaces, symbols, plus)
    const rawClean = phoneNumber.replace(/[^0-9]/g, '');

    // Auto-prefix Indian country code if standard 10 digit
    let finalPhone = rawClean;
    if (finalPhone && finalPhone.length === 10 && !finalPhone.startsWith('91')) {
      finalPhone = `91${finalPhone}`;
    }

    if (!finalPhone && mode === 'direct_api') {
      setErrorMsg('A valid recipient mobile number is required to send directly via WhatsApp API.');
      return;
    }

    setSending(true);
    try {
      // 1. Dispatch via backend with selected dispatchMethod and excludeImages flag
      const res = await api.sendTransactionWhatsApp(transaction.id || transaction.transactionNo, {
        phone: finalPhone || undefined,
        recipientName: recipientName || undefined,
        customMessage: customMessage || undefined,
        excludeImages,
        dispatchMethod: mode
      });

      if (mode === 'direct_api') {
        if (res.directApiSent) {
          setDirectSent(true);
          const okMsg = `Weighment certificate docket #${transaction.transactionNo} delivered directly via WhatsApp API to +${finalPhone} in the background! (Zero browser tabs opened)`;
          setSuccessMsg(okMsg);
          if (onSuccess) {
            onSuccess(okMsg);
          }
          return;
        } else {
          // Direct API credentials not configured yet or returned an error
          setErrorMsg(res.message || 'Direct WhatsApp API gateway is not yet configured with API credentials.');
          setFallbackUrls({
            whatsappUrl: res.whatsappUrl,
            desktopUrl: res.desktopUrl
          });
          return;
        }
      }

      if (mode === 'desktop_app') {
        // Trigger native application protocol directly (no web browser tab)
        const desktopUrl = res.desktopUrl || `whatsapp://send?phone=${finalPhone}&text=${encodeURIComponent(messageText)}`;
        window.location.href = desktopUrl;
        const okMsg = `Launching official WhatsApp Desktop application directly (Bypassing browser login)...`;
        setSuccessMsg(okMsg);
        if (onSuccess) {
          onSuccess(okMsg);
        }
        return;
      }

      // browser_web mode
      const whatsappUrl = res.whatsappUrl || (finalPhone 
        ? `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(messageText)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`);

      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

      const okMsg = `WhatsApp Web opened in new browser tab for +${finalPhone}.`;
      setSuccessMsg(okMsg);
      if (onSuccess) {
        onSuccess(okMsg);
      }
    } catch (err: any) {
      console.error('Error dispatching WhatsApp docket:', err);
      setErrorMsg(err.message || 'Failed to dispatch WhatsApp docket.');
      const encodedMsg = encodeURIComponent(messageText);
      setFallbackUrls({
        whatsappUrl: `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodedMsg}`,
        desktopUrl: `whatsapp://send?phone=${finalPhone}&text=${encodedMsg}`
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200"
      id="whatsapp-docket-modal-overlay"
    >
      <div 
        className="bg-white w-full max-w-2xl rounded-xl border-2 border-slate-950 shadow-[8px_8px_0px_#000] overflow-hidden flex flex-col max-h-[92vh]"
        id="whatsapp-docket-modal-container"
      >
        {/* Header */}
        <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between border-b-2 border-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-700/80 rounded-lg border border-emerald-400/40">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-mono font-black text-sm uppercase tracking-wider text-white">
                  Send Docket by WhatsApp
                </h3>
                <span className="px-2 py-0.5 bg-emerald-950/50 text-emerald-200 text-[10px] font-mono font-bold rounded border border-emerald-400/30">
                  #{transaction.transactionNo}
                </span>
              </div>
              <p className="text-xs text-emerald-100 font-mono">
                {transaction.vehicleNumber} • Net Weight: {netWeight.toLocaleString()} kg
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-emerald-700 rounded-lg text-emerald-100 hover:text-white transition-colors cursor-pointer"
            id="close-whatsapp-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informative Banner: Explaining Exclude First & Second Images Option */}
        <div className={`border-b px-6 py-2.5 flex items-center justify-between text-xs font-medium transition-colors ${
          excludeImages ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          <div className="flex items-center gap-2">
            {excludeImages ? (
              <EyeOff className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Image className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>
              {excludeImages ? (
                <><strong>Fast Text-Only Mode:</strong> 1st & 2nd CCTV camera images are excluded for instant lightweight WhatsApp delivery.</>
              ) : (
                <><strong>Image Links Enabled:</strong> Verified snapshot links to 1st (Entry) and 2nd (Exit) scale photos will be appended to the WhatsApp docket.</>
              )}
            </span>
          </div>
          <span className={`px-2 py-0.5 font-mono text-[10px] font-bold rounded shrink-0 ${
            excludeImages ? 'bg-emerald-200/70 text-emerald-900' : 'bg-amber-200/70 text-amber-900'
          }`}>
            {excludeImages ? 'No Images Payload' : 'With Image Links'}
          </span>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 font-sans">
          {errorMsg && (
            <div className="p-3 bg-red-50 border-2 border-red-500 rounded-lg text-red-700 text-xs font-mono flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border-2 border-emerald-500 rounded-lg text-emerald-800 text-xs font-mono flex items-start gap-2">
              <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Success Banner when Sent Directly via API */}
          {directSent && (
            <div className="p-4 bg-emerald-100 border-2 border-emerald-700 rounded-lg text-emerald-950 text-xs font-mono shadow-[3px_3px_0px_#065f46] space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span className="font-black text-sm uppercase tracking-wide">
                  Sent Directly via WhatsApp API (Zero Browser Tabs Opened)!
                </span>
              </div>
              <p className="text-[11px] text-emerald-900 leading-relaxed">
                The weighment certificate docket was delivered in the background directly to recipient +{phoneNumber.replace(/[^0-9]/g, '')}. You do not need to keep any browser window or WhatsApp Web tab open.
              </p>
              <div className="pt-1 flex items-center justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-black text-xs uppercase rounded font-mono shadow-sm cursor-pointer"
                >
                  Done / Close
                </button>
              </div>
            </div>
          )}

          {/* Fallback Action Banner if Direct API is unconfigured */}
          {fallbackUrls && (
            <div className="p-4 bg-amber-50 border-2 border-amber-600 rounded-lg text-amber-950 text-xs font-mono shadow-[3px_3px_0px_#b45309] space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-black uppercase tracking-wider text-xs">Direct API Setup Required For 100% Background Send</div>
                  <p className="text-[11px] text-amber-900 mt-0.5 leading-relaxed">
                    To send directly in the background without opening any browser or login, configure your <strong>Meta WhatsApp Cloud API</strong> credentials or <strong>UltraMsg Gateway</strong> in <em>Settings &gt; WhatsApp</em>.
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-amber-300 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-amber-900 mr-1">Immediate Send Options:</span>
                {fallbackUrls.desktopUrl && (
                  <button
                    type="button"
                    onClick={() => handleSendWhatsApp('desktop_app')}
                    className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded font-bold text-[11px] flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Launch WhatsApp Desktop App (No Browser)</span>
                  </button>
                )}
                {fallbackUrls.whatsappUrl && (
                  <button
                    type="button"
                    onClick={() => handleSendWhatsApp('browser_web')}
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold text-[11px] flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in WhatsApp Web Browser</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Contact & Number Selection Chips */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-2 font-mono">
              Quick Contact / Number Suggestions:
            </label>
            <div className="flex flex-wrap gap-2">
              {/* Default Phone from Settings */}
              {whatsAppSettings?.defaultPhone && (
                <button
                  type="button"
                  onClick={() => {
                    setPhoneNumber(whatsAppSettings.defaultPhone);
                    setRecipientName(`Default: ${whatsAppSettings.defaultPhone}`);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                    phoneNumber === whatsAppSettings.defaultPhone
                      ? 'bg-emerald-100 border-emerald-700 text-emerald-900 font-bold shadow-sm'
                      : 'bg-white border-slate-300 hover:border-slate-900 text-slate-800'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Default Number: {whatsAppSettings.defaultPhone}</span>
                </button>
              )}

              {/* Optional Secondary Phone from Settings */}
              {whatsAppSettings?.optionalPhone && (
                <button
                  type="button"
                  onClick={() => {
                    setPhoneNumber(whatsAppSettings.optionalPhone!);
                    setRecipientName(`Supervisor / Secondary: ${whatsAppSettings.optionalPhone}`);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                    phoneNumber === whatsAppSettings.optionalPhone
                      ? 'bg-emerald-100 border-emerald-700 text-emerald-900 font-bold shadow-sm'
                      : 'bg-white border-slate-300 hover:border-slate-900 text-slate-800'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 text-slate-600" />
                  <span>Secondary Number: {whatsAppSettings.optionalPhone}</span>
                </button>
              )}

              {matchedDriver && (
                <button
                  type="button"
                  onClick={() => {
                    if (matchedDriver.mobileNumber) setPhoneNumber(matchedDriver.mobileNumber);
                    setRecipientName(`Driver: ${matchedDriver.driverName}`);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                    recipientName.includes('Driver') 
                      ? 'bg-emerald-100 border-emerald-700 text-emerald-900 font-bold shadow-sm' 
                      : 'bg-white border-slate-300 hover:border-slate-900 text-slate-800'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Driver: {matchedDriver.driverName} {matchedDriver.mobileNumber ? `(${matchedDriver.mobileNumber})` : '(No Phone)'}</span>
                </button>
              )}

              {matchedCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    if (matchedCustomer.phone) setPhoneNumber(matchedCustomer.phone);
                    setRecipientName(`Customer: ${matchedCustomer.customerName}`);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                    recipientName.includes('Customer') 
                      ? 'bg-emerald-100 border-emerald-700 text-emerald-900 font-bold shadow-sm' 
                      : 'bg-white border-slate-300 hover:border-slate-900 text-slate-800'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Customer: {matchedCustomer.customerName} {matchedCustomer.phone ? `(${matchedCustomer.phone})` : '(No Phone)'}</span>
                </button>
              )}

              {matchedTransporter && (
                <button
                  type="button"
                  onClick={() => {
                    if (matchedTransporter.phone) setPhoneNumber(matchedTransporter.phone);
                    setRecipientName(`Transporter: ${matchedTransporter.transporterName}`);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border-2 transition-all flex items-center gap-1.5 cursor-pointer ${
                    recipientName.includes('Transporter') 
                      ? 'bg-emerald-100 border-emerald-700 text-emerald-900 font-bold shadow-sm' 
                      : 'bg-white border-slate-300 hover:border-slate-900 text-slate-800'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5 text-orange-600" />
                  <span>Transporter: {matchedTransporter.transporterName} {matchedTransporter.phone ? `(${matchedTransporter.phone})` : '(No Phone)'}</span>
                </button>
              )}

              {!matchedDriver && !matchedCustomer && !matchedTransporter && !whatsAppSettings?.defaultPhone && (
                <span className="text-xs text-slate-500 font-mono italic">
                  No linked phone numbers found. Enter recipient number manually below.
                </span>
              )}
            </div>
          </div>

          {/* User Request Option: Send by WhatsApp without first and second images */}
          <div className="p-3.5 bg-slate-50 border-2 border-slate-950 rounded-lg flex items-start sm:items-center justify-between gap-3 shadow-[2px_2px_0px_#000]">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-lg border ${
                excludeImages 
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-800' 
                  : 'bg-amber-100 border-amber-400 text-amber-800'
              }`}>
                {excludeImages ? <EyeOff className="w-4 h-4" /> : <Image className="w-4 h-4" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-black uppercase tracking-wider text-slate-900">
                    Exclude 1st & 2nd CCTV Images
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    excludeImages ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                  }`}>
                    {excludeImages ? 'WITHOUT IMAGES (RECOMMENDED)' : 'WITH IMAGE LINKS'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 font-mono mt-0.5">
                  {excludeImages 
                    ? 'Dispatches docket in high-speed text without attaching 1st and 2nd camera images.'
                    : 'Appends direct links to 1st (Entry) and 2nd (Exit) weighment CCTV snapshots.'}
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input 
                type="checkbox"
                checked={excludeImages}
                onChange={(e) => setExcludeImages(e.target.checked)}
                className="sr-only peer"
                id="whatsapp-exclude-images-toggle"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {/* Dispatch Method Selection (Direct Background API vs Desktop App vs Browser Web) */}
          <div className="p-3.5 bg-slate-50 border-2 border-slate-950 rounded-lg shadow-[2px_2px_0px_#000] space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span>How to Dispatch WhatsApp:</span>
              </label>
              <span className="text-[10px] font-mono text-slate-500">
                {dispatchMode === 'direct_api' && 'Zero browser windows • Background API'}
                {dispatchMode === 'desktop_app' && 'Native desktop app • No browser login'}
                {dispatchMode === 'browser_web' && 'Browser tab • web.whatsapp.com'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDispatchMode('direct_api')}
                className={`p-2.5 text-left rounded-lg border-2 transition-all cursor-pointer flex flex-col justify-between ${
                  dispatchMode === 'direct_api'
                    ? 'bg-emerald-100/90 border-emerald-700 text-emerald-950 shadow-sm ring-2 ring-emerald-500/50'
                    : 'bg-white border-slate-300 hover:border-slate-600 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono font-black text-xs">
                    <Zap className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Direct API</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-emerald-700 text-white">
                    NO BROWSER
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-600 mt-1 leading-tight">
                  Background send. Never opens browser or login window.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDispatchMode('desktop_app')}
                className={`p-2.5 text-left rounded-lg border-2 transition-all cursor-pointer flex flex-col justify-between ${
                  dispatchMode === 'desktop_app'
                    ? 'bg-blue-100/90 border-blue-700 text-blue-950 shadow-sm ring-2 ring-blue-500/50'
                    : 'bg-white border-slate-300 hover:border-slate-600 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono font-black text-xs">
                    <Monitor className="w-3.5 h-3.5 text-blue-600" />
                    <span>Desktop App</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-blue-700 text-white">
                    APP PROTOCOL
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-600 mt-1 leading-tight">
                  Launches installed WhatsApp Desktop on PC via whatsapp://
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDispatchMode('browser_web')}
                className={`p-2.5 text-left rounded-lg border-2 transition-all cursor-pointer flex flex-col justify-between ${
                  dispatchMode === 'browser_web'
                    ? 'bg-amber-100/90 border-amber-700 text-amber-950 shadow-sm ring-2 ring-amber-500/50'
                    : 'bg-white border-slate-300 hover:border-slate-600 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono font-black text-xs">
                    <Globe className="w-3.5 h-3.5 text-amber-600" />
                    <span>Browser Web</span>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-amber-700 text-white">
                    WEB TAB
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-600 mt-1 leading-tight">
                  Opens web.whatsapp.com in new browser window.
                </p>
              </button>
            </div>
          </div>

          {/* Form Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5 font-mono">
                Recipient WhatsApp Phone Number:
              </label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="e.g. 9876543210 or 919876543210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border-2 border-slate-950 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  id="whatsapp-recipient-phone-input"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <span className="text-[11px] text-slate-500 font-mono mt-1 block">
                Include country code (e.g. 91 for India) or 10-digit mobile number.
              </span>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5 font-mono">
                Optional Operator Note:
              </label>
              <input
                type="text"
                placeholder="e.g. Verified by Gate No. 1, Approved for transit."
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border-2 border-slate-950 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                id="whatsapp-custom-note-input"
              />
              <span className="text-[11px] text-slate-500 font-mono mt-1 block">
                Appended to docket text for this dispatch.
              </span>
            </div>
          </div>

          {/* Live WhatsApp Message Bubble Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 font-mono flex items-center gap-1.5">
                <span>WhatsApp Message Preview</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                  excludeImages ? 'text-emerald-700 bg-emerald-100' : 'text-amber-700 bg-amber-100'
                }`}>
                  {excludeImages ? 'Formatted Text (Without CCTV Images)' : 'Formatted Text (With Image Links)'}
                </span>
              </label>
              <button
                type="button"
                onClick={handleCopyText}
                className="text-xs font-mono font-bold text-slate-700 hover:text-emerald-700 flex items-center gap-1 hover:underline cursor-pointer"
                id="copy-whatsapp-text-btn"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-600">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>

            {/* WhatsApp Styled Chat Bubble Container */}
            <div className="p-4 bg-[#efeae2] border-2 border-slate-950 rounded-lg relative overflow-hidden">
              {/* Subtle WhatsApp wallpaper pattern styling */}
              <div className="bg-white rounded-lg p-3.5 shadow-sm border border-emerald-100 max-w-lg relative">
                <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed select-all">
                  {messageText}
                </pre>
                <div className="flex items-center justify-end gap-1 mt-2 text-[10px] text-slate-400 font-mono">
                  <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="text-emerald-500 font-bold">✓✓</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-100 border-t-2 border-slate-950 px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="text-xs font-mono text-slate-600 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Audited dispatch logged to system history.</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-4 py-2 bg-white hover:bg-slate-50 border-2 border-slate-950 text-slate-900 text-xs font-black font-mono uppercase rounded-lg shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 cursor-pointer"
              id="whatsapp-modal-copy-btn"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-50 border-2 border-slate-950 text-slate-900 text-xs font-black font-mono uppercase rounded-lg shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none cursor-pointer"
              id="whatsapp-modal-close-btn"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleSendWhatsApp()}
              disabled={sending}
              className={`px-5 py-2 text-white border-2 border-slate-950 text-xs font-black font-mono uppercase rounded-lg shadow-[3px_3px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                dispatchMode === 'direct_api' 
                  ? 'bg-emerald-600 hover:bg-emerald-700' 
                  : dispatchMode === 'desktop_app' 
                    ? 'bg-blue-600 hover:bg-blue-700' 
                    : 'bg-emerald-700 hover:bg-emerald-800'
              }`}
              id="whatsapp-modal-send-btn"
            >
              {sending ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>{dispatchMode === 'direct_api' ? 'Dispatching...' : 'Opening...'}</span>
                </>
              ) : dispatchMode === 'direct_api' ? (
                <>
                  <Zap className="w-4 h-4 text-yellow-300" />
                  <span>Send Directly (No Browser)</span>
                </>
              ) : dispatchMode === 'desktop_app' ? (
                <>
                  <Monitor className="w-4 h-4" />
                  <span>Open in Desktop App</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Send via WhatsApp Web</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
