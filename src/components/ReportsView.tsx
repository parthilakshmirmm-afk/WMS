import React, { useState, useEffect } from 'react';
import { 
  Compass, Search, Filter, Printer, Download, RefreshCw, FileText, 
  Trash2, ShieldAlert, ArrowRightLeft, User, Check, ShieldCheck, BadgeInfo, Eye, Tag,
  Pencil, Lock, Scale, AlertTriangle, GitBranch, Zap, Mail, MessageSquare,
  Briefcase, Layers, BarChart3, TrendingUp, CheckCircle, Percent, ChevronRight, Globe
} from 'lucide-react';
import { api } from '../utils/api';
import { 
  WeighmentTransaction, AuditLog, SystemSettings,
  Vehicle, Customer, Material, Transporter, Driver, Source, Destination, Contract,
  DEFAULT_WEIGHING_PROCESSES, WeighingProcessConfig
} from '../types';
import { printReportLedger } from '../utils/printHelper';
import SearchableSelect from './SearchableSelect';
import EmailDocketModal from './EmailDocketModal';
import EmailReportModal from './EmailReportModal';
import WhatsAppDocketModal from './WhatsAppDocketModal';
import TransactionGraphReport from './TransactionGraphReport';

interface ReportsViewProps {
  onPrintTicket: (tx: WeighmentTransaction) => void;
  userPrivileges: string[];
}

type ReportType = 
  | 'detailed' | 'daily' | 'contract' | 'vehicle' | 'customer' | 'material' | 'transporter' 
  | 'driver' | 'pending' | 'completed' | 'single' | 'standard' | 'audit_logs' | 'cancelled' | 'graph';

