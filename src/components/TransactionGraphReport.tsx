import React, { useState, useMemo } from 'react';
import { 
  BarChart3, TrendingUp, PieChart, Layers, Calendar, Truck, Users, 
  Package, Clock, ArrowRightLeft, Download, Printer, ArrowLeft,
  ChevronDown, Search, Filter, ShieldCheck, Scale, Info, Sparkles
} from 'lucide-react';
import { WeighmentTransaction, SystemSettings } from '../types';
import { printReportLedger } from '../utils/printHelper';

interface TransactionGraphReportProps {
  transactions: WeighmentTransaction[];
  allTransactionsCount: number;
  reportType: string;
  startDate: string;
  endDate: string;
  systemSettings: SystemSettings | null;
  onSwitchToTable: () => void;
  onFilterByItem?: (dimension: string, value: string) => void;
}

type AnalyticsDimension = 
  | 'timeline' 
  | 'material' 
  | 'customer' 
  | 'vehicle' 
  | 'transporter' 
  | 'process' 
  | 'hourly' 
  | 'route';

type MetricType = 'netWeight' | 'trips' | 'grossWeight' | 'tareWeight' | 'avgPayload';
type ChartStyle = 'bar' | 'line' | 'donut' | 'horizontal' | 'table';

interface AggregatedItem {
  id: string;
  label: string;
  subLabel?: string;
  trips: number;
  netWeightKg: number;
  netWeightMT: number;
  grossWeightKg: number;
  grossWeightMT: number;
  tareWeightKg: number;
  tareWeightMT: number;
  avgPayloadKg: number;
  minPayloadKg: number;
  maxPayloadKg: number;
  percentage: number;
  color: string;
}

const PALETTE = [
  '#F97316', // Orange
  '#2563EB', // Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Purple
  '#0284C7', // Sky
  '#DC2626', // Red
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#475569', // Slate
  '#DB2777', // Pink
  '#65A30D', // Lime
];

