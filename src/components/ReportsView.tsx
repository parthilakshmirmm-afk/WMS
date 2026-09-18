import React, { useState, useEffect } from 'react';
import { 
  Compass, Search, Filter, Printer, Download, RefreshCw, FileText, 
  Trash2, ShieldAlert, ArrowRightLeft, User, Check, ShieldCheck, BadgeInfo, Eye, Tag,
  Pencil, Lock, Scale, AlertTriangle
} from 'lucide-react';
import { api } from '../utils/api';
import { 
  WeighmentTransaction, AuditLog, SystemSettings,
  Vehicle, Customer, Material, Transporter, Driver, Source, Destination
} from '../types';
import { printReportLedger } from '../utils/printHelper';

interface ReportsViewProps {
  onPrintTicket: (tx: WeighmentTransaction) => void;
  userPrivileges: string[];
}

type ReportType = 
  | 'detailed' | 'daily' | 'vehicle' | 'customer' | 'material' | 'transporter' 
  | 'driver' | 'pending' | 'completed' | 'single' | 'standard' | 'audit_logs' | 'cancelled';

export default function ReportsView({ onPrintTicket, userPrivileges }: ReportsViewProps) {
  const [reportType, setReportType] = useState<ReportType>('detailed');
  const [transactions, setTransactions] = useState<WeighmentTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);

  // Filter Variables
  const [ticketQuery, setTicketQuery] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10)); // Default today
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [vehicleQuery, setVehicleQuery] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [materialQuery, setMaterialQuery] = useState('');
  const [transporterQuery, setTransporterQuery] = useState('');
  const [driverQuery, setDriverQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [weighingProcessQuery, setWeighingProcessQuery] = useState('');

  // Dialog controllers for cancellation
  const [cancellingTx, setCancellingTx] = useState<WeighmentTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Dialog controllers for editing transactions (Weights & Timestamps Locked)
  const [editingTx, setEditingTx] = useState<WeighmentTransaction | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState<{
    vehicleNumber: string;
    rfidTag: string;
    customerName: string;
    materialName: string;
    transporterName: string;
    driverName: string;
    weighingProcess: string;
    source: string;
    destination: string;
    remarks: string;
    udf1: string;
    udf2: string;
    udf3: string;
    udf4: string;
    udf5: string;
    udf6: string;
    udf7: string;
  }>({
    vehicleNumber: '',
    rfidTag: '',
    customerName: '',
    materialName: '',
    transporterName: '',
    driverName: '',
    weighingProcess: '',
    source: '',
    destination: '',
    remarks: '',
    udf1: '',
    udf2: '',
    udf3: '',
    udf4: '',
    udf5: '',
    udf6: '',
    udf7: '',
  });

  // Master lists for auto-suggest/dropdown selection
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [customersList, setCustomersList] = useState<Customer[]>([]);
  const [materialsList, setMaterialsList] = useState<Material[]>([]);
  const [transportersList, setTransportersList] = useState<Transporter[]>([]);
  const [driversList, setDriversList] = useState<Driver[]>([]);
  const [sourcesList, setSourcesList] = useState<Source[]>([]);
  const [destinationsList, setDestinationsList] = useState<Destination[]>([]);

  // Status/Audit message
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [txs, logs, settings, vList, cList, mList, tList, dList, sList, dstList] = await Promise.all([
        api.getTransactions(),
        api.getAuditLogs(),
        api.getSystemSettings().catch(() => null),
        api.getVehicles().catch(() => []),
        api.getCustomers().catch(() => []),
        api.getMaterials().catch(() => []),
        api.getTransporters().catch(() => []),
        api.getDrivers().catch(() => []),
        api.getSources().catch(() => []),
        api.getDestinations().catch(() => [])
      ]);
      setTransactions(txs);
      setAuditLogs(logs);
      if (settings) setSystemSettings(settings);
      if (vList) setVehiclesList(vList);
      if (cList) setCustomersList(cList);
      if (mList) setMaterialsList(mList);
      if (tList) setTransportersList(tList);
      if (dList) setDriversList(dList);
      if (sList) setSourcesList(sList);
      if (dstList) setDestinationsList(dstList);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to pull transaction logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [reportType]);

  const hasDeletePrivilege = () => {
    return userPrivileges.includes('delete_transaction');
  };

  const hasEditPrivilege = () => {
    return userPrivileges.includes('edit_transaction') || userPrivileges.includes('create_transaction') || userPrivileges.includes('delete_transaction');
  };

  const hasExportPrivilege = () => {
    return userPrivileges.includes('export_reports');
  };

  // Filter Transaction Logic
  const filteredTransactions = transactions.filter(tx => {
    // 0. Ticket Number filter
    if (ticketQuery && !tx.transactionNo.toLowerCase().includes(ticketQuery.toLowerCase())) return false;

    // 1. Date Range checks
    const txDate = tx.firstWeightTime.slice(0, 10);
    if (startDate && txDate < startDate) return false;
    if (endDate && txDate > endDate) return false;

    // 2. Keyword query matches
    if (vehicleQuery && !tx.vehicleNumber.toLowerCase().includes(vehicleQuery.toLowerCase())) return false;
    if (customerQuery && !tx.customerName.toLowerCase().includes(customerQuery.toLowerCase())) return false;
    if (materialQuery && !tx.materialName.toLowerCase().includes(materialQuery.toLowerCase())) return false;
    if (transporterQuery && !tx.transporterName.toLowerCase().includes(transporterQuery.toLowerCase())) return false;
    if (driverQuery && !tx.driverName.toLowerCase().includes(driverQuery.toLowerCase())) return false;

    // 3. Source & Destination filter
    if (sourceQuery && !(tx.source || '').toLowerCase().includes(sourceQuery.toLowerCase())) return false;
    if (destinationQuery && !(tx.destination || '').toLowerCase().includes(destinationQuery.toLowerCase())) return false;

    // 4. Weighing Process filter
    if (weighingProcessQuery && weighingProcessQuery !== 'All') {
      const actualProcess = (tx.weighingProcess || tx.processType || '').toLowerCase();
      if (actualProcess !== weighingProcessQuery.toLowerCase()) {
        return false;
      }
    }

    // 5. Report specific type logic
    switch (reportType) {
      case 'cancelled':
        return tx.isCancelled === true;
      case 'pending':
        return tx.status === 'Pending' && !tx.isCancelled;
      case 'completed':
        return tx.status === 'Completed' && !tx.isCancelled;
      case 'single':
        return (tx.processType === 'Single' || tx.weighingProcess === 'Single') && !tx.isCancelled;
      case 'standard':
        return (tx.processType === 'Standard' || tx.weighingProcess !== 'Single') && !tx.isCancelled;
      default:
        return true;
    }
  });

  // Edit Transaction Action Trigger
  const triggerEditDialog = (tx: WeighmentTransaction) => {
    if (!hasEditPrivilege()) {
      alert('Access Denied: Your account role does not have permission to edit transaction details.');
      return;
    }
    setEditingTx(tx);
    setEditForm({
      vehicleNumber: tx.vehicleNumber || '',
      rfidTag: tx.rfidTag || '',
      customerName: tx.customerName || '',
      materialName: tx.materialName || '',
      transporterName: tx.transporterName || '',
      driverName: tx.driverName || '',
      weighingProcess: tx.weighingProcess || tx.processType || 'Standard',
      source: tx.source || '',
      destination: tx.destination || '',
      remarks: tx.remarks || '',
      udf1: tx.udf1 || '',
      udf2: tx.udf2 || '',
      udf3: tx.udf3 || '',
      udf4: tx.udf4 || '',
      udf5: tx.udf5 || '',
      udf6: tx.udf6 || '',
      udf7: tx.udf7 || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    if (!editForm.vehicleNumber.trim()) {
      alert('Vehicle Number is mandatory.');
      return;
    }
    if (!editForm.customerName.trim()) {
      alert('Company (Customer / Supplier) name is mandatory.');
      return;
    }
    if (!editForm.materialName.trim()) {
      alert('Material name is mandatory.');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await api.updateTransaction(editingTx.id, {
        ...editForm,
        vehicleNumber: editForm.vehicleNumber.toUpperCase().trim()
      });

      setTransactions(prev => prev.map(t => t.id === updated.id ? updated : t));
      setSuccessMsg(`Transaction #${updated.transactionNo} (${updated.status}) details updated successfully. Certified weights & timestamps remain tamper-proof.`);
      setEditingTx(null);
      fetchLogs();
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err: any) {
      alert(err.message || 'Failed to update transaction details.');
    } finally {
      setSavingEdit(false);
    }
  };

  // Cancel Transaction Action
  const triggerCancelDialog = (tx: WeighmentTransaction) => {
    if (!hasDeletePrivilege()) {
      alert('Access Denied: Your account role does not have permission to void weighment dockets.');
      return;
    }
    setCancelReason('');
    setCancellingTx(tx);
  };

  const submitCancellation = async () => {
    if (!cancelReason.trim()) {
      alert('Cancellation reason is required to audit this voided transaction.');
      return;
    }
    try {
      await api.cancelTransaction(cancellingTx!.id, cancelReason);
      setSuccessMsg(`Docket ${cancellingTx!.transactionNo} voided and audited successfully.`);
      setCancellingTx(null);
      fetchLogs();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to void docket.');
    }
  };

  // Real local exports for Excel/CSV and PDF printable document
  const handleExport = (format: 'Excel' | 'PDF') => {
    if (!hasExportPrivilege()) {
      alert('Access Denied: Your user role does not contain report exporting privileges.');
      return;
    }

    if (format === 'Excel') {
      const headers = [
        'Transaction No', 'Vehicle Number', 'RFID Tag', 'Company', 'Material Name', 
        'Weighing Process', 'Source', 'Destination',
        'Transporter Name', 'Driver Name', 'Process Type', 'First Weight (kg)', 'Second Weight (kg)', 
        'Net Weight (kg)', 'First Weight Time', 'Second Weight Time', 'Status', 'Operator', 'Remarks'
      ];
      
      const rows = filteredTransactions.map(tx => [
        tx.transactionNo,
        tx.vehicleNumber,
        tx.rfidTag || 'N/A',
        tx.customerName,
        tx.materialName,
        tx.weighingProcess || tx.processType,
        tx.source || '-',
        tx.destination || '-',
        tx.transporterName,
        tx.driverName,
        tx.processType,
        tx.firstWeight,
        tx.secondWeight || '',
        tx.netWeight,
        new Date(tx.firstWeightTime).toLocaleString(),
        tx.secondWeightTime ? new Date(tx.secondWeightTime).toLocaleString() : '',
        tx.status,
        tx.operatorName,
        tx.remarks || ''
      ]);

      const csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Weighbridge_Report_${reportType}_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setSuccessMsg(`Success: Exported Excel/CSV (${filteredTransactions.length} items downloaded to local drive).`);
      setTimeout(() => setSuccessMsg(''), 5000);
    } else {
      const company = systemSettings?.companyName || 'DG Minerals & Cement Corp';
      const weighbridge = systemSettings?.weighbridgeName || 'Main Weighbridge Terminal';
      
      const rowsHtml = filteredTransactions.map((tx) => `
        <tr>
          <td class="font-mono" style="font-weight: 700;">${tx.transactionNo}</td>
          <td class="font-mono" style="font-weight: 700;">${tx.vehicleNumber}</td>
          <td><span style="font-size: 10px; font-weight: 800; text-transform: uppercase;">${tx.weighingProcess || tx.processType}</span></td>
          <td>${tx.customerName}</td>
          <td>${tx.materialName}</td>
          <td style="font-size: 10px; color: #475569;">${tx.source || '-'} &rarr; ${tx.destination || '-'}</td>
          <td class="font-mono text-right" style="font-weight: 700;">${tx.firstWeight.toLocaleString()}</td>
          <td class="font-mono text-right" style="font-weight: 700;">${tx.secondWeight ? tx.secondWeight.toLocaleString() : '-'}</td>
          <td class="font-mono text-right" style="font-weight: 900; color: #ea580c;">${tx.netWeight.toLocaleString()}</td>
          <td style="font-size: 10px; color: #64748b;">${new Date(tx.firstWeightTime).toLocaleDateString()}</td>
          <td>
            <span class="status-badge ${tx.isCancelled ? 'status-voided' : (tx.status === 'Completed' ? 'status-completed' : 'status-in-progress')}">
              ${tx.isCancelled ? 'VOIDED' : tx.status}
            </span>
          </td>
        </tr>
      `).join('');

      const reportContent = `
        <div>
          <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end;">
            <div>
              <h1 style="margin: 0 0 4px 0; font-size: 20px; font-weight: 900; text-transform: uppercase;">${company}</h1>
              <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">${weighbridge} &bull; TRANSACTION LEDGER</p>
              <p style="margin: 0; font-size: 11px; color: #64748b;">
                Report Category: <strong>${reportType.toUpperCase()}</strong> | Date Range: <strong>${startDate || 'All Time'} to ${endDate || 'All Time'}</strong>
                ${weighingProcessQuery && weighingProcessQuery !== 'All' ? ` | Process: <strong>${weighingProcessQuery}</strong>` : ''}
                ${sourceQuery ? ` | Source: <strong>${sourceQuery}</strong>` : ''}
                ${destinationQuery ? ` | Destination: <strong>${destinationQuery}</strong>` : ''}
              </p>
            </div>
            <div style="text-align: right; font-size: 10px; color: #64748b;">
              <p style="margin: 0;">Total Records: <strong style="color: #0f172a; font-size: 13px;">${filteredTransactions.length}</strong> items</p>
              <p style="margin: 2px 0 0 0;">Generated: ${new Date().toLocaleString()}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Docket ID</th>
                <th>Vehicle No</th>
                <th>Process</th>
                <th>Company</th>
                <th>Material Name</th>
                <th>Route (Source &rarr; Dest)</th>
                <th style="text-align: right;">First (kg)</th>
                <th style="text-align: right;">Second (kg)</th>
                <th style="text-align: right;">Net Payload (kg)</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div style="margin-top: 30px; text-align: center; font-size: 9px; color: #94a3b8; border-top: 1px dashed #cbd5e1; padding-top: 8px;">
            Certified Computer-Generated Weighment Audit Ledger &bull; ISO-9001 Compliant Scale Automation System &bull; Page 1 of 1
          </div>
        </div>
      `;

      printReportLedger(reportContent, `${company} - ${reportType.toUpperCase()} Report`, true);
      setSuccessMsg(`Success: Report formatted and print dialog launched for ${filteredTransactions.length} items.`);
      setTimeout(() => setSuccessMsg(''), 5000);
    }
  };

  // Extracted unique routes for datalists
  const sourceOptions = Array.from(new Set(transactions.map(t => t.source).filter(Boolean))) as string[];
  const destinationOptions = Array.from(new Set(transactions.map(t => t.destination).filter(Boolean))) as string[];

  return (
    <div id="reports-view-main" className="space-y-6 font-sans">
      
      {/* HTML5 Datalists for Source and Destination search suggestions */}
      <datalist id="source-filter-options">
        {sourceOptions.map((s, idx) => (
          <option key={idx} value={s} />
        ))}
      </datalist>
      <datalist id="dest-filter-options">
        {destinationOptions.map((d, idx) => (
          <option key={idx} value={d} />
        ))}
      </datalist>

      {/* Title & Report Selector */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b-2 border-slate-950 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight uppercase font-display">Audit & Transaction Reports</h1>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Generate logs, track user activity, check pending vehicles, or void tickets</p>
        </div>

        {/* Report Category Select */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Select Report Ledger:</label>
          <select
            value={reportType}
            onChange={e => {
              setReportType(e.target.value as ReportType);
              // Clear queries on shift
              setVehicleQuery('');
              setCustomerQuery('');
              setMaterialQuery('');
              setTransporterQuery('');
              setDriverQuery('');
              setSourceQuery('');
              setDestinationQuery('');
              setWeighingProcessQuery('');
            }}
            className="p-2.5 bg-white border-2 border-slate-950 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#F97316] outline-none shadow-[2px_2px_0px_#000]"
          >
            <option value="detailed">Detailed Transaction Log</option>
            <option value="daily">Daily Weighment Ledger</option>
            <option value="pending">Pending Vehicle Report</option>
            <option value="completed">Completed Ticket Report</option>
            <option value="single">Single Process Report</option>
            <option value="standard">Standard Process Report</option>
            <option value="cancelled">Voided / Cancelled Tickets</option>
            <option value="audit_logs">System User Activity Audit</option>
          </select>
        </div>
      </div>

      {/* FILTER METRICS BOX (Not shown for basic user activity logs) */}
      {reportType !== 'audit_logs' && (
        <div className="bento-card p-5 bg-white space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <Filter className="w-4 h-4 text-[#F97316]" /> Filter parameters
            </h3>
            <button 
              onClick={() => {
                setTicketQuery('');
                setStartDate('');
                setEndDate('');
                setVehicleQuery('');
                setCustomerQuery('');
                setMaterialQuery('');
                setTransporterQuery('');
                setDriverQuery('');
                setSourceQuery('');
                setDestinationQuery('');
                setWeighingProcessQuery('');
              }}
              className="text-xs text-[#F97316] hover:text-orange-700 font-black uppercase tracking-wider font-mono transition-colors"
            >
              Reset Filters
            </button>
          </div>

          {/* Row 1: Transaction No, Dates, Vehicle, Company */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* Transaction / Ticket No */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Transaction No</label>
              <div className="relative mt-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-3 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="e.g. WB-2026..."
                  value={ticketQuery}
                  onChange={e => setTicketQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold font-mono focus:ring-2 focus:ring-[#F97316] outline-none uppercase"
                />
              </div>
            </div>

            {/* From Date */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">From Date</label>
              <input 
                type="date" 
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">To Date</label>
              <input 
                type="date" 
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Vehicle Search */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Vehicle Number</label>
              <input 
                type="text" 
                placeholder="Search registration..."
                value={vehicleQuery}
                onChange={e => setVehicleQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none uppercase"
              />
            </div>

            {/* Company Search */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Company (Customer / Supplier)</label>
              <input 
                type="text" 
                placeholder="Search company name..."
                value={customerQuery}
                onChange={e => setCustomerQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>
          </div>

          {/* Row 2: Cargo Material, Transporter, Driver, Weighing Process */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-1">
            {/* Cargo Material */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Cargo Material</label>
              <input 
                type="text" 
                placeholder="Search material type..."
                value={materialQuery}
                onChange={e => setMaterialQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Transporter */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Transporter Agency</label>
              <input 
                type="text" 
                placeholder="Search transporter..."
                value={transporterQuery}
                onChange={e => setTransporterQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Driver */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Driver Name</label>
              <input 
                type="text" 
                placeholder="Search driver..."
                value={driverQuery}
                onChange={e => setDriverQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Weighing Process Filter */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Weighing Process</label>
              <select 
                value={weighingProcessQuery}
                onChange={e => setWeighingProcessQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              >
                <option value="">All Processes</option>
                <option value="Inbound">Inbound (Gross & Tare)</option>
                <option value="Outbound">Outbound (Tare & Gross)</option>
                <option value="Single">Single (Direct Tare)</option>
                <option value="Standard">Standard (Two-Pass)</option>
                <option value="Purchase">Purchase Weighment</option>
                <option value="Sale">Sale Weighment</option>
                <option value="Cash">Cash Weighment</option>
                <option value="Credit">Credit Client</option>
                <option value="Public">Public Commercial</option>
                <option value="Tare Update">Tare Calibration Update</option>
              </select>
            </div>
          </div>

          {/* Row 3: Source and Destination Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Source / Origin */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Source / Origin Location</span>
                <span className="text-[9px] text-slate-400 font-normal">Type or pick from list</span>
              </label>
              <input 
                type="text" 
                list="source-filter-options"
                placeholder="Filter by source site or origin..."
                value={sourceQuery}
                onChange={e => setSourceQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>

            {/* Destination / Delivery site */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Destination / Dispatch Target</span>
                <span className="text-[9px] text-slate-400 font-normal">Type or pick from list</span>
              </label>
              <input 
                type="text" 
                list="dest-filter-options"
                placeholder="Filter by destination or delivery point..."
                value={destinationQuery}
                onChange={e => setDestinationQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS / ERROR NOTIFICATIONS */}
      {successMsg && (
        <div className="bg-emerald-50 border-2 border-slate-950 text-emerald-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
          <Check className="w-4.5 h-4.5 shrink-0 text-emerald-600" /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
          <ShieldAlert className="w-4.5 h-4.5 shrink-0 text-rose-600" /> {errorMsg}
        </div>
      )}

      {/* CORE REPORTS TABLE */}
      <div className="bento-card bg-white overflow-hidden">
        
        {/* Table Header Action Bar */}
        <div className="bg-slate-100 px-5 py-3 border-b-2 border-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-slate-900 font-black uppercase font-mono tracking-wider">
            {reportType === 'audit_logs' 
              ? `AUDIT_LOG_RECORDS: ${auditLogs.length} events logged` 
              : `MATCHING_TICKETS_FOUND: ${filteredTransactions.length} records`}
          </p>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <button 
              onClick={fetchLogs}
              className="p-2 border-2 border-slate-950 bg-white rounded-lg text-slate-900 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none hover:bg-slate-50 transition"
              title="Sync list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {reportType !== 'audit_logs' && hasExportPrivilege() && (
              <>
                <button 
                  onClick={() => handleExport('Excel')}
                  className="px-3 py-1.5 bg-white border-2 border-slate-950 text-xs font-black text-slate-900 rounded-lg transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel
                </button>
                <button 
                  onClick={() => handleExport('PDF')}
                  className="px-3 py-1.5 bg-white border-2 border-slate-950 text-xs font-black text-slate-900 rounded-lg transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 hover:bg-slate-50"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600" /> PDF
                </button>
              </>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-16 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2 font-mono font-bold uppercase">
            <RefreshCw className="w-6 h-6 animate-spin text-[#F97316]" />
            Compiling report logs...
          </div>
        ) : (
          <div className="overflow-x-auto">
            {reportType === 'audit_logs' ? (
              /* ====================================================== */
              /* AUDIT LOGS DISPLAY                                     */
              /* ====================================================== */
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Timestamp (UTC)</th>
                    <th className="py-3 px-5">Username</th>
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Action Category</th>
                    <th className="py-3 px-5">Module</th>
                    <th className="py-3 px-5">Activity Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {auditLogs.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400 italic font-bold">No activity logs recorded.</td></tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-3 px-5 font-mono text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                        <td className="py-3 px-5 font-black text-slate-950">{log.username}</td>
                        <td className="py-3 px-5">
                          <span className="bg-slate-100 border border-slate-950 text-slate-900 px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase">{log.role}</span>
                        </td>
                        <td className="py-3 px-5 text-slate-900 font-bold">{log.action}</td>
                        <td className="py-3 px-5 text-slate-500 uppercase text-[10px] font-black tracking-wide font-mono">{log.module}</td>
                        <td className="py-3 px-5 text-slate-600 truncate max-w-[300px]" title={log.details}>{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              /* ====================================================== */
              /* STANDARD TRANSACTION LOGS DISPLAY                      */
              /* ====================================================== */
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-5">Ticket No</th>
                    <th className="py-3 px-5">Date/Time (In)</th>
                    <th className="py-3 px-5">Vehicle</th>
                    <th className="py-3 px-5">Process</th>
                    <th className="py-3 px-5">Company</th>
                    <th className="py-3 px-5">Material Cargo</th>
                    <th className="py-3 px-5">Route (Source &rarr; Dest)</th>
                    <th className="py-3 px-5 text-right">Gross (kg)</th>
                    <th className="py-3 px-5 text-right">Tare/2nd (kg)</th>
                    <th className="py-3 px-5 text-right">Net Load (kg)</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                  {filteredTransactions.length === 0 ? (
                    <tr><td colSpan={12} className="py-8 text-center text-slate-400 italic font-bold">No matching weighment dockets found</td></tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className={`hover:bg-slate-50 ${tx.isCancelled ? 'bg-slate-100/60 opacity-60 line-through text-slate-400' : ''}`}>
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{tx.transactionNo}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-500">
                          {new Date(tx.firstWeightTime).toLocaleDateString()} {new Date(tx.firstWeightTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{tx.vehicleNumber}</td>
                        <td className="py-3.5 px-5">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border-2 border-slate-950 shadow-[1px_1px_0px_#000] ${
                            (tx.weighingProcess === 'Single' || tx.processType === 'Single') ? 'bg-sky-100 text-sky-950' : 'bg-indigo-100 text-indigo-950'
                          }`}>
                            {tx.weighingProcess || tx.processType}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-slate-800 font-bold truncate max-w-[150px]" title={tx.customerName}>{tx.customerName}</td>
                        <td className="py-3.5 px-5 text-slate-600 truncate max-w-[120px]" title={tx.materialName}>{tx.materialName}</td>
                        
                        {/* Route: Source -> Destination */}
                        <td className="py-3.5 px-5 text-[11px]">
                          {tx.source || tx.destination ? (
                            <div className="flex flex-col text-[11px] leading-tight max-w-[160px]">
                              <span className="font-semibold text-slate-800 truncate" title={tx.source}>
                                <span className="text-[9px] font-black text-slate-400 font-mono">FROM:</span> {tx.source || '-'}
                              </span>
                              <span className="text-slate-600 truncate mt-0.5" title={tx.destination}>
                                <span className="text-[9px] font-black text-slate-400 font-mono">TO:</span> {tx.destination || '-'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 italic font-normal">N/A</span>
                          )}
                        </td>

                        {/* Weights columns */}
                        <td className="py-3.5 px-5 font-mono text-right text-slate-950 font-bold">{tx.firstWeight.toLocaleString()}</td>
                        <td className="py-3.5 px-5 font-mono text-right text-slate-500">
                          {tx.processType === 'Standard' ? (tx.secondWeight ? tx.secondWeight.toLocaleString() : <span className="italic text-[10px] font-bold text-orange-600">Awaiting</span>) : <span className="text-slate-300 italic">-</span>}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-right font-black text-slate-950 bg-slate-50 border-x border-slate-200">
                          {tx.netWeight ? `${tx.netWeight.toLocaleString()} kg` : '0 kg'}
                        </td>

                        <td className="py-3.5 px-5">
                          {tx.isCancelled ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-black text-red-950 bg-red-100 border-2 border-slate-950 px-2 py-0.5 rounded-full">
                              VOIDED
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 text-[9px] font-black rounded-full px-2 py-0.5 border-2 border-slate-950 ${
                              tx.status === 'Completed' ? 'bg-emerald-100 text-emerald-950' : 'bg-amber-100 text-amber-950'
                            }`}>
                              {tx.status.toUpperCase()}
                            </span>
                          )}
                        </td>

                        {/* Action buttons */}
                        <td className="py-3.5 px-5 text-center space-x-1.5 whitespace-nowrap">
                          {/* Edit Transaction (Pending or Completed, not cancelled) */}
                          {!tx.isCancelled && hasEditPrivilege() && (
                            <button 
                              onClick={() => triggerEditDialog(tx)}
                              className="p-1.5 text-slate-700 hover:text-amber-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-amber-50 transition-colors inline-flex items-center gap-1 font-bold text-[11px]"
                              title={`Edit Transaction #${tx.transactionNo} (Weights & Timestamps Locked)`}
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-600" />
                              <span className="hidden xl:inline text-[10px]">Edit</span>
                            </button>
                          )}

                          {tx.status === 'Completed' && !tx.isCancelled && (
                            <button 
                              onClick={() => onPrintTicket(tx)}
                              className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors inline-flex items-center gap-1"
                              title="Print Docket"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!tx.isCancelled && hasDeletePrivilege() && (
                            <button 
                              onClick={() => triggerCancelDialog(tx)}
                              className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors inline-flex items-center gap-1"
                              title="Void Docket"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {tx.isCancelled && (
                            <span 
                              className="cursor-help p-1.5 text-slate-600 hover:text-slate-950"
                              title={`Void Reason: "${tx.cancelReason}"`}
                            >
                              <BadgeInfo className="w-4.5 h-4.5 inline text-[#F97316]" />
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

      </div>

      {/* EDIT TRANSACTION MODAL DIALOG (Weights & Timestamps Locked per Legal Metrology) */}
      {editingTx && (
        <div id="edit-transaction-dialog" className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[10px_10px_0px_#0F172A] w-full max-w-4xl overflow-hidden flex flex-col my-auto max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="bg-slate-950 text-white px-6 py-4 border-b-4 border-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-400 text-slate-950 rounded-lg border-2 border-white shadow-[2px_2px_0px_#fff]">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-sm uppercase tracking-wider font-mono">
                      Edit Weighment Docket: {editingTx.transactionNo}
                    </h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                      editingTx.status === 'Completed' 
                        ? 'bg-emerald-400 text-slate-950 border-emerald-500' 
                        : 'bg-amber-400 text-slate-950 border-amber-500'
                    }`}>
                      {editingTx.status === 'Completed' ? 'COMPLETED DOCKET' : 'PENDING / IN-PROGRESS'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Update party, vehicle registration, cargo material, route, and operational metadata.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setEditingTx(null)}
                className="text-slate-400 hover:text-white text-lg font-mono font-bold p-1 transition-colors"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Metrology & Security Lock Compliance Banner */}
            <div className="bg-amber-50 border-b-2 border-amber-200 px-6 py-3 flex items-start gap-3">
              <div className="p-1.5 bg-amber-200/80 border border-amber-400 rounded-md text-amber-900 shrink-0 mt-0.5">
                <Lock className="w-4 h-4 text-amber-900" />
              </div>
              <div className="text-xs text-amber-950 leading-relaxed">
                <p className="font-black font-mono uppercase tracking-wider text-[11px] text-amber-900 flex items-center gap-1.5">
                  Legal Metrology Security Lock Active
                </p>
                <p className="text-slate-700 text-[11px] mt-0.5">
                  In compliance with statutory weights and inspection laws, <strong>Scale Weights (Gross, Tare, Net)</strong> and <strong>Transaction Date & Timestamps</strong> are cryptographically sealed and permanently locked. You are authorized to correct Company/Customer, Cargo Material, Vehicle, Transporter, Driver, Process Type, and Docket Notes.
                </p>
              </div>
            </div>

            {/* Form Content - Scrollable */}
            <form onSubmit={handleSaveEdit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              
              {/* Section 1: Immutable Certified Scale Weights & Timestamps (Read-Only) */}
              <div className="bg-slate-50 border-2 border-slate-300 rounded-xl p-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider font-mono text-slate-600 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-500" /> Immutable Certified Scale Weights & Timestamps (Read-Only)
                  </span>
                  <span className="text-[9px] font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">
                    LOGGED OPERATOR: {editingTx.operatorName}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase font-mono">Docket No</p>
                    <p className="font-mono font-black text-slate-900 truncate mt-0.5">{editingTx.transactionNo}</p>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase font-mono">1st Weight Date/Time</p>
                    <p className="font-mono text-slate-800 text-[11px] mt-0.5">
                      {new Date(editingTx.firstWeightTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({new Date(editingTx.firstWeightTime).toLocaleDateString()})
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase font-mono">2nd Weight Date/Time</p>
                    <p className="font-mono text-slate-800 text-[11px] mt-0.5">
                      {editingTx.secondWeightTime ? `${new Date(editingTx.secondWeightTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : <span className="italic text-amber-600 font-bold">Pending</span>}
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase font-mono">First Weight</p>
                    <p className="font-mono font-black text-slate-950 text-sm mt-0.5">
                      {editingTx.firstWeight.toLocaleString()} <span className="text-[10px] text-slate-400">kg</span>
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase font-mono">Second Weight</p>
                    <p className="font-mono font-black text-slate-950 text-sm mt-0.5">
                      {editingTx.secondWeight ? `${editingTx.secondWeight.toLocaleString()} kg` : <span className="text-slate-400 italic text-xs">-</span>}
                    </p>
                  </div>
                  <div className="bg-emerald-50/80 p-2.5 rounded-lg border-2 border-emerald-300">
                    <p className="text-[9px] font-black text-emerald-800 uppercase font-mono">Net Payload</p>
                    <p className="font-mono font-black text-emerald-950 text-sm mt-0.5">
                      {editingTx.netWeight ? `${editingTx.netWeight.toLocaleString()} kg` : '0 kg'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 2: Editable Operational Metadata */}
              <div className="space-y-4">
                <h4 className="text-[11px] font-black uppercase tracking-wider font-mono text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                  <span>Editable Transaction & Party Information</span>
                  <span className="text-[10px] text-slate-400 font-normal font-sans">* Indicates required field</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  
                  {/* Vehicle Number */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Vehicle Registration *
                    </label>
                    <input
                      type="text"
                      required
                      list="edit-vehicles-list"
                      value={editForm.vehicleNumber}
                      onChange={e => setEditForm(prev => ({ ...prev, vehicleNumber: e.target.value.toUpperCase() }))}
                      placeholder="e.g. MH-12-PQ-9876"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-black font-mono focus:ring-2 focus:ring-[#F97316] outline-none uppercase"
                    />
                    <datalist id="edit-vehicles-list">
                      {vehiclesList.map(v => (
                        <option key={v.id} value={v.vehicleNumber}>{v.vehicleType} | Tare: {v.tareWeight} kg</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Company (Customer / Supplier) */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Company (Customer / Supplier) *
                    </label>
                    <input
                      type="text"
                      required
                      list="edit-customers-list"
                      value={editForm.customerName}
                      onChange={e => setEditForm(prev => ({ ...prev, customerName: e.target.value }))}
                      placeholder="e.g. UltraTech Cement Ltd"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-customers-list">
                      {customersList.map(c => (
                        <option key={c.id} value={c.customerName}>{c.companyType || 'Company'} ({c.customerCode})</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Cargo Material */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Cargo Material *
                    </label>
                    <input
                      type="text"
                      required
                      list="edit-materials-list"
                      value={editForm.materialName}
                      onChange={e => setEditForm(prev => ({ ...prev, materialName: e.target.value }))}
                      placeholder="e.g. Coking Coal"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-materials-list">
                      {materialsList.map(m => (
                        <option key={m.id} value={m.materialName}>{m.materialCode} ({m.unit})</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Weighing Process */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Weighing Process
                    </label>
                    <select
                      value={editForm.weighingProcess}
                      onChange={e => setEditForm(prev => ({ ...prev, weighingProcess: e.target.value }))}
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    >
                      <option value="Inbound">Inbound (Gross & Tare)</option>
                      <option value="Outbound">Outbound (Tare & Gross)</option>
                      <option value="Single">Single (Direct Tare)</option>
                      <option value="Standard">Standard (Two-Pass)</option>
                      <option value="Purchase">Purchase Weighment</option>
                      <option value="Sale">Sale Weighment</option>
                      <option value="Cash">Cash Weighment</option>
                      <option value="Credit">Credit Client</option>
                      <option value="Public">Public Commercial</option>
                      <option value="Tare Update">Tare Update</option>
                    </select>
                  </div>

                  {/* Transporter Agency */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Transporter Agency
                    </label>
                    <input
                      type="text"
                      list="edit-transporters-list"
                      value={editForm.transporterName}
                      onChange={e => setEditForm(prev => ({ ...prev, transporterName: e.target.value }))}
                      placeholder="e.g. LogiExpress Carriers"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-transporters-list">
                      {transportersList.map(t => (
                        <option key={t.id} value={t.transporterName}>{t.transporterCode}</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Driver Name */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Driver Name
                    </label>
                    <input
                      type="text"
                      list="edit-drivers-list"
                      value={editForm.driverName}
                      onChange={e => setEditForm(prev => ({ ...prev, driverName: e.target.value }))}
                      placeholder="e.g. Harpreet Singh"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-drivers-list">
                      {driversList.map(d => (
                        <option key={d.id} value={d.driverName}>{d.mobileNumber ? `Ph: ${d.mobileNumber}` : ''}</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Source / Origin */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Source / Origin Site
                    </label>
                    <input
                      type="text"
                      list="edit-sources-list"
                      value={editForm.source}
                      onChange={e => setEditForm(prev => ({ ...prev, source: e.target.value }))}
                      placeholder="e.g. Plant Yard 1"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-sources-list">
                      {sourcesList.map(s => (
                        <option key={s.id} value={s.sourceName}>{s.location}</option>
                      ))}
                    </datalist>
                  </div>

                  {/* Destination */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      Destination / Target Site
                    </label>
                    <input
                      type="text"
                      list="edit-destinations-list"
                      value={editForm.destination}
                      onChange={e => setEditForm(prev => ({ ...prev, destination: e.target.value }))}
                      placeholder="e.g. Jamshedpur Works"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                    />
                    <datalist id="edit-destinations-list">
                      {destinationsList.map(d => (
                        <option key={d.id} value={d.destinationName}>{d.location}</option>
                      ))}
                    </datalist>
                  </div>

                  {/* RFID Tag */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                      RFID Tag (Optional)
                    </label>
                    <input
                      type="text"
                      value={editForm.rfidTag}
                      onChange={e => setEditForm(prev => ({ ...prev, rfidTag: e.target.value }))}
                      placeholder="e.g. RFID001"
                      className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-bold focus:ring-2 focus:ring-[#F97316] outline-none uppercase"
                    />
                  </div>

                </div>

                {/* Remarks / Docket Notes */}
                <div>
                  <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                    Remarks / Dispatch Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editForm.remarks}
                    onChange={e => setEditForm(prev => ({ ...prev, remarks: e.target.value }))}
                    placeholder="e.g. Verified by gate supervisor, container seal intact..."
                    className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                  />
                </div>

                {/* Enabled UDFs if any */}
                {systemSettings?.udfConfigs?.some(u => u.enabled) && (
                  <div className="border-t border-slate-200 pt-3">
                    <p className="text-[10px] font-black uppercase tracking-wider font-mono text-slate-700 mb-2">
                      Custom User-Defined Fields
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {systemSettings.udfConfigs.filter(u => u.enabled).map(udf => {
                        const key = udf.id as keyof typeof editForm;
                        return (
                          <div key={udf.id}>
                            <label className="block text-[10px] font-black text-slate-600 uppercase font-mono mb-1">
                              {udf.label} {udf.mandatory ? '*' : ''}
                            </label>
                            {udf.type === 'dropdown' ? (
                              <select
                                value={editForm[key] || ''}
                                onChange={e => setEditForm(prev => ({ ...prev, [key]: e.target.value }))}
                                className="w-full p-2 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                              >
                                <option value="">Select {udf.label}</option>
                                {udf.options.map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={udf.dataType === 'number' ? 'number' : 'text'}
                                value={editForm[key] || ''}
                                onChange={e => setEditForm(prev => ({ ...prev, [key]: e.target.value }))}
                                placeholder={`Enter ${udf.label}...`}
                                className="w-full p-2 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>

              {/* Modal Actions Footer */}
              <div className="flex items-center justify-between border-t-2 border-slate-200 pt-4">
                <div className="text-[11px] text-slate-500 font-mono">
                  Audit action will be logged under <span className="font-bold text-slate-900">Security Audit Trail</span>.
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="px-4 py-2 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-100 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-6 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[3px_3px_0px_#0F172A] active:translate-y-[1px] active:shadow-none text-xs font-black uppercase tracking-wider font-mono flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-4 h-4" />}
                    Save Changes
                  </button>
                </div>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* TICKET VOID / CANCELLATION MODAL DIALOG */}
      {cancellingTx && (
        <div id="cancellation-dialog" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-slate-950 text-white px-5 py-4 border-b-4 border-slate-950">
              <h3 className="font-black text-xs tracking-wider uppercase font-mono">Void Weighment Docket</h3>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 font-bold leading-relaxed">
                You are about to void docket <span className="font-black font-mono text-slate-950 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-950">{cancellingTx.transactionNo}</span> for vehicle <span className="font-black text-slate-950">{cancellingTx.vehicleNumber}</span>. This is an audited event and requires a cancellation reason.
              </p>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Reason for Cancellation *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Wrong vehicle number entered, driver scale deviation..."
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  className="mt-1 w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t-2 border-slate-100 pt-4">
                <button 
                  onClick={() => setCancellingTx(null)}
                  className="px-4 py-2 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-100 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
                >
                  Keep Active
                </button>
                <button 
                  onClick={submitCancellation}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white border-2 border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none text-xs font-black uppercase tracking-wider font-mono"
                >
                  Confirm Void
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