export default function ReportsView({ onPrintTicket, userPrivileges }: ReportsViewProps) {
  const [reportType, setReportType] = useState<ReportType>('detailed');
  const [viewMode, setViewMode] = useState<'table' | 'graph'>('table');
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
  const [contractQuery, setContractQuery] = useState('');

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
    contractId: string;
    contractCode: string;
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
    contractId: '',
    contractCode: '',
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
  const [contractsList, setContractsList] = useState<Contract[]>([]);

  // Status/Audit message
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);

  // Email & WhatsApp modal states
  const [emailDocketTx, setEmailDocketTx] = useState<WeighmentTransaction | null>(null);
  const [whatsappDocketTx, setWhatsappDocketTx] = useState<WeighmentTransaction | null>(null);
  const [showEmailReportModal, setShowEmailReportModal] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [txs, logs, settings, vList, cList, mList, tList, dList, sList, dstList, cntList] = await Promise.all([
        api.getTransactions(),
        api.getAuditLogs(),
        api.getSystemSettings().catch(() => null),
        api.getVehicles().catch(() => []),
        api.getCustomers().catch(() => []),
        api.getMaterials().catch(() => []),
        api.getTransporters().catch(() => []),
        api.getDrivers().catch(() => []),
        api.getSources().catch(() => []),
        api.getDestinations().catch(() => []),
        api.getContracts().catch(() => [])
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
      if (cntList) setContractsList(cntList);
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

    // 4B. Contract Master filter
    if (contractQuery && contractQuery !== 'All') {
      const match = (tx.contractId === contractQuery) || 
        ((tx.contractCode || '').toLowerCase() === contractQuery.toLowerCase());
      if (!match) return false;
    }

    // 5. Report specific type logic
    switch (reportType) {
      case 'graph':
        return true;
      case 'contract':
        return Boolean(tx.contractCode || tx.contractId);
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

  // RFID lookup feedback inside Edit Modal
  const [editLookupError, setEditLookupError] = useState('');
  const [editLookupMsg, setEditLookupMsg] = useState('');

  // Extract unique previous entries combining Master Data and historical logs (matching Weighing Terminal)
  const historicalSources = Array.from(new Set([
    ...sourcesList.map(s => s.sourceName),
    'Quarry Pit #4', 'Mine Shaft North', 'Silo Yard A', 'Central Depot', 'Dock Berth 2',
    ...transactions.map(tx => tx.source).filter(Boolean)
  ])) as string[];

  const historicalDestinations = Array.from(new Set([
    ...destinationsList.map(d => d.destinationName),
    'Pune Plant Bay 2', 'Blast Furnace #1', 'Harbor Terminal 3', 'Warehouse East', 'Export Railhead',
    ...transactions.map(tx => tx.destination).filter(Boolean)
  ])) as string[];

  const historicalUdfs: Record<string, string[]> = {};
  for (let i = 1; i <= 7; i++) {
    const key = `udf${i}`;
    historicalUdfs[key] = Array.from(new Set(transactions.map(tx => (tx as any)[key]).filter(Boolean))) as string[];
  }

  // Weighing processes configured or defaults
  const availableProcesses: WeighingProcessConfig[] = (systemSettings?.weighingProcesses && systemSettings.weighingProcesses.length > 0)
    ? systemSettings.weighingProcesses.filter(p => p.enabled)
    : DEFAULT_WEIGHING_PROCESSES;

  const activeProcessConfig = availableProcesses.find(p => p.name === editForm.weighingProcess) 
    || DEFAULT_WEIGHING_PROCESSES.find(p => p.name === editForm.weighingProcess);

  // Instant RFID Lookup inside Edit Docket
  const handleEditRFIDLookup = async (tag: string) => {
    if (!tag.trim()) return;
    setEditLookupError('');
    setEditLookupMsg('');
    try {
      const details = await api.lookupRFID(tag.trim());
      setEditForm(prev => ({
        ...prev,
        vehicleNumber: details.vehicleNumber ? details.vehicleNumber.toUpperCase() : prev.vehicleNumber,
        rfidTag: details.rfidTag || tag.trim().toUpperCase(),
        customerName: details.customerName || prev.customerName,
        materialName: details.materialName || prev.materialName,
        transporterName: details.transporterName || prev.transporterName,
        driverName: details.driverName || prev.driverName,
        source: details.defaultSource || prev.source,
        destination: details.defaultDestination || prev.destination
      }));
      setEditLookupMsg(`RFID Scanned: Loaded vehicle ${details.vehicleNumber}`);
      setTimeout(() => setEditLookupMsg(''), 4000);
    } catch (err: any) {
      setEditLookupError(err.message || 'RFID tag not registered in Master database');
      setTimeout(() => setEditLookupError(''), 4000);
    }
  };

  // Vehicle change handler inside Edit Docket (auto-fills master defaults if registered)
  const handleEditVehicleChange = (num: string) => {
    const vehUpper = num.toUpperCase();
    setEditLookupError('');
    setEditLookupMsg('');
    setEditForm(prev => {
      const updated = { ...prev, vehicleNumber: vehUpper };
      const vehicle = vehiclesList.find(v => v.vehicleNumber.toUpperCase() === vehUpper);
      if (vehicle) {
        if (vehicle.rfidTag) updated.rfidTag = vehicle.rfidTag;
        if (vehicle.defaultCustomerId) {
          const c = customersList.find(cust => cust.id === vehicle.defaultCustomerId || cust.customerName === vehicle.defaultCustomerId);
          if (c) updated.customerName = c.customerName;
        }
        if (vehicle.defaultMaterialId) {
          const m = materialsList.find(mat => mat.id === vehicle.defaultMaterialId || mat.materialName === vehicle.defaultMaterialId);
          if (m) updated.materialName = m.materialName;
        }
        if (vehicle.defaultTransporterId) {
          const t = transportersList.find(trans => trans.id === vehicle.defaultTransporterId || trans.transporterName === vehicle.defaultTransporterId);
          if (t) updated.transporterName = t.transporterName;
        }
        if (vehicle.defaultDriverId) {
          const d = driversList.find(drv => drv.id === vehicle.defaultDriverId || drv.driverName === vehicle.defaultDriverId);
          if (d) updated.driverName = d.driverName;
        }
        if (vehicle.defaultSource) updated.source = vehicle.defaultSource;
        if (vehicle.defaultDestination) updated.destination = vehicle.defaultDestination;
      }
      return updated;
    });
  };

  // Edit Transaction Action Trigger
  const triggerEditDialog = (tx: WeighmentTransaction) => {
    if (!hasEditPrivilege()) {
      alert('Access Denied: Your account role does not have permission to edit transaction details.');
      return;
    }
    setEditLookupError('');
    setEditLookupMsg('');
    setEditingTx(tx);
    setEditForm({
      vehicleNumber: tx.vehicleNumber || '',
      rfidTag: tx.rfidTag || '',
      customerName: tx.customerName || '',
      materialName: tx.materialName || '',
      transporterName: tx.transporterName || '',
      driverName: tx.driverName || '',
      contractId: tx.contractId || '',
      contractCode: tx.contractCode || '',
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

    // Validate mandatory UDF fields
    if (systemSettings?.udfConfigs) {
      for (const config of systemSettings.udfConfigs) {
        if (config.enabled && config.mandatory) {
          const val = editForm[config.id as keyof typeof editForm];
          if (!val || !val.trim()) {
            alert(`Mandatory custom field "${config.label}" is required.`);
            return;
          }
        }
      }
    }

    setSavingEdit(true);
    try {
      const targetId = editingTx.id || editingTx.transactionNo;
      const matchedContract = contractsList.find(c => c.id === editForm.contractId || c.contractCode === editForm.contractId);
      const updated = await api.updateTransaction(targetId, {
        ...editForm,
        id: editingTx.id,
        transactionNo: editingTx.transactionNo,
        vehicleNumber: editForm.vehicleNumber.toUpperCase().trim(),
        contractId: matchedContract ? matchedContract.id : (editForm.contractId || undefined),
        contractCode: matchedContract ? matchedContract.contractCode : (editForm.contractCode || undefined)
      });

      setTransactions(prev => prev.map(t => (t.id === updated.id || t.transactionNo === updated.transactionNo) ? updated : t));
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

  const handleManualApiPush = async (tx: WeighmentTransaction) => {
    try {
      const res = await api.pushTransactionToApi(tx.id);
      if (res.success) {
        setSuccessMsg(`Docket #${tx.transactionNo} pushed to external API successfully! (HTTP ${res.log.statusCode})`);
        setTransactions(prev => prev.map(t => t.id === tx.id ? { ...t, apiPushStatus: 'pushed', apiPushTime: new Date().toISOString() } : t));
      } else {
        alert(`Failed to push Docket #${tx.transactionNo} to API: ${res.message || res.log?.errorMessage}`);
        setTransactions(prev => prev.map(t => t.id === tx.id ? { ...t, apiPushStatus: 'failed', apiPushError: res.log?.errorMessage } : t));
      }
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      alert(`API Push error: ${err.message || err}`);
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
        'Transaction No', 'Vehicle Number', 'Contract Code', 'RFID Tag', 'Company', 'Material Name', 
        'Weighing Process', 'Source', 'Destination',
        'Transporter Name', 'Driver Name', 'Process Type', 'First Weight (kg)', 'Second Weight (kg)', 
        'Net Weight (kg)', 'First Weight Time', 'Second Weight Time', 'Status', 'Operator', 'Remarks'
      ];
      
      const rows = filteredTransactions.map(tx => [
        tx.transactionNo,
        tx.vehicleNumber,
        tx.contractCode || '-',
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
          <td><span style="font-family: monospace; font-size: 10px; font-weight: 800; color: #1e3a8a;">${tx.contractCode || '-'}</span></td>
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

      const activeContractObj = contractQuery ? contractsList.find(c => c.id === contractQuery || c.contractCode === contractQuery) : null;
      const contractBannerHtml = activeContractObj ? `
        <div style="background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; margin-bottom: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <div>
              <span style="font-weight: 800; font-size: 12px; color: #0f172a;">CONTRACT: ${activeContractObj.contractCode} &bull; ${activeContractObj.contractTitle}</span>
              <span style="font-size: 11px; color: #475569; margin-left: 8px;">(${activeContractObj.companyName} - ${activeContractObj.contractType})</span>
            </div>
            <span style="font-size: 10px; font-weight: 700; color: #0f172a;">Valid: ${activeContractObj.startDate} to ${activeContractObj.endDate}</span>
          </div>
          <div style="font-size: 10px; color: #334155;">
            <strong>Order Qty:</strong> ${activeContractObj.totalOrderQty} MT &bull; 
            <strong>Weighed Consumed:</strong> ${activeContractObj.totalConsumedQty} MT &bull; 
            <strong>Balance Remaining:</strong> ${activeContractObj.totalRemainQty} MT
          </div>
        </div>
      ` : '';

      const reportContent = `
        <div>
          <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end;">
            <div>
              <h1 style="margin: 0 0 4px 0; font-size: 20px; font-weight: 900; text-transform: uppercase;">${company}</h1>
              <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">${weighbridge} &bull; TRANSACTION LEDGER</p>
              <p style="margin: 0; font-size: 11px; color: #64748b;">
                Report Category: <strong>${reportType.toUpperCase()}</strong> | Date Range: <strong>${startDate || 'All Time'} to ${endDate || 'All Time'}</strong>
                ${contractQuery ? ` | Contract: <strong>${activeContractObj?.contractCode || contractQuery}</strong>` : ''}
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

          ${contractBannerHtml}

          <table>
            <thead>
              <tr>
                <th>Docket ID</th>
                <th>Vehicle No</th>
                <th>Contract</th>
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
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Generate logs, visual graph analytics, track user activity, check pending vehicles, or void tickets</p>
        </div>

        {/* View Mode Toggle & Report Category Select */}
        <div className="flex flex-wrap items-center gap-3">
          {reportType !== 'audit_logs' && (
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000]">
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  if (reportType === 'graph') setReportType('detailed');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase font-mono flex items-center gap-1.5 transition ${
                  viewMode === 'table' && reportType !== 'graph'
                    ? 'bg-white text-slate-900 border-2 border-slate-950 shadow-[1px_1px_0px_#000]'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Table View
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('graph');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase font-mono flex items-center gap-1.5 transition ${
                  viewMode === 'graph' || reportType === 'graph'
                    ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[1px_1px_0px_#000]'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" /> Graph Report
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono">Report Ledger:</label>
            <select
              value={reportType}
              onChange={e => {
                const val = e.target.value as ReportType;
                setReportType(val);
                if (val === 'graph') {
                  setViewMode('graph');
                }
                // Clear queries on shift
                setVehicleQuery('');
                setCustomerQuery('');
                setMaterialQuery('');
                setTransporterQuery('');
                setDriverQuery('');
                setSourceQuery('');
                setDestinationQuery('');
                setWeighingProcessQuery('');
                setContractQuery('');
              }}
              className="p-2.5 bg-white border-2 border-slate-950 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#F97316] outline-none shadow-[2px_2px_0px_#000]"
            >
              <option value="detailed">Detailed Transaction Log</option>
              <option value="graph">📊 Visual Graph & Analytics Report</option>
              <option value="contract">📜 Contract Ledger & Quota Fulfillment Report</option>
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
                setContractQuery('');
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

          {/* Row 3: Source, Destination, and Contract Master Filter */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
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

            {/* Contract Master Filter */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-blue-900 font-black">
                  <Briefcase className="w-3.5 h-3.5 text-blue-600" /> Contract Master
                </span>
                <span className="text-[9px] text-blue-600 font-bold">Filter by order quota</span>
              </label>
              <select
                value={contractQuery}
                onChange={e => setContractQuery(e.target.value)}
                className="mt-1 w-full p-2.5 bg-white border-2 border-blue-900/40 focus:border-blue-900 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none text-slate-900"
              >
                <option value="">All Contracts / Non-Contract Dockets</option>
                {contractsList.map(c => (
                  <option key={c.id} value={c.id}>
                    [{c.contractCode}] {c.contractTitle} ({c.companyName}) — {c.status}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CONTRACT QUOTA LEDGER & FULFILLMENT HUD                                   */}
      {/* Displayed when Contract report is selected OR a specific contract query is picked */}
      {/* ========================================================================= */}
      {(reportType === 'contract' || Boolean(contractQuery)) && (
        <div className="space-y-4">
          {(() => {
            // Selected contract or all contracts
            const activeContract = contractQuery 
              ? contractsList.find(c => c.id === contractQuery || c.contractCode.toLowerCase() === contractQuery.toLowerCase())
              : null;

            if (activeContract) {
              const pctFulfilled = activeContract.totalOrderQty > 0 
                ? Math.min(100, Math.round((activeContract.totalConsumedQty / activeContract.totalOrderQty) * 100))
                : 0;

              return (
                <div className="bento-card p-5 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white border-2 border-slate-950 shadow-[4px_4px_0px_#000] space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded text-[11px] font-black uppercase font-mono bg-blue-600 text-white shadow-sm flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5" />
                          {activeContract.contractCode}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                          activeContract.contractType === 'Purchase' 
                            ? 'bg-purple-900/60 text-purple-200 border-purple-500' 
                            : 'bg-emerald-900/60 text-emerald-200 border-emerald-500'
                        }`}>
                          {activeContract.contractType} Contract
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                          activeContract.status === 'Active'
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50'
                            : activeContract.status === 'Completed'
                            ? 'bg-blue-500/20 text-blue-400 border-blue-500/50'
                            : 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                        }`}>
                          Status: {activeContract.status}
                        </span>
                      </div>
                      <h2 className="text-xl font-black uppercase tracking-tight text-white font-display">
                        {activeContract.contractTitle}
                      </h2>
                      <p className="text-xs text-slate-300 font-medium">
                        Partner Organization: <strong className="text-white">{activeContract.companyName}</strong> [{activeContract.companyType || 'Partner'}] &bull; Validity: <span className="font-mono text-amber-300">{activeContract.startDate}</span> to <span className="font-mono text-amber-300">{activeContract.endDate}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setContractQuery('')}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider font-mono rounded-lg border border-slate-700 text-slate-200 transition"
                      >
                        View All Contracts
                      </button>
                    </div>
                  </div>

                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-1">
                      <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider">Total Contract Order</span>
                      <p className="text-2xl font-black font-mono text-white">
                        {activeContract.totalOrderQty.toLocaleString()} <span className="text-xs text-slate-400 font-sans font-bold">MT</span>
                      </p>
                      <span className="text-[10px] text-slate-400 font-sans block">{activeContract.materials.length} material lines</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-1">
                      <span className="text-[10px] font-black uppercase text-emerald-400 font-mono tracking-wider flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-emerald-400" /> Weighed Consumed
                      </span>
                      <p className="text-2xl font-black font-mono text-emerald-400">
                        {activeContract.totalConsumedQty.toLocaleString()} <span className="text-xs text-slate-400 font-sans font-bold">MT</span>
                      </p>
                      <span className="text-[10px] text-emerald-300/80 font-mono block">{pctFulfilled}% quota filled</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-1">
                      <span className="text-[10px] font-black uppercase text-amber-400 font-mono tracking-wider">Remaining Balance</span>
                      <p className="text-2xl font-black font-mono text-amber-300">
                        {activeContract.totalRemainQty.toLocaleString()} <span className="text-xs text-slate-400 font-sans font-bold">MT</span>
                      </p>
                      <span className="text-[10px] text-slate-400 font-sans block">Pending dispatch</span>
                    </div>

                    <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-1">
                      <span className="text-[10px] font-black uppercase text-blue-400 font-mono tracking-wider">Executed Weighments</span>
                      <p className="text-2xl font-black font-mono text-blue-400">
                        {filteredTransactions.length} <span className="text-xs text-slate-400 font-sans font-bold">Dockets</span>
                      </p>
                      <span className="text-[10px] text-slate-400 font-sans block">Non-cancelled tickets</span>
                    </div>
                  </div>

                  {/* Overall Contract Progress Bar */}
                  <div className="space-y-1.5 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-between text-xs font-mono font-black">
                      <span className="text-slate-300 flex items-center gap-2">
                        <Percent className="w-3.5 h-3.5 text-blue-400" />
                        Contract Fulfillment Progress: <strong className="text-white">{pctFulfilled}% Complete</strong>
                      </span>
                      <span className="text-slate-400 font-sans text-[11px]">
                        {activeContract.totalConsumedQty.toLocaleString()} / {activeContract.totalOrderQty.toLocaleString()} MT
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden p-0.5">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          pctFulfilled >= 100 
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400' 
                            : pctFulfilled > 75 
                            ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                            : 'bg-gradient-to-r from-blue-600 to-indigo-500'
                        }`}
                        style={{ width: `${pctFulfilled}%` }}
                      />
                    </div>
                  </div>

                  {/* Material-by-Material Quota Breakdown Ledger */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-wider font-mono text-slate-300 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                        Material Quotas & Execution Breakdown
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Live dynamic aggregation against weighbridge ledger
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900 border-b border-slate-800 font-mono text-[10px] text-slate-400 uppercase font-black">
                          <tr>
                            <th className="py-2.5 px-4">Material Cargo</th>
                            <th className="py-2.5 px-4 text-right">Order Quota</th>
                            <th className="py-2.5 px-4 text-right">Weighed Consumed</th>
                            <th className="py-2.5 px-4 text-right">Remaining Balance</th>
                            <th className="py-2.5 px-4">Quota Utilization</th>
                            <th className="py-2.5 px-4 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 font-mono">
                          {activeContract.materials.map((mat, idx) => {
                            const mOrder = Number(mat.orderQty) || 0;
                            const mConsumed = Number(mat.consumedQty) || 0;
                            const mRemain = Number(mat.remainQty) || Math.max(0, mOrder - mConsumed);
                            const mPct = mOrder > 0 ? Math.min(100, Math.round((mConsumed / mOrder) * 100)) : 0;
                            const isExhausted = mRemain <= 0;

                            return (
                              <tr key={idx} className="hover:bg-slate-900/60 transition-colors">
                                <td className="py-2.5 px-4">
                                  <div className="font-sans font-bold text-white text-xs">{mat.materialName}</div>
                                  <span className="text-[10px] text-slate-400 font-mono">{mat.materialCode} &bull; Unit: {mat.unit || 'MT'}</span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-bold text-white">
                                  {mOrder.toLocaleString()} <span className="text-[10px] text-slate-400">{mat.unit || 'MT'}</span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-black text-emerald-400">
                                  {mConsumed.toLocaleString()} <span className="text-[10px] text-slate-400">{mat.unit || 'MT'}</span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-black text-amber-300">
                                  {mRemain.toLocaleString()} <span className="text-[10px] text-slate-400">{mat.unit || 'MT'}</span>
                                </td>
                                <td className="py-2.5 px-4 w-44">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] text-slate-400">
                                      <span>{mPct}%</span>
                                      <span>{mConsumed} / {mOrder}</span>
                                    </div>
                                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                      <div 
                                        className={`h-full rounded-full ${isExhausted ? 'bg-emerald-400' : 'bg-blue-500'}`}
                                        style={{ width: `${mPct}%` }}
                                      />
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2.5 px-4 text-center">
                                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase border ${
                                    isExhausted 
                                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500' 
                                      : 'bg-blue-950 text-blue-300 border-blue-500'
                                  }`}>
                                    {isExhausted ? 'Fulfilled' : 'In Progress'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {activeContract.remarks && (
                    <div className="text-xs bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80 text-slate-300">
                      <strong className="text-slate-200 uppercase font-mono text-[10px]">Contract Terms / Notes:</strong> {activeContract.remarks}
                    </div>
                  )}
                </div>
              );
            }

            // If no specific contract query is chosen, show the Executive Contract Registry Overview Cards
            return (
              <div className="bento-card p-5 bg-white border-2 border-slate-950 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 font-display flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[#F97316]" />
                      Contract Registry Quota Dashboard ({contractsList.length} Active Agreements)
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Select a contract to filter weighment dockets and inspect quota progress
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-black uppercase text-blue-900 bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-300">
                    Live Quota Tracking Active
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {contractsList.map(contract => {
                    const pct = contract.totalOrderQty > 0
                      ? Math.min(100, Math.round((contract.totalConsumedQty / contract.totalOrderQty) * 100))
                      : 0;
                    
                    const isSelected = contractQuery === contract.id;

                    return (
                      <div 
                        key={contract.id}
                        onClick={() => setContractQuery(contract.id)}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-150 space-y-3 ${
                          isSelected 
                            ? 'bg-blue-50 border-blue-600 shadow-[3px_3px_0px_#2563eb]' 
                            : 'bg-slate-50 hover:bg-white border-slate-950 shadow-[2px_2px_0px_#000] hover:shadow-[3px_3px_0px_#000]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-black text-blue-900 bg-blue-100 px-1.5 py-0.5 rounded border border-blue-300">
                                {contract.contractCode}
                              </span>
                              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                                {contract.contractType}
                              </span>
                            </div>
                            <h4 className="font-black text-xs text-slate-900 mt-1 uppercase line-clamp-1">
                              {contract.contractTitle}
                            </h4>
                            <p className="text-[11px] font-bold text-slate-600 line-clamp-1">
                              {contract.companyName}
                            </p>
                          </div>

                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            contract.status === 'Active' ? 'bg-emerald-100 text-emerald-900 border border-emerald-400' : 'bg-slate-200 text-slate-700'
                          }`}>
                            {contract.status}
                          </span>
                        </div>

                        {/* Quota Progress */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                            <span className="text-slate-600">Consumed: {contract.totalConsumedQty} / {contract.totalOrderQty} MT</span>
                            <span className="text-blue-900 font-black">{pct}%</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-600' : 'bg-blue-600'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-200 text-[10px] font-mono">
                          <span className="text-slate-500">
                            Balance: <strong className="text-amber-800">{contract.totalRemainQty} MT</strong>
                          </span>
                          <span className="text-blue-600 font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                            Filter Dockets <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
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

      {/* CORE REPORTS TABLE OR GRAPH REPORT */}
      {reportType !== 'audit_logs' && (viewMode === 'graph' || reportType === 'graph') ? (
        <TransactionGraphReport
          transactions={filteredTransactions}
          allTransactionsCount={transactions.length}
          reportType={reportType}
          startDate={startDate}
          endDate={endDate}
          systemSettings={systemSettings}
          onSwitchToTable={() => {
            setViewMode('table');
            if (reportType === 'graph') setReportType('detailed');
          }}
          onFilterByItem={(dim, val) => {
            if (dim === 'material') setMaterialQuery(val);
            else if (dim === 'customer') setCustomerQuery(val);
            else if (dim === 'vehicle') setVehicleQuery(val);
            else if (dim === 'transporter') setTransporterQuery(val);
            else if (dim === 'process') setWeighingProcessQuery(val);
            else if (dim === 'timeline') {
              try {
                const d = new Date(val);
                if (!isNaN(d.getTime())) {
                  const iso = d.toISOString().slice(0, 10);
                  setStartDate(iso);
                  setEndDate(iso);
                }
              } catch {}
            }
          }}
        />
      ) : (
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
                  onClick={() => setViewMode('graph')}
                  className="px-3 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white border-2 border-slate-950 text-xs font-black rounded-lg transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 hover:from-orange-600 hover:to-amber-600 cursor-pointer"
                  title="View this report in interactive graphs"
                >
                  <BarChart3 className="w-3.5 h-3.5" /> Graph Report
                </button>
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
                <button 
                  onClick={() => setShowEmailReportModal(true)}
                  className="px-3 py-1.5 bg-white border-2 border-slate-950 text-xs font-black text-slate-900 rounded-lg transition shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                  title="Email this report summary"
                >
                  <Mail className="w-3.5 h-3.5 text-orange-600" /> Email Report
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
                    auditLogs.map((log) => {
                      const isErr = log.level === 'error' || log.level === 'critical' || !!log.errorCode || !!log.errorReason || log.status === 'failed';
                      return (
                        <tr key={log.id} className={`hover:bg-slate-50 ${isErr ? 'bg-rose-50/60 border-l-4 border-l-rose-600' : ''}`}>
                          <td className="py-3 px-5 font-mono text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                          <td className="py-3 px-5 font-black text-slate-950">{log.username}</td>
                          <td className="py-3 px-5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase border ${
                              isErr 
                                ? 'bg-rose-600 text-white border-rose-700' 
                                : 'bg-slate-100 border-slate-950 text-slate-900'
                            }`}>
                              {log.role}
                            </span>
                          </td>
                          <td className="py-3 px-5 font-bold">
                            <div className="flex items-center gap-1.5">
                              {isErr && <span className="text-[9px] bg-rose-600 text-white font-mono px-1.5 py-0.2 rounded font-black">ERROR</span>}
                              <span className={isErr ? 'text-rose-950 font-black' : 'text-slate-900'}>{log.action}</span>
                            </div>
                            {log.errorCode && <span className="text-[9px] font-mono text-rose-700 block mt-0.5">{log.errorCode}</span>}
                          </td>
                          <td className="py-3 px-5 text-slate-500 uppercase text-[10px] font-black tracking-wide font-mono">{log.module}</td>
                          <td className="py-3 px-5 max-w-[340px]">
                            {log.errorReason ? (
                              <div className="text-rose-900 font-bold text-[11px]">
                                <span>⚠ {log.errorReason}</span>
                                {log.details && <span className="text-[10px] text-slate-500 block truncate">{log.details}</span>}
                              </div>
                            ) : (
                              <span className="text-slate-600 truncate block" title={log.details}>{log.details}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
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
                    <th className="py-3 px-5">Contract</th>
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
                    <tr><td colSpan={13} className="py-8 text-center text-slate-400 italic font-bold">No matching weighment dockets found</td></tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className={`hover:bg-slate-50 ${tx.isCancelled ? 'bg-slate-100/60 opacity-60 line-through text-slate-400' : ''}`}>
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{tx.transactionNo}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-500">
                          {new Date(tx.firstWeightTime).toLocaleDateString()} {new Date(tx.firstWeightTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3.5 px-5 font-black font-mono text-slate-950">{tx.vehicleNumber}</td>
                        
                        {/* Contract Identifier */}
                        <td className="py-3.5 px-5 font-mono">
                          {tx.contractCode ? (
                            <button
                              type="button"
                              onClick={() => setContractQuery(tx.contractId || tx.contractCode || '')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-100 text-blue-900 border border-blue-400 hover:bg-blue-200 cursor-pointer transition-colors"
                              title={`Filter report by Contract ${tx.contractCode}`}
                            >
                              <Briefcase className="w-3 h-3 text-blue-700" />
                              <span>{tx.contractCode}</span>
                            </button>
                          ) : (
                            <span className="text-slate-300 font-mono text-xs">—</span>
                          )}
                        </td>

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
                          {tx.apiPushStatus && !tx.isCancelled && (
                            <div className="mt-1">
                              <span 
                                className={`inline-flex items-center gap-1 text-[8px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                                  tx.apiPushStatus === 'pushed'
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                    : tx.apiPushStatus === 'failed'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title={tx.apiPushError ? `API Error: ${tx.apiPushError}` : `API Status: ${tx.apiPushStatus}`}
                              >
                                <Globe className="w-2.5 h-2.5" />
                                {tx.apiPushStatus.toUpperCase()}
                              </span>
                            </div>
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
                            <>
                              <button 
                                onClick={() => onPrintTicket(tx)}
                                className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors inline-flex items-center gap-1"
                                title="Print Docket"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                type="button"
                                onClick={() => handleManualApiPush(tx)}
                                className="p-1.5 text-slate-700 hover:text-indigo-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-indigo-50 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title={`Push Transaction Details to External API (${tx.apiPushStatus || 'Not pushed'})`}
                              >
                                <Globe className="w-3.5 h-3.5 text-indigo-600" />
                              </button>
                              <button 
                                type="button"
                                onClick={() => setEmailDocketTx(tx)}
                                className="p-1.5 text-slate-700 hover:text-orange-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-orange-50 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Email Docket (includes Company Logo and CCTV Snapshots)"
                              >
                                <Mail className="w-3.5 h-3.5 text-orange-500" />
                              </button>
                              <button 
                                type="button"
                                onClick={() => setWhatsappDocketTx(tx)}
                                className="p-1.5 text-slate-700 hover:text-emerald-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-emerald-50 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Send Docket by WhatsApp (Fast text-only without first & second images)"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              </button>
                            </>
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
      )}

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

            {/* Form Content - Scrollable with comfortable dropdown clearance */}
            <form onSubmit={handleSaveEdit} className="p-6 pb-48 overflow-y-auto space-y-6 flex-1 text-xs">
              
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
              <div className="space-y-5">
                <div className="border-b border-slate-200 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h4 className="text-[11px] font-black uppercase tracking-wider font-mono text-slate-900 flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Editable Transaction & Party Information</span>
                  </h4>
                  <span className="text-[10px] text-slate-500 font-medium font-sans">
                    Search or select from Master Registry, or type custom entries. * Mandatory
                  </span>
                </div>

                {/* RFID Tag Scan / Entry & Quick Lookup */}
                <div className="bg-slate-50 border-2 border-slate-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider font-mono">
                      RFID Tag Scan / Quick Lookup
                    </label>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Enter or scan RFID tag to auto-populate registered vehicle and master associations.
                    </p>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-1 w-full sm:w-auto">
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        placeholder="ENTER / SCAN RFID TAG..."
                        value={editForm.rfidTag}
                        onChange={e => setEditForm(prev => ({ ...prev, rfidTag: e.target.value.toUpperCase() }))}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleEditRFIDLookup(editForm.rfidTag);
                          }
                        }}
                        className="p-2 px-3 bg-white border-2 border-slate-950 rounded-lg text-xs font-mono font-black uppercase focus:ring-2 focus:ring-[#F97316] outline-none w-full sm:w-52"
                      />
                      <button
                        type="button"
                        onClick={() => handleEditRFIDLookup(editForm.rfidTag)}
                        className="px-3 py-2 bg-[#F97316] hover:bg-orange-600 text-white text-xs font-black rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none transition-colors whitespace-nowrap flex items-center gap-1"
                      >
                        <Search className="w-3.5 h-3.5" />
                        Lookup
                      </button>
                    </div>
                    {editLookupMsg && (
                      <span className="text-[10px] text-emerald-700 font-bold font-mono">{editLookupMsg}</span>
                    )}
                    {editLookupError && (
                      <span className="text-[10px] text-rose-700 font-bold font-mono">{editLookupError}</span>
                    )}
                  </div>
                </div>

                {/* Master Field 2-Column Terminal Layout */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  
                  {/* Left Column Fields */}
                  <div className="space-y-4">
                    
                    {/* Vehicle Registration */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Vehicle Registration *
                      </label>
                      <SearchableSelect
                        id="edit-vehicle-select"
                        options={vehiclesList.map(v => ({
                          value: v.vehicleNumber,
                          label: v.vehicleNumber,
                          sublabel: v.rfidTag 
                            ? `RFID: ${v.rfidTag} • Tare: ${v.tareWeight ? v.tareWeight.toLocaleString() : 0} kg • ${v.vehicleType || 'Vehicle'}` 
                            : `${v.vehicleType || 'Vehicle'}${v.tareWeight ? ` • Tare: ${v.tareWeight.toLocaleString()} kg` : ''}`
                        }))}
                        value={editForm.vehicleNumber}
                        onChange={handleEditVehicleChange}
                        placeholder="SEARCH OR TYPE VEHICLE..."
                        isCreatable={true}
                      />
                      <div className="mt-1 text-[9px] text-slate-500 font-bold uppercase">
                        Select registered vehicle or type plate. Selecting auto-links default master profiles.
                      </div>
                    </div>

                    {/* Weighing Process */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5 text-[#F97316]" />
                          Weighing Process *
                        </label>
                        <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
                          activeProcessConfig?.weighingType === 'Single' 
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-400' 
                            : 'bg-blue-100 text-blue-900 border-blue-400'
                        }`}>
                          {activeProcessConfig?.weighingType || 'Standard'} Workflow
                        </span>
                      </div>

                      <select
                        value={editForm.weighingProcess}
                        onChange={e => setEditForm(prev => ({ ...prev, weighingProcess: e.target.value }))}
                        className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-black uppercase focus:ring-2 focus:ring-[#F97316] outline-none text-slate-900"
                      >
                        {availableProcesses.map(proc => (
                          <option key={proc.id} value={proc.name}>
                            {proc.name} — [{proc.weighingType} Weighment]
                          </option>
                        ))}
                      </select>

                      {activeProcessConfig && (
                        <div className="mt-1.5 p-2 bg-slate-50 border border-slate-300 rounded-lg space-y-1 text-left">
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                            <span className="text-slate-800 flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-[#F97316] inline-block" />
                              Purpose: <strong className="text-slate-950">{activeProcessConfig.name}</strong>
                            </span>
                            <span className="text-slate-500 font-normal">
                              Workflow: <strong className="text-slate-800">{activeProcessConfig.weighingType}</strong>
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-600 font-sans leading-tight">
                            {activeProcessConfig.description}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Source / Origin Site */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Source / Origin Site
                      </label>
                      <SearchableSelect
                        id="edit-source-select"
                        options={[
                          ...sourcesList.map(s => ({
                            value: s.sourceName,
                            label: s.sourceName,
                            sublabel: s.sourceCode + (s.location ? ` • ${s.location}` : '')
                          })),
                          ...historicalSources
                            .filter(hs => !sourcesList.some(s => s.sourceName.toLowerCase() === hs.toLowerCase()))
                            .map(s => ({ value: s, label: s, sublabel: 'Historical Origin' }))
                        ]}
                        value={editForm.source}
                        onChange={val => setEditForm(prev => ({ ...prev, source: val }))}
                        placeholder="SELECT OR TYPE CARGO SOURCE..."
                        isCreatable={true}
                      />
                    </div>

                  </div>

                  {/* Right Column Fields */}
                  <div className="space-y-4">
                    
                    {/* Company (Customer / Supplier) */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Company (Customer / Supplier) *
                      </label>
                      <SearchableSelect
                        id="edit-customer-select"
                        options={customersList.map(c => ({
                          value: c.customerName,
                          label: c.customerName,
                          sublabel: `${c.customerCode} • [${(c.companyType || 'Customer').toUpperCase()}]${c.city ? ` • ${c.city}` : ''}${c.gstNumber ? ` • GST: ${c.gstNumber}` : ''}`
                        }))}
                        value={editForm.customerName}
                        onChange={val => {
                          setEditForm(prev => {
                            let newContractId = prev.contractId;
                            let newContractCode = prev.contractCode;
                            if (prev.contractId) {
                              const cObj = contractsList.find(c => c.id === prev.contractId || c.contractCode === prev.contractId);
                              if (cObj && val && cObj.companyName.toLowerCase() !== val.toLowerCase()) {
                                newContractId = '';
                                newContractCode = '';
                              }
                            }
                            return {
                              ...prev,
                              customerName: val,
                              contractId: newContractId,
                              contractCode: newContractCode
                            };
                          });
                        }}
                        placeholder="SEARCH COMPANY (CUSTOMER / SUPPLIER)..."
                        isCreatable={true}
                      />
                    </div>

                    {/* Contract Master Agreement */}
                    {(() => {
                      const filteredContracts = editForm.customerName
                        ? contractsList.filter(c => c.companyName.toLowerCase() === editForm.customerName.toLowerCase())
                        : contractsList;

                      const selectedContract = contractsList.find(c => c.id === editForm.contractId || c.contractCode === editForm.contractId);

                      return (
                        <div>
                          <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-blue-900 font-bold">
                              <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                              Contract Master Agreement
                            </span>
                            {editForm.customerName ? (
                              <span className="text-[9px] text-blue-700 font-mono font-bold">
                                {filteredContracts.length > 0 ? `${filteredContracts.length} contract(s) available` : 'No contracts registered'}
                              </span>
                            ) : (
                              <span className="text-[9px] text-slate-400 font-normal">Auto-fills Company</span>
                            )}
                          </label>
                          <select
                            value={editForm.contractId}
                            onChange={e => {
                              const selectedId = e.target.value;
                              const cObj = contractsList.find(c => c.id === selectedId || c.contractCode === selectedId);
                              setEditForm(prev => {
                                let newMat = prev.materialName;
                                if (cObj && cObj.materials && cObj.materials.length > 0) {
                                  const inContract = cObj.materials.some(m => m.materialName.toLowerCase() === prev.materialName.toLowerCase());
                                  if (!inContract) {
                                    newMat = cObj.materials[0].materialName;
                                  }
                                }
                                return {
                                  ...prev,
                                  contractId: selectedId,
                                  contractCode: cObj ? cObj.contractCode : '',
                                  customerName: cObj ? cObj.companyName : prev.customerName,
                                  materialName: newMat
                                };
                              });
                            }}
                            className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold uppercase focus:ring-2 focus:ring-[#F97316] outline-none text-slate-900"
                          >
                            <option value="">[NO CONTRACT LINKED - GENERAL CARGO]</option>
                            {filteredContracts.map(c => (
                              <option key={c.id} value={c.id}>
                                [{c.contractCode}] {c.contractTitle} ({c.companyName}) — {c.status}
                              </option>
                            ))}
                          </select>
                          {editForm.contractId && selectedContract && (
                            <div className="mt-1 text-[9px] text-blue-700 font-bold uppercase flex items-center gap-1">
                              <CheckCircle className="w-3 h-3 text-blue-600" />
                              Weighment net payload contributes to {selectedContract.contractCode} quota balance
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Cargo Material */}
                    {(() => {
                      const selectedContract = contractsList.find(c => c.id === editForm.contractId || c.contractCode === editForm.contractId);
                      const materialOptions = (selectedContract && selectedContract.materials && selectedContract.materials.length > 0)
                        ? selectedContract.materials.map(cMat => {
                            const master = materialsList.find(m => m.materialName.toLowerCase() === cMat.materialName.toLowerCase());
                            return {
                              value: cMat.materialName,
                              label: `${cMat.materialName} (${cMat.unit || master?.unit || 'MT'})`,
                              sublabel: `Contract Quota: ${(cMat.remainQty !== undefined ? cMat.remainQty : cMat.orderQty).toLocaleString()} ${cMat.unit || 'MT'} left`
                            };
                          })
                        : materialsList.map(m => ({
                            value: m.materialName,
                            label: `${m.materialName} (${m.unit})`,
                            sublabel: `${m.materialCode}${m.materialType ? ` • ${m.materialType}` : ' • Bulk Cargo'}`
                          }));

                      return (
                        <div>
                          <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1 flex items-center justify-between">
                            <span>Cargo Material *</span>
                            {selectedContract && (
                              <span className="text-[9px] text-blue-800 font-bold font-mono">
                                Contract Only ({materialOptions.length} cargo item{materialOptions.length > 1 ? 's' : ''})
                              </span>
                            )}
                          </label>
                          <SearchableSelect
                            id="edit-material-select"
                            options={materialOptions}
                            value={editForm.materialName}
                            onChange={val => setEditForm(prev => ({ ...prev, materialName: val }))}
                            placeholder={selectedContract ? "SELECT CONTRACT MATERIAL..." : "SEARCH MATERIAL CARGO..."}
                            isCreatable={!selectedContract}
                          />
                        </div>
                      );
                    })()}

                    {/* Transporter Agency */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Transporter Agency
                      </label>
                      <SearchableSelect
                        id="edit-transporter-select"
                        options={transportersList.map(t => ({
                          value: t.transporterName,
                          label: t.transporterName,
                          sublabel: `${t.transporterCode}${t.contactPerson ? ` • Contact: ${t.contactPerson}` : ''}${t.phone ? ` • Ph: ${t.phone}` : ''}`
                        }))}
                        value={editForm.transporterName}
                        onChange={val => setEditForm(prev => ({ ...prev, transporterName: val }))}
                        placeholder="SEARCH TRANSPORTER AGENCY..."
                        isCreatable={true}
                      />
                    </div>

                    {/* Active Driver */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Active Driver
                      </label>
                      <SearchableSelect
                        id="edit-driver-select"
                        options={driversList.map(d => ({
                          value: d.driverName,
                          label: d.driverName,
                          sublabel: `${d.transporterName ? `${d.transporterName} • ` : ''}${d.licenseNumber ? `Lic: ${d.licenseNumber}` : ''}${d.mobileNumber ? ` • Ph: ${d.mobileNumber}` : ''}`
                        }))}
                        value={editForm.driverName}
                        onChange={val => setEditForm(prev => ({ ...prev, driverName: val }))}
                        placeholder="SEARCH DRIVER REGISTRY..."
                        isCreatable={true}
                      />
                    </div>

                    {/* Destination / Target Site */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider font-mono mb-1">
                        Destination / Target Site
                      </label>
                      <SearchableSelect
                        id="edit-destination-select"
                        options={[
                          ...destinationsList.map(d => ({
                            value: d.destinationName,
                            label: d.destinationName,
                            sublabel: d.destinationCode + (d.location ? ` • ${d.location}` : '')
                          })),
                          ...historicalDestinations
                            .filter(hd => !destinationsList.some(d => d.destinationName.toLowerCase() === hd.toLowerCase()))
                            .map(d => ({ value: d, label: d, sublabel: 'Historical Destination' }))
                        ]}
                        value={editForm.destination}
                        onChange={val => setEditForm(prev => ({ ...prev, destination: val }))}
                        placeholder="SELECT OR TYPE CARGO DESTINATION..."
                        isCreatable={true}
                      />
                    </div>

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

                {/* Enabled Custom User-Defined Fields (UDFs) with SearchableSelect */}
                {systemSettings?.udfConfigs?.some(u => u.enabled) && (
                  <div className="border-t border-slate-200 pt-3">
                    <p className="text-[10px] font-black uppercase tracking-wider font-mono text-slate-700 mb-2">
                      Custom User-Defined Fields (UDF)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {systemSettings.udfConfigs.filter(u => u.enabled).map(udf => {
                        const key = udf.id as keyof typeof editForm;
                        const combinedOptions = Array.from(new Set([
                          ...(udf.options || []),
                          ...(historicalUdfs[udf.id] || [])
                        ])).map(opt => ({ value: opt, label: opt }));

                        return (
                          <div key={udf.id}>
                            <label className="block text-[10px] font-black text-slate-600 uppercase font-mono mb-1">
                              {udf.label} {udf.mandatory ? '*' : ''}
                            </label>
                            {udf.type === 'dropdown' ? (
                              <SearchableSelect
                                id={`edit-${udf.id}-select`}
                                options={combinedOptions}
                                value={editForm[key] || ''}
                                onChange={val => setEditForm(prev => ({ ...prev, [key]: val }))}
                                placeholder={`SELECT ${udf.label.toUpperCase()}...`}
                                isCreatable={true}
                              />
                            ) : (
                              <input
                                type={udf.dataType === 'number' ? 'number' : 'text'}
                                value={editForm[key] || ''}
                                onChange={e => setEditForm(prev => ({ ...prev, [key]: e.target.value }))}
                                placeholder={`Enter ${udf.label}...`}
                                className="w-full p-2.5 bg-white border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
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

      {/* MANUAL EMAIL DOCKET MODAL */}
      {emailDocketTx && systemSettings && (
        <EmailDocketModal
          transaction={emailDocketTx}
          systemSettings={systemSettings}
          customers={customersList}
          onClose={() => setEmailDocketTx(null)}
          onSuccess={(msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 5000); }}
          onSwitchToWhatsApp={() => {
            const target = emailDocketTx;
            setEmailDocketTx(null);
            setWhatsappDocketTx(target);
          }}
        />
      )}

      {/* MANUAL WHATSAPP DOCKET MODAL (WITHOUT FIRST AND SECOND IMAGES) */}
      {whatsappDocketTx && systemSettings && (
        <WhatsAppDocketModal
          transaction={whatsappDocketTx}
          systemSettings={systemSettings}
          customers={customersList}
          transporters={transportersList}
          drivers={driversList}
          onClose={() => setWhatsappDocketTx(null)}
          onSuccess={(msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 5000); }}
        />
      )}

      {/* MANUAL EMAIL REPORT SUMMARY MODAL */}
      {showEmailReportModal && systemSettings && (
        <EmailReportModal
          reportType={reportType.toUpperCase()}
          dateRange={`${startDate || 'All Time'} to ${endDate || 'All Time'}`}
          summaryText={`Filtered ${reportType.toUpperCase()} report: ${filteredTransactions.length} records matching current criteria.`}
          transactionsCount={filteredTransactions.length}
          systemSettings={systemSettings}
          onClose={() => setShowEmailReportModal(false)}
          onSuccess={(msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 5000); }}
        />
      )}

    </div>
  );
}