export default function TransactionGraphReport({
  transactions,
  allTransactionsCount,
  reportType,
  startDate,
  endDate,
  systemSettings,
  onSwitchToTable,
  onFilterByItem
}: TransactionGraphReportProps) {
  const [dimension, setDimension] = useState<AnalyticsDimension>('timeline');
  const [metric, setMetric] = useState<MetricType>('netWeight');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('bar');
  const [hoveredItem, setHoveredItem] = useState<AggregatedItem | null>(null);
  const [activeTooltipPos, setActiveTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [limitCount, setLimitCount] = useState<number>(10);
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [sortBy, setSortBy] = useState<'value_desc' | 'value_asc' | 'label_asc'>('value_desc');

  // Filter transactions based on cancellation preference
  const validTransactions = useMemo(() => {
    return transactions.filter(tx => includeCancelled || !tx.isCancelled);
  }, [transactions, includeCancelled]);

  // Overall KPI statistics
  const kpiStats = useMemo(() => {
    const totalNetKg = validTransactions.reduce((acc, tx) => acc + (tx.netWeight || 0), 0);
    const totalGrossKg = validTransactions.reduce((acc, tx) => acc + (tx.firstWeight > (tx.secondWeight || 0) ? tx.firstWeight : (tx.secondWeight || tx.firstWeight)), 0);
    const totalTareKg = validTransactions.reduce((acc, tx) => {
      const tare = tx.secondWeight ? Math.min(tx.firstWeight, tx.secondWeight) : 0;
      return acc + tare;
    }, 0);
    const completedCount = validTransactions.filter(tx => tx.status === 'Completed').length;
    const pendingCount = validTransactions.filter(tx => tx.status === 'Pending').length;
    const cancelledCount = transactions.filter(tx => tx.isCancelled).length;
    const avgPayload = validTransactions.length > 0 ? Math.round(totalNetKg / validTransactions.length) : 0;

    let peakSingleTx: WeighmentTransaction | null = null;
    let maxNet = 0;
    validTransactions.forEach(tx => {
      if ((tx.netWeight || 0) > maxNet) {
        maxNet = tx.netWeight || 0;
        peakSingleTx = tx;
      }
    });

    const uniqueVehicles = new Set(validTransactions.map(t => t.vehicleNumber).filter(Boolean)).size;
    const uniqueMaterials = new Set(validTransactions.map(t => t.materialName).filter(Boolean)).size;
    const uniqueCustomers = new Set(validTransactions.map(t => t.customerName).filter(Boolean)).size;

    return {
      totalNetKg,
      totalNetMT: parseFloat((totalNetKg / 1000).toFixed(2)),
      totalGrossMT: parseFloat((totalGrossKg / 1000).toFixed(2)),
      totalTareMT: parseFloat((totalTareKg / 1000).toFixed(2)),
      totalTrips: validTransactions.length,
      completedCount,
      pendingCount,
      cancelledCount,
      avgPayload,
      peakSingleTx,
      uniqueVehicles,
      uniqueMaterials,
      uniqueCustomers
    };
  }, [validTransactions, transactions]);

  // Group transactions by selected dimension
  const aggregatedData = useMemo(() => {
    const map = new Map<string, {
      label: string;
      subLabel?: string;
      trips: number;
      netWeightKg: number;
      grossWeightKg: number;
      tareWeightKg: number;
      weights: number[];
    }>();

    validTransactions.forEach(tx => {
      let key = '';
      let label = '';
      let subLabel = '';

      switch (dimension) {
        case 'timeline': {
          const dateStr = tx.firstWeightTime ? tx.firstWeightTime.slice(0, 10) : 'Unknown Date';
          key = dateStr;
          try {
            const d = new Date(dateStr);
            label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            subLabel = d.toLocaleDateString(undefined, { weekday: 'short' });
          } catch {
            label = dateStr;
          }
          break;
        }
        case 'material': {
          key = (tx.materialName || 'Unspecified Material').trim();
          label = key;
          subLabel = 'Cargo Material';
          break;
        }
        case 'customer': {
          key = (tx.customerName || 'Unspecified Customer').trim();
          label = key;
          subLabel = 'Company / Client';
          break;
        }
        case 'vehicle': {
          key = (tx.vehicleNumber || 'Unspecified Vehicle').toUpperCase().trim();
          label = key;
          subLabel = tx.transporterName || 'Fleet Registration';
          break;
        }
        case 'transporter': {
          key = (tx.transporterName || 'Self / Direct Haulage').trim();
          label = key;
          subLabel = 'Logistics Transporter';
          break;
        }
        case 'process': {
          key = (tx.weighingProcess || tx.processType || 'Standard').trim();
          label = key.toUpperCase();
          subLabel = `${tx.processType || 'Standard'} Mode`;
          break;
        }
        case 'hourly': {
          let hour = 0;
          if (tx.firstWeightTime) {
            try {
              const d = new Date(tx.firstWeightTime);
              hour = d.getHours();
            } catch {
              hour = 0;
            }
          }
          const hourStr = String(hour).padStart(2, '0');
          key = `hour_${hourStr}`;
          label = `${hourStr}:00 - ${hourStr}:59`;
          subLabel = hour < 12 ? 'Morning Shift' : hour < 18 ? 'Afternoon Shift' : 'Night Shift';
          break;
        }
        case 'route': {
          const src = tx.source || 'Site Origin';
          const dst = tx.destination || 'Delivery Point';
          key = `${src} → ${dst}`;
          label = key;
          subLabel = 'Dispatch Route';
          break;
        }
        default:
          key = 'Other';
          label = 'Other';
      }

      const net = tx.netWeight || 0;
      const gross = tx.firstWeight > (tx.secondWeight || 0) ? tx.firstWeight : (tx.secondWeight || tx.firstWeight);
      const tare = tx.secondWeight ? Math.min(tx.firstWeight, tx.secondWeight) : 0;

      if (!map.has(key)) {
        map.set(key, {
          label,
          subLabel,
          trips: 0,
          netWeightKg: 0,
          grossWeightKg: 0,
          tareWeightKg: 0,
          weights: []
        });
      }

      const item = map.get(key)!;
      item.trips += 1;
      item.netWeightKg += net;
      item.grossWeightKg += gross;
      item.tareWeightKg += tare;
      item.weights.push(net);
    });

    const totalNet = kpiStats.totalNetKg || 1;
    const totalTrips = kpiStats.totalTrips || 1;

    let items: AggregatedItem[] = Array.from(map.entries()).map(([id, data], idx) => {
      const avgPayloadKg = data.trips > 0 ? Math.round(data.netWeightKg / data.trips) : 0;
      const minPayloadKg = data.weights.length > 0 ? Math.min(...data.weights) : 0;
      const maxPayloadKg = data.weights.length > 0 ? Math.max(...data.weights) : 0;
      
      const pct = metric === 'trips'
        ? (data.trips / totalTrips) * 100
        : (data.netWeightKg / totalNet) * 100;

      return {
        id,
        label: data.label,
        subLabel: data.subLabel,
        trips: data.trips,
        netWeightKg: data.netWeightKg,
        netWeightMT: parseFloat((data.netWeightKg / 1000).toFixed(2)),
        grossWeightKg: data.grossWeightKg,
        grossWeightMT: parseFloat((data.grossWeightKg / 1000).toFixed(2)),
        tareWeightKg: data.tareWeightKg,
        tareWeightMT: parseFloat((data.tareWeightKg / 1000).toFixed(2)),
        avgPayloadKg,
        minPayloadKg,
        maxPayloadKg,
        percentage: parseFloat(pct.toFixed(1)),
        color: PALETTE[idx % PALETTE.length]
      };
    });

    // Apply search filter if query entered
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(it => it.label.toLowerCase().includes(q) || (it.subLabel && it.subLabel.toLowerCase().includes(q)));
    }

    // Sort items
    items.sort((a, b) => {
      if (dimension === 'timeline' || dimension === 'hourly') {
        if (sortBy === 'value_desc') {
          const valA = metric === 'trips' ? a.trips : metric === 'avgPayload' ? a.avgPayloadKg : a.netWeightKg;
          const valB = metric === 'trips' ? b.trips : metric === 'avgPayload' ? b.avgPayloadKg : b.netWeightKg;
          return valB - valA;
        } else if (sortBy === 'value_asc') {
          const valA = metric === 'trips' ? a.trips : metric === 'avgPayload' ? a.avgPayloadKg : a.netWeightKg;
          const valB = metric === 'trips' ? b.trips : metric === 'avgPayload' ? b.avgPayloadKg : b.netWeightKg;
          return valA - valB;
        } else {
          return a.id.localeCompare(b.id);
        }
      }

      if (sortBy === 'value_desc') {
        const valA = metric === 'trips' ? a.trips : metric === 'avgPayload' ? a.avgPayloadKg : a.netWeightKg;
        const valB = metric === 'trips' ? b.trips : metric === 'avgPayload' ? b.avgPayloadKg : b.netWeightKg;
        return valB - valA;
      } else if (sortBy === 'value_asc') {
        const valA = metric === 'trips' ? a.trips : metric === 'avgPayload' ? a.avgPayloadKg : a.netWeightKg;
        const valB = metric === 'trips' ? b.trips : metric === 'avgPayload' ? b.avgPayloadKg : b.netWeightKg;
        return valA - valB;
      } else {
        return a.label.localeCompare(b.label);
      }
    });

    return items;
  }, [validTransactions, dimension, metric, searchQuery, sortBy, kpiStats]);

  // Sliced items according to limit selector
  const displayedItems = useMemo(() => {
    if (limitCount === 0 || limitCount >= aggregatedData.length) {
      return aggregatedData;
    }
    return aggregatedData.slice(0, limitCount);
  }, [aggregatedData, limitCount]);

  // Max value calculation for chart scaling
  const maxValue = useMemo(() => {
    if (displayedItems.length === 0) return 100;
    const vals = displayedItems.map(item => {
      switch (metric) {
        case 'trips': return item.trips;
        case 'avgPayload': return item.avgPayloadKg;
        case 'grossWeight': return item.grossWeightMT;
        case 'tareWeight': return item.tareWeightMT;
        case 'netWeight':
        default: return item.netWeightMT;
      }
    });
    const max = Math.max(...vals);
    return max <= 0 ? 100 : max;
  }, [displayedItems, metric]);

  const metricLabel = useMemo(() => {
    switch (metric) {
      case 'trips': return 'Trip Count (Dockets)';
      case 'avgPayload': return 'Average Payload (kg)';
      case 'grossWeight': return 'Gross Weight (MT)';
      case 'tareWeight': return 'Tare Weight (MT)';
      case 'netWeight':
      default: return 'Net Payload (MT)';
    }
  }, [metric]);

  const metricUnit = useMemo(() => {
    switch (metric) {
      case 'trips': return 'Trips';
      case 'avgPayload': return 'kg';
      case 'grossWeight':
      case 'tareWeight':
      case 'netWeight':
      default: return 'MT';
    }
  }, [metric]);

  const getItemValue = (item: AggregatedItem) => {
    switch (metric) {
      case 'trips': return item.trips;
      case 'avgPayload': return item.avgPayloadKg;
      case 'grossWeight': return item.grossWeightMT;
      case 'tareWeight': return item.tareWeightMT;
      case 'netWeight':
      default: return item.netWeightMT;
    }
  };

  // Export Aggregation to CSV
  const handleExportGraphCSV = () => {
    const headers = [
      'Category/Item', 'SubCategory', 'Total Trips', 'Net Payload (MT)', 
      'Net Payload (kg)', 'Gross Weight (MT)', 'Tare Weight (MT)', 'Avg Payload (kg)', 'Share %'
    ];
    const rows = aggregatedData.map(item => [
      `"${item.label.replace(/"/g, '""')}"`,
      `"${(item.subLabel || '').replace(/"/g, '""')}"`,
      item.trips,
      item.netWeightMT,
      item.netWeightKg,
      item.grossWeightMT,
      item.tareWeightMT,
      item.avgPayloadKg,
      `${item.percentage}%`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Weighbridge_GraphReport_${dimension}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Graph Visual Report
  const handlePrintGraphReport = () => {
    const company = systemSettings?.companyName || 'DG Minerals & Cement Corp';
    const weighbridge = systemSettings?.weighbridgeName || 'Main Weighbridge Terminal';

    const tableRowsHtml = displayedItems.map((item, idx) => `
      <tr>
        <td style="font-weight: 800; font-family: monospace; color: #475569;">#${idx + 1}</td>
        <td style="font-weight: 700;">${item.label}</td>
        <td style="text-align: right; font-family: monospace; font-weight: 700;">${item.trips.toLocaleString()}</td>
        <td style="text-align: right; font-family: monospace; font-weight: 900; color: #ea580c;">${item.netWeightMT.toLocaleString()} MT</td>
        <td style="text-align: right; font-family: monospace;">${item.avgPayloadKg.toLocaleString()} kg</td>
        <td style="text-align: right; font-family: monospace; font-weight: 700;">${item.percentage}%</td>
      </tr>
    `).join('');

    const htmlContent = `
      <div>
        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <h1 style="margin: 0 0 4px 0; font-size: 20px; font-weight: 900; text-transform: uppercase;">${company}</h1>
            <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase;">${weighbridge} &bull; GRAPHICAL ANALYTICS REPORT</p>
            <p style="margin: 0; font-size: 11px; color: #64748b;">
              Dimension: <strong>${dimension.toUpperCase()}</strong> | Metric: <strong>${metricLabel}</strong> | Date Range: <strong>${startDate || 'All Time'} to ${endDate || 'All Time'}</strong>
            </p>
          </div>
          <div style="text-align: right; font-size: 10px; color: #64748b;">
            <p style="margin: 0;">Total Dockets: <strong style="color: #0f172a; font-size: 13px;">${kpiStats.totalTrips}</strong> | Net Payload: <strong style="color: #ea580c; font-size: 13px;">${kpiStats.totalNetMT} MT</strong></p>
            <p style="margin: 2px 0 0 0;">Generated: ${new Date().toLocaleString()}</p>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px;">
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px;">
            <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">Total Net Payload</div>
            <div style="font-size: 18px; font-weight: 900; font-family: monospace; color: #ea580c;">${kpiStats.totalNetMT.toLocaleString()} MT</div>
            <div style="font-size: 9px; color: #64748b;">${kpiStats.totalNetKg.toLocaleString()} kg</div>
          </div>
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px;">
            <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">Completed Dockets</div>
            <div style="font-size: 18px; font-weight: 900; font-family: monospace; color: #0f172a;">${kpiStats.completedCount}</div>
            <div style="font-size: 9px; color: #64748b;">${kpiStats.totalTrips} Total Filtered</div>
          </div>
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px;">
            <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">Average Payload/Trip</div>
            <div style="font-size: 18px; font-weight: 900; font-family: monospace; color: #2563eb;">${kpiStats.avgPayload.toLocaleString()} kg</div>
            <div style="font-size: 9px; color: #64748b;">Fleet efficiency index</div>
          </div>
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px;">
            <div style="font-size: 9px; font-weight: 800; color: #64748b; text-transform: uppercase;">Gross / Tare Handled</div>
            <div style="font-size: 14px; font-weight: 900; font-family: monospace; color: #334155;">G: ${kpiStats.totalGrossMT} MT</div>
            <div style="font-size: 11px; font-weight: 800; font-family: monospace; color: #64748b;">T: ${kpiStats.totalTareMT} MT</div>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <thead>
            <tr>
              <th style="width: 40px;">#</th>
              <th>${dimension.toUpperCase()} CLUSTER</th>
              <th style="text-align: right;">TRIPS</th>
              <th style="text-align: right;">NET PAYLOAD (MT)</th>
              <th style="text-align: right;">AVG LOAD (KG)</th>
              <th style="text-align: right;">VOLUME SHARE</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <div style="margin-top: 25px; text-align: center; font-size: 9px; color: #94a3b8; border-top: 1px dashed #cbd5e1; padding-top: 8px;">
          Certified Computer-Generated Graphical Operations Summary &bull; ISO-9001 Compliant Scale Automation System
        </div>
      </div>
    `;

    printReportLedger(htmlContent, `${company} - Visual Graph Report (${dimension.toUpperCase()})`, true);
  };

  return (
    <div id="transaction-graph-report-view" className="space-y-6">

      {/* TOP CONTROLS & BREADCRUMBS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900 text-white p-5 rounded-2xl border-2 border-slate-950 shadow-[4px_4px_0px_#000]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <button
              onClick={onSwitchToTable}
              className="text-xs text-orange-400 hover:text-orange-300 font-black uppercase font-mono flex items-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Table Ledger
            </button>
            <span className="text-slate-600">/</span>
            <span className="text-xs text-slate-300 font-mono font-bold uppercase">Visual Analytics & Graph Report</span>
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight text-white flex items-center gap-2 font-display">
            <BarChart3 className="w-6 h-6 text-[#F97316]" />
            Transaction Graph Report & Visual Trends
          </h2>
          <p className="text-xs text-slate-400 font-medium">
            Dynamic distribution, tonnage curves, client volume, and fleet throughput across <strong className="text-white">{validTransactions.length}</strong> dockets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onSwitchToTable}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-black uppercase font-mono rounded-xl transition flex items-center gap-1.5"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-orange-400" />
            Switch to Table View
          </button>
          <button
            onClick={handleExportGraphCSV}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-black uppercase font-mono rounded-xl transition flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>
          <button
            onClick={handlePrintGraphReport}
            className="px-4 py-2 bg-[#F97316] hover:bg-orange-600 text-white text-xs font-black uppercase font-mono rounded-xl transition border-2 border-slate-950 shadow-[2px_2px_0px_#000] flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Graph Report
          </button>
        </div>
      </div>

      {/* EXECUTIVE OPERATIONAL KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total Net Weight */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Net Payload</span>
          <p className="text-2xl font-black font-mono text-orange-600 leading-tight">
            {kpiStats.totalNetMT.toLocaleString()} <span className="text-xs text-slate-500 font-bold font-sans">MT</span>
          </p>
          <span className="text-[10px] text-slate-500 font-mono block">
            {kpiStats.totalNetKg.toLocaleString()} kg total
          </span>
        </div>

        {/* Total Trips */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Total Dockets</span>
          <p className="text-2xl font-black font-mono text-slate-900 leading-tight">
            {kpiStats.totalTrips} <span className="text-xs text-slate-500 font-bold font-sans">Trips</span>
          </p>
          <span className="text-[10px] text-emerald-600 font-bold block flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
            {kpiStats.completedCount} Completed ({kpiStats.pendingCount} Pending)
          </span>
        </div>

        {/* Avg Load per Trip */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Avg Payload / Trip</span>
          <p className="text-2xl font-black font-mono text-blue-600 leading-tight">
            {kpiStats.avgPayload.toLocaleString()} <span className="text-xs text-slate-500 font-bold font-sans">kg</span>
          </p>
          <span className="text-[10px] text-slate-500 font-mono block">
            {(kpiStats.avgPayload / 1000).toFixed(2)} MT / truck
          </span>
        </div>

        {/* Gross vs Tare */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Gross / Tare Handled</span>
          <div className="text-sm font-black font-mono text-slate-900 leading-snug">
            <div>G: <span className="text-slate-800">{kpiStats.totalGrossMT.toLocaleString()} MT</span></div>
            <div>T: <span className="text-slate-500">{kpiStats.totalTareMT.toLocaleString()} MT</span></div>
          </div>
          <span className="text-[9px] text-slate-400 font-mono block">Scale wear factor</span>
        </div>

        {/* Peak Load */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Peak Single Payload</span>
          <p className="text-xl font-black font-mono text-emerald-600 leading-tight truncate">
            {kpiStats.peakSingleTx ? `${kpiStats.peakSingleTx.netWeight.toLocaleString()} kg` : '0 kg'}
          </p>
          <span className="text-[10px] text-slate-500 font-mono block truncate">
            {kpiStats.peakSingleTx?.vehicleNumber || 'No record'}
          </span>
        </div>

        {/* Active Entities */}
        <div className="bento-card p-4 bg-white space-y-1">
          <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider block">Active Fleet & Clients</span>
          <div className="text-xs font-black font-mono text-slate-800 leading-snug pt-1">
            <div>🚛 {kpiStats.uniqueVehicles} Vehicles</div>
            <div>🏢 {kpiStats.uniqueCustomers} Companies</div>
            <div>🧱 {kpiStats.uniqueMaterials} Cargo Types</div>
          </div>
        </div>
      </div>

      {/* DIMENSION & METRIC SELECTION BAR */}
      <div className="bento-card p-4 bg-white space-y-4">
        {/* Row 1: Dimension Selector Tabs */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#F97316]" /> Select Analytical Dimension
            </label>
            <span className="text-[10px] text-slate-400 font-mono">
              Aggregated across {validTransactions.length} transactions
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-300">
            {[
              { id: 'timeline', label: 'Timeline / Daily', icon: Calendar },
              { id: 'material', label: 'Cargo Material', icon: Package },
              { id: 'customer', label: 'Company / Customer', icon: Users },
              { id: 'vehicle', label: 'Vehicle Fleet', icon: Truck },
              { id: 'transporter', label: 'Transporter Agency', icon: Truck },
              { id: 'process', label: 'Weighing Process', icon: Scale },
              { id: 'hourly', label: 'Hourly Traffic', icon: Clock },
              { id: 'route', label: 'Freight Route', icon: ArrowRightLeft },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = dimension === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setDimension(tab.id as AnalyticsDimension);
                    setHoveredItem(null);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-black uppercase font-mono flex items-center gap-1.5 transition-all ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm border border-slate-950'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#F97316]' : 'text-slate-500'}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Secondary Controls (Metric, Chart Style, Limit, Sorting, Search) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          
          {/* Metric Selector */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
              Metric Variable
            </label>
            <select
              value={metric}
              onChange={e => setMetric(e.target.value as MetricType)}
              className="w-full p-2 bg-slate-50 border-2 border-slate-950 rounded-lg text-xs font-bold font-mono focus:ring-2 focus:ring-[#F97316] outline-none"
            >
              <option value="netWeight">⚖️ Net Payload (MT)</option>
              <option value="trips">📦 Trip Count (Dockets)</option>
              <option value="avgPayload">🚚 Avg Payload (kg/trip)</option>
              <option value="grossWeight">🏗️ Gross Weight (MT)</option>
              <option value="tareWeight">🚛 Tare Weight (MT)</option>
            </select>
          </div>

          {/* Chart Style */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
              Visualization Format
            </label>
            <div className="flex rounded-lg border-2 border-slate-950 overflow-hidden bg-slate-50 p-0.5">
              {[
                { id: 'bar', label: 'Bar', icon: BarChart3 },
                { id: 'line', label: 'Trend', icon: TrendingUp },
                { id: 'donut', label: 'Donut', icon: PieChart },
                { id: 'horizontal', label: 'Ranked', icon: Layers },
              ].map(st => {
                const Icon = st.icon;
                const isActive = chartStyle === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => setChartStyle(st.id as ChartStyle)}
                    className={`flex-1 py-1.5 px-2 text-[10px] font-black uppercase font-mono flex items-center justify-center gap-1 transition ${
                      isActive ? 'bg-[#F97316] text-white rounded' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3 h-3" /> {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Display Limit & Order */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
                Display Items
              </label>
              <select
                value={limitCount}
                onChange={e => setLimitCount(Number(e.target.value))}
                className="w-full p-2 bg-slate-50 border-2 border-slate-950 rounded-lg text-xs font-bold font-mono focus:ring-2 focus:ring-[#F97316] outline-none"
              >
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={15}>Top 15</option>
                <option value={25}>Top 25</option>
                <option value={0}>All Items ({aggregatedData.length})</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
                Sort Order
              </label>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="w-full p-2 bg-slate-50 border-2 border-slate-950 rounded-lg text-xs font-bold font-mono focus:ring-2 focus:ring-[#F97316] outline-none"
              >
                <option value="value_desc">High to Low</option>
                <option value="value_asc">Low to High</option>
                <option value="label_asc">Name A-Z</option>
              </select>
            </div>
          </div>

          {/* Search inside dimension items */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">
              Search Within Graph
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Filter graph labels..."
                className="w-full pl-8 pr-2.5 py-1.5 bg-slate-50 border-2 border-slate-950 rounded-lg text-xs font-bold focus:ring-2 focus:ring-[#F97316] outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN CHART VISUALIZATION CANVAS                                           */}
      {/* ========================================================================= */}
      <div className="bento-card p-6 bg-white space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-black text-slate-900 uppercase font-mono tracking-wider flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#F97316]" />
              {dimension === 'timeline' ? 'Time-Series Throughput Graph' : `${dimension.toUpperCase()} Analytical Distribution`}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Plotting <strong>{metricLabel}</strong> &bull; Showing {displayedItems.length} of {aggregatedData.length} records
            </p>
          </div>

          {/* Peak Item Highlight */}
          {displayedItems.length > 0 && (
            <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-lg text-xs">
              <Sparkles className="w-4 h-4 text-[#F97316]" />
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Highest Volume</span>
                <span className="font-mono font-black text-slate-900">{displayedItems[0]?.label}: </span>
                <span className="font-mono font-black text-[#F97316]">{getItemValue(displayedItems[0]).toLocaleString()} {metricUnit}</span>
              </div>
            </div>
          )}
        </div>

        {displayedItems.length === 0 ? (
          <div className="p-16 text-center text-slate-400 font-mono text-xs uppercase font-bold border-2 border-dashed border-slate-200 rounded-xl">
            No transactions match the selected filters or search query.
          </div>
        ) : (
          <div>
            {/* ------------------------------------------------------------- */}
            {/* 1. VERTICAL BAR CHART                                         */}
            {/* ------------------------------------------------------------- */}
            {chartStyle === 'bar' && (
              <div className="space-y-4">
                <div className="h-80 w-full relative">
                  {/* SVG Chart Container */}
                  <svg className="w-full h-full overflow-visible" viewBox={`0 0 1000 320`} preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="barGradientPrimary" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#EA580C" stopOpacity="1" />
                      </linearGradient>
                      <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#1D4ED8" stopOpacity="1" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                      const y = 280 - pct * 240;
                      const gridVal = (maxValue * pct).toFixed(metric === 'trips' ? 0 : 1);
                      return (
                        <g key={idx}>
                          <line
                            x1="50"
                            y1={y}
                            x2="980"
                            y2={y}
                            stroke="#E2E8F0"
                            strokeWidth="1"
                            strokeDasharray={pct === 0 ? undefined : '4 4'}
                          />
                          <text
                            x="45"
                            y={y + 4}
                            textAnchor="end"
                            fontSize="10"
                            fill="#64748B"
                            fontFamily="monospace"
                            fontWeight="bold"
                          >
                            {gridVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Chart Bars */}
                    {(() => {
                      const totalBars = displayedItems.length;
                      const availableWidth = 920; // 980 - 60
                      const barSlotWidth = availableWidth / totalBars;
                      const barWidth = Math.min(60, Math.max(16, barSlotWidth * 0.65));

                      return displayedItems.map((item, idx) => {
                        const val = getItemValue(item);
                        const heightRatio = maxValue > 0 ? val / maxValue : 0;
                        const barHeight = Math.max(4, heightRatio * 240);
                        const x = 60 + idx * barSlotWidth + (barSlotWidth - barWidth) / 2;
                        const y = 280 - barHeight;
                        const isHovered = hoveredItem?.id === item.id;

                        return (
                          <g
                            key={item.id}
                            className="cursor-pointer transition-all duration-150"
                            onMouseEnter={() => setHoveredItem(item)}
                            onMouseLeave={() => setHoveredItem(null)}
                            onClick={() => onFilterByItem && onFilterByItem(dimension, item.label)}
                          >
                            {/* Bar rect */}
                            <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={barHeight}
                              rx="3"
                              fill={isHovered ? item.color : item.color}
                              fillOpacity={isHovered ? '1' : '0.85'}
                              stroke="#0F172A"
                              strokeWidth={isHovered ? '2' : '1.5'}
                              className="transition-all"
                            />

                            {/* Value label on top of bar */}
                            <text
                              x={x + barWidth / 2}
                              y={y - 6}
                              textAnchor="middle"
                              fontSize="9.5"
                              fill="#0F172A"
                              fontFamily="monospace"
                              fontWeight="bold"
                            >
                              {metric === 'trips' ? val : val >= 100 ? Math.round(val) : val.toFixed(1)}
                            </text>

                            {/* X-axis Label */}
                            <text
                              x={x + barWidth / 2}
                              y={298}
                              textAnchor="middle"
                              fontSize="9"
                              fill={isHovered ? '#EA580C' : '#475569'}
                              fontFamily="monospace"
                              fontWeight={isHovered ? 'bold' : '600'}
                              transform={`rotate(${totalBars > 8 ? 25 : 0}, ${x + barWidth / 2}, 298)`}
                            >
                              {item.label.length > 12 ? `${item.label.slice(0, 10)}…` : item.label}
                            </text>
                          </g>
                        );
                      });
                    })()}
                  </svg>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 2. TREND / LINE AREA CHART                                    */}
            {/* ------------------------------------------------------------- */}
            {chartStyle === 'line' && (
              <div className="space-y-4">
                <div className="h-80 w-full relative">
                  <svg className="w-full h-full overflow-visible" viewBox={`0 0 1000 320`} preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                      const y = 280 - pct * 240;
                      const gridVal = (maxValue * pct).toFixed(metric === 'trips' ? 0 : 1);
                      return (
                        <g key={idx}>
                          <line x1="50" y1={y} x2="980" y2={y} stroke="#E2E8F0" strokeWidth="1" strokeDasharray={pct === 0 ? undefined : '4 4'} />
                          <text x="45" y={y + 4} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="monospace" fontWeight="bold">
                            {gridVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Compute points */}
                    {(() => {
                      const totalPoints = displayedItems.length;
                      const availableWidth = 920;
                      const step = totalPoints > 1 ? availableWidth / (totalPoints - 1) : availableWidth / 2;

                      const points = displayedItems.map((item, idx) => {
                        const val = getItemValue(item);
                        const heightRatio = maxValue > 0 ? val / maxValue : 0;
                        const x = totalPoints === 1 ? 500 : 60 + idx * step;
                        const y = 280 - heightRatio * 240;
                        return { x, y, item, val };
                      });

                      const pathD = points.reduce((acc, pt, idx) => {
                        return idx === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
                      }, '');

                      const areaD = `${pathD} L ${points[points.length - 1].x},280 L ${points[0].x},280 Z`;

                      return (
                        <g>
                          {/* Shaded Area */}
                          <path d={areaD} fill="url(#areaGradient)" />

                          {/* Line stroke */}
                          <path
                            d={pathD}
                            fill="none"
                            stroke="#EA580C"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Data points */}
                          {points.map((pt, idx) => {
                            const isHovered = hoveredItem?.id === pt.item.id;
                            return (
                              <g
                                key={pt.item.id}
                                className="cursor-pointer"
                                onMouseEnter={() => setHoveredItem(pt.item)}
                                onMouseLeave={() => setHoveredItem(null)}
                                onClick={() => onFilterByItem && onFilterByItem(dimension, pt.item.label)}
                              >
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={isHovered ? 7 : 4.5}
                                  fill={isHovered ? '#2563EB' : '#FFFFFF'}
                                  stroke={isHovered ? '#0F172A' : '#EA580C'}
                                  strokeWidth="2.5"
                                  className="transition-all"
                                />
                                <text
                                  x={pt.x}
                                  y={pt.y - 10}
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  fill="#0F172A"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                >
                                  {metric === 'trips' ? pt.val : pt.val >= 100 ? Math.round(pt.val) : pt.val.toFixed(1)}
                                </text>
                                <text
                                  x={pt.x}
                                  y={298}
                                  textAnchor="middle"
                                  fontSize="9"
                                  fill={isHovered ? '#EA580C' : '#475569'}
                                  fontFamily="monospace"
                                  fontWeight={isHovered ? 'bold' : '600'}
                                  transform={`rotate(${totalPoints > 8 ? 25 : 0}, ${pt.x}, 298)`}
                                >
                                  {pt.item.label.length > 12 ? `${pt.item.label.slice(0, 10)}…` : pt.item.label}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()}
                  </svg>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 3. DONUT / PROPORTIONAL SHARE CHART                           */}
            {/* ------------------------------------------------------------- */}
            {chartStyle === 'donut' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center py-4">
                {/* Donut SVG */}
                <div className="flex justify-center relative">
                  <div className="w-64 h-64 relative">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      {(() => {
                        const radius = 38;
                        const circumference = 2 * Math.PI * radius; // ~238.76
                        let cumulativeOffset = 0;

                        return displayedItems.map((item) => {
                          const strokeLength = (item.percentage / 100) * circumference;
                          const dashArray = `${strokeLength} ${circumference - strokeLength}`;
                          const dashOffset = -cumulativeOffset;
                          cumulativeOffset += strokeLength;
                          const isHovered = hoveredItem?.id === item.id;

                          return (
                            <circle
                              key={item.id}
                              cx="50"
                              cy="50"
                              r={radius}
                              fill="transparent"
                              stroke={item.color}
                              strokeWidth={isHovered ? 18 : 14}
                              strokeDasharray={dashArray}
                              strokeDashoffset={dashOffset}
                              className="transition-all duration-200 cursor-pointer"
                              onMouseEnter={() => setHoveredItem(item)}
                              onMouseLeave={() => setHoveredItem(null)}
                              onClick={() => onFilterByItem && onFilterByItem(dimension, item.label)}
                            />
                          );
                        });
                      })()}
                    </svg>

                    {/* Donut Center Display */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-4">
                      {hoveredItem ? (
                        <>
                          <span className="text-[10px] font-black uppercase text-slate-400 font-mono truncate max-w-[140px]">
                            {hoveredItem.label}
                          </span>
                          <span className="text-xl font-black font-mono text-[#F97316]">
                            {getItemValue(hoveredItem).toLocaleString()} {metricUnit}
                          </span>
                          <span className="text-xs font-bold font-mono text-slate-700">
                            {hoveredItem.percentage}% share
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[9px] font-black uppercase text-slate-400 font-mono tracking-wider">
                            Total Payload
                          </span>
                          <span className="text-xl font-black font-mono text-slate-900">
                            {kpiStats.totalNetMT.toLocaleString()}
                          </span>
                          <span className="text-[10px] font-bold font-mono text-slate-500">
                            Metric Tons
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Donut Legend */}
                <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
                  <h4 className="text-xs font-black uppercase font-mono text-slate-500 tracking-wider">
                    Volume Distribution Shares
                  </h4>
                  <div className="space-y-1.5">
                    {displayedItems.map((item, idx) => {
                      const isHovered = hoveredItem?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                          onClick={() => onFilterByItem && onFilterByItem(dimension, item.label)}
                          className={`p-2 rounded-lg border-2 cursor-pointer transition flex items-center justify-between gap-3 ${
                            isHovered
                              ? 'bg-orange-50 border-orange-500 shadow-sm'
                              : 'bg-slate-50 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            <div className="min-w-0">
                              <span className="text-xs font-black text-slate-900 block truncate">{item.label}</span>
                              <span className="text-[10px] text-slate-400 font-mono">{item.trips} trips &bull; avg {item.avgPayloadKg.toLocaleString()} kg</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono font-black text-xs text-slate-900 block">
                              {getItemValue(item).toLocaleString()} {metricUnit}
                            </span>
                            <span className="text-[10px] font-bold font-mono text-[#F97316]">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 4. HORIZONTAL RANKED BARS                                     */}
            {/* ------------------------------------------------------------- */}
            {chartStyle === 'horizontal' && (
              <div className="space-y-3">
                {displayedItems.map((item, idx) => {
                  const val = getItemValue(item);
                  const isHovered = hoveredItem?.id === item.id;
                  const pctOfMax = maxValue > 0 ? (val / maxValue) * 100 : 0;

                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredItem(item)}
                      onMouseLeave={() => setHoveredItem(null)}
                      onClick={() => onFilterByItem && onFilterByItem(dimension, item.label)}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition ${
                        isHovered
                          ? 'bg-orange-50/50 border-orange-500 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1.5 text-xs font-mono font-bold">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-black text-slate-400 w-6">#{idx + 1}</span>
                          <span className="font-sans font-black text-slate-900 truncate">{item.label}</span>
                          {item.subLabel && (
                            <span className="text-[10px] text-slate-400 font-normal hidden sm:inline">
                              ({item.subLabel})
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                          <span className="text-slate-500 font-normal">
                            {item.trips} trips
                          </span>
                          <span className="font-black text-slate-900">
                            {val.toLocaleString()} {metricUnit}
                          </span>
                          <span className="font-black text-[#F97316] w-12 text-right">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>

                      {/* Bar Fill */}
                      <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pctOfMax}%`,
                            backgroundColor: item.color
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* HOVER TOOLTIP CARD HUD */}
        {hoveredItem && (
          <div className="p-3.5 bg-slate-900 text-white rounded-xl border-2 border-slate-950 flex flex-wrap items-center justify-between gap-4 shadow-lg">
            <div>
              <span className="text-[10px] font-black uppercase text-orange-400 font-mono">Inspect cluster details:</span>
              <h4 className="text-sm font-black uppercase text-white font-mono">{hoveredItem.label}</h4>
              <p className="text-[11px] text-slate-400">
                {hoveredItem.subLabel || 'Cluster'} &bull; {hoveredItem.trips} verified trips
              </p>
            </div>
            <div className="flex items-center gap-6 font-mono text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Net Payload</span>
                <span className="font-black text-orange-400 text-base">{hoveredItem.netWeightMT.toLocaleString()} MT</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Avg Load</span>
                <span className="font-black text-white">{hoveredItem.avgPayloadKg.toLocaleString()} kg</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Min / Max Load</span>
                <span className="font-bold text-slate-300">{hoveredItem.minPayloadKg.toLocaleString()} - {hoveredItem.maxPayloadKg.toLocaleString()} kg</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Volume Share</span>
                <span className="font-black text-emerald-400 text-base">{hoveredItem.percentage}%</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* RANKED DATA SUMMARY TABLE                                                 */}
      {/* ========================================================================= */}
      <div className="bento-card bg-white overflow-hidden space-y-0">
        <div className="bg-slate-100 px-5 py-3 border-b-2 border-slate-950 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase font-mono tracking-wider text-slate-900 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#F97316]" />
            Ranked Summary Table & Tonnage Breakdown ({dimension.toUpperCase()})
          </h3>
          <span className="text-xs text-slate-500 font-mono font-bold">
            Showing {displayedItems.length} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">{dimension.toUpperCase()} CLUSTER</th>
                <th className="py-3 px-4 text-right">TOTAL TRIPS</th>
                <th className="py-3 px-4 text-right">NET PAYLOAD (MT)</th>
                <th className="py-3 px-4 text-right">GROSS (MT)</th>
                <th className="py-3 px-4 text-right">TARE (MT)</th>
                <th className="py-3 px-4 text-right">AVG LOAD (KG)</th>
                <th className="py-3 px-4 text-right">VOLUME SHARE</th>
                <th className="py-3 px-4 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
              {displayedItems.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-400">#{idx + 1}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <div>
                        <div className="font-sans font-bold text-slate-900 text-xs">{item.label}</div>
                        {item.subLabel && <span className="text-[10px] text-slate-400 font-mono">{item.subLabel}</span>}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-800">
                    {item.trips.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-black text-[#F97316]">
                    {item.netWeightMT.toLocaleString()} MT
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-600">
                    {item.grossWeightMT.toLocaleString()} MT
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-600">
                    {item.tareWeightMT.toLocaleString()} MT
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-blue-600">
                    {item.avgPayloadKg.toLocaleString()} kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-black text-slate-900">
                    {item.percentage}%
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => onFilterByItem && onFilterByItem(dimension, item.label)}
                      className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[10px] font-black uppercase font-mono text-slate-700 shadow-sm"
                      title="Filter ledger to this item"
                    >
                      Filter
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
