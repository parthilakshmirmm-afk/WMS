import fs from 'fs';
import path from 'path';
import { DB } from './db.js';
import { 
  WeighmentTransaction, 
  EmailSettings, 
  EmailDispatchLog, 
  DEFAULT_EMAIL_SETTINGS,
  SystemSettings
} from '../src/types.js';
import { generateSimulatedSnapshotSvg } from './cctv.js';

// Resilient dynamic loader for nodemailer (avoids server crash if node_modules lacks nodemailer on local machines)
let cachedNodemailer: any = null;
async function getNodemailer(): Promise<any> {
  if (cachedNodemailer) return cachedNodemailer;
  try {
    const mod = await import('nodemailer');
    cachedNodemailer = mod.default || mod;
    return cachedNodemailer;
  } catch {
    return null;
  }
}

// Resilient dynamic loader for sharp (for SVG to PNG/JPEG rasterization and image processing)
let cachedSharp: any = null;
async function getSharp(): Promise<any> {
  if (cachedSharp) return cachedSharp;
  try {
    const mod = await import('sharp');
    cachedSharp = mod.default || mod;
    return cachedSharp;
  } catch {
    return null;
  }
}

/**
 * Resiliently resolve an image path / URL from disk or data URI into a Buffer with mimeType and filename.
 * Automatically rasterizes SVG logos to PNG using sharp for universal email client rendering.
 */
export async function resolveImageToBuffer(imagePath?: string): Promise<{ buffer: Buffer; mimeType: string; filename: string } | null> {
  if (!imagePath || typeof imagePath !== 'string') return null;

  try {
    const cleanPath = imagePath.trim();

    // 1. Data URI
    if (cleanPath.startsWith('data:')) {
      const commaIdx = cleanPath.indexOf(',');
      if (commaIdx > -1) {
        const meta = cleanPath.slice(0, commaIdx);
        const base64Data = cleanPath.slice(commaIdx + 1);
        const mimeMatch = meta.match(/data:(.*?);/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const buffer = Buffer.from(base64Data, 'base64');
        return { buffer, mimeType, filename: `snapshot_${Date.now()}.${mimeType.includes('png') ? 'png' : 'jpg'}` };
      }
    }

    let resolvedFilePath = '';

    // 2. Uploaded files: /api/uploads/xxx
    if (cleanPath.startsWith('/api/uploads/')) {
      resolvedFilePath = path.join(process.cwd(), 'data', 'uploads', cleanPath.replace('/api/uploads/', ''));
    } 
    // 3. CCTV Captures: /api/captures/xxx
    else if (cleanPath.startsWith('/api/captures/')) {
      resolvedFilePath = path.join(process.cwd(), 'data', 'captures', cleanPath.replace('/api/captures/', ''));
    }
    // 4. Mock CCTV assets: /assets/mocks/xxx
    else if (cleanPath.startsWith('/assets/mocks/')) {
      resolvedFilePath = path.join(process.cwd(), 'public', 'assets', 'mocks', cleanPath.replace('/assets/mocks/', ''));
    }
    // 5. Root public assets: e.g. /logo1.svg
    else if (cleanPath.startsWith('/')) {
      const publicPath = path.join(process.cwd(), 'public', cleanPath.slice(1));
      if (fs.existsSync(publicPath)) {
        resolvedFilePath = publicPath;
      } else {
        const directPath = path.join(process.cwd(), cleanPath.slice(1));
        if (fs.existsSync(directPath)) {
          resolvedFilePath = directPath;
        }
      }
    } else {
      resolvedFilePath = path.resolve(process.cwd(), cleanPath);
    }

    if (!resolvedFilePath || !fs.existsSync(resolvedFilePath)) {
      return null;
    }

    const ext = path.extname(resolvedFilePath).toLowerCase();
    const rawBuffer = fs.readFileSync(resolvedFilePath);

    // If SVG logo/image, convert to crisp high-res PNG for email client reliability
    if (ext === '.svg') {
      const sharp = await getSharp();
      if (sharp) {
        try {
          const pngBuffer = await sharp(rawBuffer).png({ quality: 90 }).toBuffer();
          return {
            buffer: pngBuffer,
            mimeType: 'image/png',
            filename: `${path.basename(resolvedFilePath, ext)}.png`
          };
        } catch {
          // fallback to raw svg if conversion failed
        }
      }
      return {
        buffer: rawBuffer,
        mimeType: 'image/svg+xml',
        filename: path.basename(resolvedFilePath)
      };
    }

    const mimeType = ext === '.png' ? 'image/png' :
                     ext === '.webp' ? 'image/webp' :
                     ext === '.gif' ? 'image/gif' : 'image/jpeg';

    return {
      buffer: rawBuffer,
      mimeType,
      filename: path.basename(resolvedFilePath)
    };
  } catch (err) {
    console.warn(`[EmailService] Failed resolving image "${imagePath}":`, err);
    return null;
  }
}

/**
 * Parse raw SMTP errors and translate cryptic error codes (such as Google 534 InvalidSecondFactor)
 * into clear, actionable guidance.
 */
export function formatSmtpErrorMessage(rawMsg: string): { 
  userFriendly: string; 
  isGoogleAppPasswordRequired: boolean;
  helpLink?: string;
} {
  const isGoogle = /534|5\.7\.9|InvalidSecondFactor|Application-specific password required/i.test(rawMsg);
  if (isGoogle) {
    return {
      userFriendly: 'Gmail / Google Workspace requires a 16-character "App Password" instead of your regular Gmail login password because 2-Step Verification is active on your Google account. Please visit https://myaccount.google.com/apppasswords to create a 16-character App Password for "Weighbridge", then paste it into the SMTP Password field.',
      isGoogleAppPasswordRequired: true,
      helpLink: 'https://myaccount.google.com/apppasswords'
    };
  }

  const isAuthFailed = /535|5\.7\.8|authentication failed|bad credentials|username and password not accepted/i.test(rawMsg);
  if (isAuthFailed) {
    return {
      userFriendly: 'SMTP Authentication Failed (535): Incorrect username or password. If using Gmail, Yahoo, or Outlook with two-factor authentication, generate and use an App-Specific Password.',
      isGoogleAppPasswordRequired: false
    };
  }

  const isTimeout = /ETIMEDOUT|ESOCKETTIMEDOUT|timeout/i.test(rawMsg);
  if (isTimeout) {
    return {
      userFriendly: 'SMTP Connection Timed Out: The mail host did not respond. Check your SMTP host address, port (typically 587 for STARTTLS or 465 for SSL), and ensure your network allows outbound SMTP traffic.',
      isGoogleAppPasswordRequired: false
    };
  }

  return {
    userFriendly: rawMsg,
    isGoogleAppPasswordRequired: false
  };
}

/**
 * Format date nicely for email display
 */
function formatDateTime(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  } catch {
    return isoString;
  }
}

/**
 * Clean & split recipient emails from a comma, semicolon, or space-delimited string
 */
export function parseEmailList(input?: string): string[] {
  if (!input) return [];
  return input
    .split(/[,;\s]+/)
    .map(e => e.trim().toLowerCase())
    .filter(e => e.length > 3 && e.includes('@') && e.includes('.'));
}

/**
 * Resolve recipients for a transaction
 */
export function resolveDocketRecipients(
  tx: WeighmentTransaction, 
  overrideRecipients?: string[], 
  includeCompanyEmailOverride?: boolean
): { recipients: string[]; companyEmail?: string; companyName?: string } {
  const settings = DB.getSystemSettings();
  const emailSettings = settings.emailSettings || DEFAULT_EMAIL_SETTINGS;
  const recipientSet = new Set<string>();

  // If specific recipients were provided manually
  if (overrideRecipients && overrideRecipients.length > 0) {
    overrideRecipients.forEach(r => {
      parseEmailList(r).forEach(e => recipientSet.add(e));
    });
  } else {
    // Default system recipient(s)
    parseEmailList(emailSettings.defaultEmail).forEach(e => recipientSet.add(e));
  }

  // Check company master email
  const shouldIncludeCompany = includeCompanyEmailOverride !== undefined 
    ? includeCompanyEmailOverride 
    : (emailSettings.sendToCompanyEmail ?? true);

  let companyEmail: string | undefined;
  let companyName: string | undefined;

  const targetName = (tx.customerName || tx.supplierName || '').trim().toLowerCase();
  if (targetName) {
    const customers = DB.getCustomers();
    const found = customers.find(c => 
      c.customerName.trim().toLowerCase() === targetName ||
      (c.customerCode && c.customerCode.trim().toLowerCase() === targetName)
    );
    if (found) {
      companyName = found.customerName;
      if (found.email && found.email.trim()) {
        companyEmail = found.email.trim().toLowerCase();
        if (shouldIncludeCompany && companyEmail.includes('@')) {
          recipientSet.add(companyEmail);
        }
      }
    }
  }

  return {
    recipients: Array.from(recipientSet),
    companyEmail,
    companyName
  };
}

export interface DocketHtmlOptions {
  customMessage?: string;
  logoUrlOrCid?: string;
  entryImageUrlOrCid?: string;
  exitImageUrlOrCid?: string;
  includeCctvImages?: boolean;
}

/**
 * Generate a responsive HTML weighment ticket docket with Logo & CCTV Snapshot support
 */
export function generateDocketHtml(
  tx: WeighmentTransaction, 
  customMessageOrOptions?: string | DocketHtmlOptions
): string {
  const options: DocketHtmlOptions = typeof customMessageOrOptions === 'string'
    ? { customMessage: customMessageOrOptions, includeCctvImages: true }
    : { includeCctvImages: true, ...(customMessageOrOptions || {}) };

  const customMessage = options.customMessage;
  const settings = DB.getSystemSettings();
  const companyName = settings.companyName || 'DG Cement & Minerals Corp';
  const weighbridgeName = settings.weighbridgeName || 'Weighbridge Gate No. 1';
  const ticketTitle = settings.ticketTitle || 'Weighment Certificate';

  const grossWeight = tx.firstWeight && tx.secondWeight ? Math.max(tx.firstWeight, tx.secondWeight) : tx.firstWeight;
  const tareWeight = tx.firstWeight && tx.secondWeight ? Math.min(tx.firstWeight, tx.secondWeight) : (tx.secondWeight || (tx.firstWeight - (tx.netWeight || 0)));
  const netWeight = tx.netWeight !== undefined ? tx.netWeight : Math.abs((tx.firstWeight || 0) - (tx.secondWeight || 0));

  // Determine logo source
  const showLogo = settings.showLogo !== false;
  const logoSrc = options.logoUrlOrCid || (showLogo ? (settings.logoUrl || '') : '');

  // Determine CCTV snapshots
  const includeCctv = options.includeCctvImages !== false;
  const entryImgSrc = includeCctv ? (options.entryImageUrlOrCid || tx.entryImagePath) : undefined;
  const exitImgSrc = includeCctv ? (options.exitImageUrlOrCid || tx.exitImagePath) : undefined;
  const hasCctvSnapshots = Boolean(entryImgSrc || exitImgSrc);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${ticketTitle} - ${tx.transactionNo}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 24px;
      background-color: #f1f5f9;
      color: #0f172a;
    }
    .wrapper {
      max-width: 650px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #0f172a;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 6px 6px 0px #0f172a;
    }
    .header {
      background-color: #0f172a;
      color: #ffffff;
      padding: 22px 26px;
      border-bottom: 3px solid #f97316;
    }
    .header-table {
      width: 100%;
      border-collapse: collapse;
    }
    .header-table td {
      vertical-align: middle;
    }
    .header h1 {
      margin: 0 0 4px 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: #ffffff;
      text-transform: uppercase;
    }
    .header .sub {
      font-size: 12px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-family: monospace;
    }
    .header-logo {
      max-height: ${settings.logoHeight || 55}px;
      max-width: 160px;
      object-fit: contain;
      display: inline-block;
    }
    .badge-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background-color: #f8fafc;
      padding: 14px 28px;
      border-bottom: 1px solid #e2e8f0;
    }
    .docket-no {
      font-family: monospace;
      font-size: 16px;
      font-weight: 900;
      color: #0f172a;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 10px;
      background-color: #ecfdf5;
      color: #065f46;
      border: 1.5px solid #10b981;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .content {
      padding: 24px 28px;
    }
    .message-box {
      background-color: #fffbeb;
      border-left: 4px solid #f59e0b;
      padding: 12px 16px;
      margin-bottom: 20px;
      border-radius: 4px;
      font-size: 13px;
      color: #78350f;
    }
    .grid {
      display: table;
      width: 100%;
      margin-bottom: 20px;
      border-collapse: collapse;
    }
    .row {
      display: table-row;
    }
    .cell {
      display: table-cell;
      padding: 8px 12px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 13px;
      vertical-align: top;
    }
    .label {
      width: 35%;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.5px;
    }
    .val {
      font-weight: 800;
      color: #0f172a;
    }
    .highlight-val {
      font-family: monospace;
      font-size: 15px;
      font-weight: 900;
      color: #f97316;
    }
    .weights-table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0 16px 0;
      border: 2px solid #0f172a;
      border-radius: 8px;
      overflow: hidden;
    }
    .weights-table th {
      background-color: #0f172a;
      color: #ffffff;
      padding: 10px 14px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-align: left;
    }
    .weights-table td {
      padding: 12px 14px;
      border-top: 1px solid #e2e8f0;
      font-size: 13px;
      font-weight: 700;
    }
    .weights-table .net-row {
      background-color: #f0fdf4;
      border-top: 2px solid #0f172a;
    }
    .weights-table .net-row td {
      font-size: 16px;
      font-weight: 900;
      color: #166534;
    }
    .cctv-panel {
      margin: 20px 0 16px 0;
      border: 2px solid #0f172a;
      border-radius: 8px;
      overflow: hidden;
      background-color: #020617;
    }
    .cctv-header {
      background-color: #0f172a;
      color: #ffffff;
      padding: 9px 14px;
      border-bottom: 2px solid #f97316;
      font-family: monospace;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .cctv-table {
      width: 100%;
      border-collapse: collapse;
      background: #020617;
    }
    .cctv-card {
      padding: 12px;
      vertical-align: top;
    }
    .cctv-tag {
      display: inline-block;
      font-family: monospace;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .cctv-tag-in {
      background-color: #14532d;
      color: #bbf7d0;
      border: 1px solid #22c55e;
    }
    .cctv-tag-out {
      background-color: #713f12;
      color: #fef08a;
      border: 1px solid #eab308;
    }
    .cctv-img-frame {
      margin-top: 8px;
      border-radius: 6px;
      overflow: hidden;
      border: 1.5px solid #334155;
      background-color: #000000;
      text-align: center;
    }
    .cctv-img-frame img {
      width: 100%;
      max-height: 200px;
      object-fit: cover;
      display: block;
    }
    .footer {
      background-color: #f8fafc;
      padding: 18px 28px;
      border-top: 2px solid #0f172a;
      font-size: 11px;
      color: #64748b;
      line-height: 1.5;
    }
    .footer-note {
      margin-top: 6px;
      font-family: monospace;
      font-size: 10px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <table class="header-table">
        <tr>
          ${logoSrc ? `
          <td style="width: 120px; padding-right: 18px; text-align: left;">
            <img src="${logoSrc}" alt="${companyName} Logo" class="header-logo" />
          </td>
          ` : ''}
          <td>
            <h1>${companyName}</h1>
            <div class="sub">${weighbridgeName} • ${ticketTitle}</div>
          </td>
        </tr>
      </table>
    </div>

    <div class="badge-bar">
      <div>
        <span style="font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: bold; display: block;">Certificate Docket</span>
        <span class="docket-no">#${tx.transactionNo}</span>
      </div>
      <div>
        <span class="status-badge">${tx.status || 'COMPLETED'}</span>
      </div>
    </div>

    <div class="content">
      ${customMessage ? `
        <div class="message-box">
          <strong>Operator Note:</strong> ${customMessage}
        </div>
      ` : ''}

      <div class="grid">
        <div class="row">
          <div class="cell label">Vehicle Registration</div>
          <div class="cell val highlight-val">${tx.vehicleNumber}</div>
        </div>
        <div class="row">
          <div class="cell label">Company / Customer</div>
          <div class="cell val">${tx.customerName || tx.supplierName || 'General Client'}</div>
        </div>
        <div class="row">
          <div class="cell label">Cargo Material</div>
          <div class="cell val">${tx.materialName || 'Standard Load'}</div>
        </div>
        <div class="row">
          <div class="cell label">Transporter</div>
          <div class="cell val">${tx.transporterName || 'Direct Transport'}</div>
        </div>
        <div class="row">
          <div class="cell label">Driver Name</div>
          <div class="cell val">${tx.driverName || '—'}</div>
        </div>
        <div class="row">
          <div class="cell label">Weighing Process</div>
          <div class="cell val">${tx.weighingProcess || tx.processType}</div>
        </div>
        ${tx.source || tx.destination ? `
        <div class="row">
          <div class="cell label">Route</div>
          <div class="cell val">${tx.source || 'Origin'} &rarr; ${tx.destination || 'Destination'}</div>
        </div>
        ` : ''}
        ${tx.remarks ? `
        <div class="row">
          <div class="cell label">Remarks</div>
          <div class="cell val" style="font-weight: 500; color: #475569;">${tx.remarks}</div>
        </div>
        ` : ''}
      </div>

      <!-- Weight Breakdown Table -->
      <table class="weights-table">
        <thead>
          <tr>
            <th>Weighment Stage</th>
            <th>Recorded Timestamp</th>
            <th style="text-align: right;">Weight (kg)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>First Weight (${tx.processType === 'Single' ? 'Live Weight' : 'Gross/Tare'})</td>
            <td style="color: #64748b; font-family: monospace; font-size: 11px;">${formatDateTime(tx.firstWeightTime)}</td>
            <td style="text-align: right; font-family: monospace; font-size: 14px;">${(tx.firstWeight || 0).toLocaleString()} kg</td>
          </tr>
          ${tx.secondWeight !== undefined ? `
          <tr>
            <td>Second Weight (Tare/Gross)</td>
            <td style="color: #64748b; font-family: monospace; font-size: 11px;">${formatDateTime(tx.secondWeightTime)}</td>
            <td style="text-align: right; font-family: monospace; font-size: 14px;">${(tx.secondWeight || 0).toLocaleString()} kg</td>
          </tr>
          ` : ''}
          <tr class="net-row">
            <td><strong>NET CARGO LOAD</strong></td>
            <td style="font-size: 11px; font-weight: normal; color: #166534;">Certified Payload</td>
            <td style="text-align: right; font-family: monospace;">${netWeight.toLocaleString()} KG</td>
          </tr>
        </tbody>
      </table>

      ${hasCctvSnapshots ? `
      <!-- CCTV Verification Panel (First and Second Weights) -->
      <div class="cctv-panel">
        <div class="cctv-header">
          <span style="color: #f97316;">● AUDIT & SECURITY VERIFICATION: SCALE CCTV SNAPSHOTS</span>
          <span style="font-size: 10px; color: #94a3b8;">SECURITY CERTIFIED</span>
        </div>
        <table class="cctv-table">
          <tr>
            ${entryImgSrc ? `
            <td class="cctv-card" style="width: ${exitImgSrc ? '50%' : '100%'}; ${exitImgSrc ? 'border-right: 1px solid #1e293b;' : ''}">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                <span class="cctv-tag cctv-tag-in">1st Weight (Scale-In)</span>
                <span style="color: #94a3b8; font-family: monospace; font-size: 10px;">${formatDateTime(tx.firstWeightTime)}</span>
              </div>
              <div class="cctv-img-frame">
                <img src="${entryImgSrc}" alt="First Weight CCTV Snapshot" />
              </div>
              <div style="margin-top: 6px; font-family: monospace; font-size: 11px; color: #cbd5e1; display: flex; justify-content: space-between;">
                <span style="color: #94a3b8;">Weight:</span>
                <strong style="color: #4ade80;">${(tx.firstWeight || 0).toLocaleString()} kg</strong>
              </div>
            </td>
            ` : ''}

            ${exitImgSrc ? `
            <td class="cctv-card" style="width: ${entryImgSrc ? '50%' : '100%'};">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                <span class="cctv-tag cctv-tag-out">2nd Weight (Scale-Out)</span>
                <span style="color: #94a3b8; font-family: monospace; font-size: 10px;">${formatDateTime(tx.secondWeightTime)}</span>
              </div>
              <div class="cctv-img-frame">
                <img src="${exitImgSrc}" alt="Second Weight CCTV Snapshot" />
              </div>
              <div style="margin-top: 6px; font-family: monospace; font-size: 11px; color: #cbd5e1; display: flex; justify-content: space-between;">
                <span style="color: #94a3b8;">Weight:</span>
                <strong style="color: #facc15;">${(tx.secondWeight || 0).toLocaleString()} kg</strong>
              </div>
            </td>
            ` : ''}
          </tr>
        </table>
      </div>
      ` : ''}
    </div>

    <div class="footer">
      <div><strong>Scale Operator:</strong> ${tx.operatorName || 'Authorized Scale Operator'}</div>
      <div>${settings.ticketFooter || 'This is a computer-generated weighment certificate securely verified by the Weighbridge Management System.'}</div>
      <div class="footer-note">Dispatched via Automated Weighbridge Dispatch Service • Timestamp: ${formatDateTime(new Date().toISOString())}</div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate formatted WhatsApp message text for Weighment Docket
 * EXCLUDES first and second CCTV images as requested for fast text delivery.
 */
export function generateDocketWhatsAppText(
  tx: WeighmentTransaction, 
  customMessage?: string,
  settingsParam?: SystemSettings
): string {
  const settings = settingsParam || DB.getSystemSettings();
  const companyName = (settings.companyName || 'DG Cement & Minerals Corp').toUpperCase();
  const weighbridgeName = settings.weighbridgeName || 'Weighbridge Gate No. 1';
  const ticketTitle = (settings.ticketTitle || 'Weighment Certificate Docket').toUpperCase();
  
  const netWeight = tx.netWeight !== undefined ? tx.netWeight : Math.abs((tx.firstWeight || 0) - (tx.secondWeight || 0));
  const netWeightMT = (netWeight / 1000).toFixed(2);

  const lines: (string | null)[] = [
    `⚖️ *${companyName}*`,
    `📍 _${weighbridgeName}_`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📋 *${ticketTitle}*`,
    `🔢 *Docket No:* #${tx.transactionNo}`,
    `🚛 *Vehicle Reg:* *${tx.vehicleNumber}*`,
    `🏢 *Client / Customer:* ${tx.customerName || tx.supplierName || 'General Client'}`,
    `📦 *Material / Cargo:* ${tx.materialName || 'Standard Load'}`,
    tx.transporterName ? `🚚 *Transporter:* ${tx.transporterName}` : null,
    tx.driverName ? `👤 *Driver:* ${tx.driverName}` : null,
    `🔄 *Process:* ${tx.weighingProcess || tx.processType || 'Standard'}`,
    (tx.source || tx.destination) ? `🛣️ *Route:* ${tx.source || 'Origin'} ➔ ${tx.destination || 'Destination'}` : null,
    ``,
    `⚖️ *WEIGHT CERTIFICATION:*`,
    `├ 1️⃣ *First Weight:* ${(tx.firstWeight || 0).toLocaleString()} kg (${formatDateTime(tx.firstWeightTime)})`,
    tx.secondWeight !== undefined ? `├ 2️⃣ *Second Weight:* ${(tx.secondWeight || 0).toLocaleString()} kg (${formatDateTime(tx.secondWeightTime)})` : null,
    `└ 🏆 *CERTIFIED NET LOAD:* *${netWeight.toLocaleString()} KG* (*${netWeightMT} MT*)`,
    ``,
    tx.remarks ? `💬 *Remarks:* ${tx.remarks}` : null,
    customMessage ? `📝 *Operator Note:* ${customMessage}` : null,
    `👮 *Scale Operator:* ${tx.operatorName || 'Authorized Operator'}`,
    `🕒 *Dispatched:* ${formatDateTime(new Date().toISOString())}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━`,
    `_Computer-generated weighment certificate verified by Weighbridge System._`
  ];

  return lines.filter(line => line !== null).join('\n');
}

/**
 * Generate plain text alternative
 */
export function generateDocketText(tx: WeighmentTransaction, customMessage?: string): string {
  const settings = DB.getSystemSettings();
  const companyName = settings.companyName || 'DG Cement & Minerals Corp';
  const weighbridgeName = settings.weighbridgeName || 'Weighbridge Gate No. 1';
  const netWeight = tx.netWeight !== undefined ? tx.netWeight : Math.abs((tx.firstWeight || 0) - (tx.secondWeight || 0));

  return `
==================================================
${companyName.toUpperCase()}
${weighbridgeName} - WEIGHMENT CERTIFICATE DOCKET
==================================================
Docket No: ${tx.transactionNo}
Status:    ${tx.status || 'COMPLETED'}
Date/Time: ${formatDateTime(tx.secondWeightTime || tx.firstWeightTime)}

VEHICLE & CARGO DETAILS:
--------------------------------------------------
Vehicle Number:   ${tx.vehicleNumber}
Company/Customer: ${tx.customerName || tx.supplierName || 'General Client'}
Material Cargo:   ${tx.materialName || 'Standard Load'}
Transporter:      ${tx.transporterName || 'Direct'}
Driver Name:      ${tx.driverName || '—'}
Weighing Process: ${tx.weighingProcess || tx.processType}
Route:            ${tx.source || 'Origin'} -> ${tx.destination || 'Destination'}
Remarks:          ${tx.remarks || 'None'}
${customMessage ? `Operator Note:    ${customMessage}\n` : ''}

WEIGHT BREAKDOWN:
--------------------------------------------------
First Weight:     ${(tx.firstWeight || 0).toLocaleString()} kg (${formatDateTime(tx.firstWeightTime)})
${tx.secondWeight !== undefined ? `Second Weight:    ${(tx.secondWeight || 0).toLocaleString()} kg (${formatDateTime(tx.secondWeightTime)})\n` : ''}--------------------------------------------------
CERTIFIED NET:    ${netWeight.toLocaleString()} KG (${(netWeight / 1000).toFixed(2)} MT)
==================================================
Scale Operator:   ${tx.operatorName || 'Authorized Operator'}
Security Notice:  Computer-generated certificate verified by Weighbridge Management System.
  `.trim();
}

/**
 * Send Transaction Email Docket
 */
export async function sendTransactionDocketEmail(params: {
  transaction: WeighmentTransaction;
  recipients?: string[];
  includeCompanyEmail?: boolean;
  customMessage?: string;
  dispatchType: 'automatic' | 'manual';
  operatorName?: string;
}): Promise<{
  success: boolean;
  message: string;
  recipients: string[];
  status: 'sent' | 'simulated' | 'failed';
  error?: string;
  log: EmailDispatchLog;
}> {
  const { transaction, recipients: customRecipients, includeCompanyEmail, customMessage, dispatchType, operatorName } = params;
  const settings = DB.getSystemSettings();
  const emailSettings: EmailSettings = settings.emailSettings || DEFAULT_EMAIL_SETTINGS;

  // Resolve target recipients
  const resolved = resolveDocketRecipients(transaction, customRecipients, includeCompanyEmail);
  const targetRecipients = resolved.recipients;

  if (targetRecipients.length === 0) {
    const errorMsg = 'No recipient email addresses found. Please configure a default email in Email Settings or enter a recipient address.';
    const failLog: EmailDispatchLog = {
      id: `elog_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toISOString(),
      transactionNo: transaction.transactionNo,
      recipients: [],
      subject: `Weighment Docket #${transaction.transactionNo} - ${transaction.vehicleNumber}`,
      status: 'failed',
      dispatchType,
      errorDetails: errorMsg,
      operatorName: operatorName || transaction.operatorName,
      vehicleNumber: transaction.vehicleNumber,
      companyName: resolved.companyName,
      companyEmail: resolved.companyEmail
    };
    DB.addEmailLog(failLog);
    return {
      success: false,
      message: errorMsg,
      recipients: [],
      status: 'failed',
      error: errorMsg,
      log: failLog
    };
  }

  // Check if email sending is enabled
  if (!emailSettings.enabled && dispatchType === 'automatic') {
    const skipLog: EmailDispatchLog = {
      id: `elog_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toISOString(),
      transactionNo: transaction.transactionNo,
      recipients: targetRecipients,
      subject: `Weighment Docket #${transaction.transactionNo} - ${transaction.vehicleNumber}`,
      status: 'simulated',
      dispatchType,
      errorDetails: 'Email sending is disabled in Email Settings. Skipped automatic dispatch.',
      operatorName: operatorName || transaction.operatorName,
      vehicleNumber: transaction.vehicleNumber,
      companyName: resolved.companyName,
      companyEmail: resolved.companyEmail
    };
    return {
      success: true,
      message: 'Automatic email dispatch is disabled in Email Settings.',
      recipients: targetRecipients,
      status: 'simulated',
      log: skipLog
    };
  }

  const subject = emailSettings.subjectTemplate
    ? emailSettings.subjectTemplate
        .replace('{transactionNo}', transaction.transactionNo)
        .replace('{vehicleNumber}', transaction.vehicleNumber)
        .replace('{customerName}', transaction.customerName || 'Company')
    : `Weighment Certificate Docket #${transaction.transactionNo} - ${transaction.vehicleNumber} (${(transaction.netWeight || 0).toLocaleString()} kg Net)`;

  // Prepare email attachments (logo and CCTV snapshots) and resolve image sources
  const attachments: any[] = [];
  let logoSrc = '';
  let entrySrc = '';
  let exitSrc = '';

  // 1. Resolve Company Logo
  if (settings.showLogo !== false && settings.logoUrl) {
    const logoRes = await resolveImageToBuffer(settings.logoUrl);
    if (logoRes) {
      const cid = 'companylogo@weighbridge';
      attachments.push({
        filename: logoRes.filename || 'company-logo.png',
        content: logoRes.buffer,
        cid,
        contentType: logoRes.mimeType
      });
      // In live SMTP with nodemailer, cid: is best; in simulated or fallback, base64 data URI displays directly
      logoSrc = `cid:${cid}`;
    } else {
      logoSrc = settings.logoUrl;
    }
  }

  // 2. Resolve 1st Weight CCTV Snapshot (Scale-In)
  if (transaction.entryImagePath) {
    const entryRes = await resolveImageToBuffer(transaction.entryImagePath);
    if (entryRes) {
      const cid = 'entrycctv@weighbridge';
      attachments.push({
        filename: entryRes.filename || 'entry-cctv.jpg',
        content: entryRes.buffer,
        cid,
        contentType: entryRes.mimeType
      });
      entrySrc = `cid:${cid}`;
    } else {
      entrySrc = transaction.entryImagePath;
    }
  }

  // 3. Resolve 2nd Weight CCTV Snapshot (Scale-Out)
  if (transaction.exitImagePath) {
    const exitRes = await resolveImageToBuffer(transaction.exitImagePath);
    if (exitRes) {
      const cid = 'exitcctv@weighbridge';
      attachments.push({
        filename: exitRes.filename || 'exit-cctv.jpg',
        content: exitRes.buffer,
        cid,
        contentType: exitRes.mimeType
      });
      exitSrc = `cid:${cid}`;
    } else {
      exitSrc = transaction.exitImagePath;
    }
  }

  const htmlContent = generateDocketHtml(transaction, {
    customMessage,
    logoUrlOrCid: logoSrc,
    entryImageUrlOrCid: entrySrc,
    exitImageUrlOrCid: exitSrc,
    includeCctvImages: true
  });
  const textContent = generateDocketText(transaction, customMessage);

  // Check if SMTP is configured with real credentials
  const hasSmtpCreds = Boolean(
    emailSettings.smtpHost && 
    emailSettings.smtpHost !== 'localhost' &&
    emailSettings.smtpUser &&
    emailSettings.smtpPassword
  );

  let dispatchStatus: 'sent' | 'simulated' | 'failed' = 'sent';
  let statusMessage = '';
  let errorMessage: string | undefined;

  if (hasSmtpCreds) {
    const nodemailer = await getNodemailer();
    if (!nodemailer) {
      dispatchStatus = 'simulated';
      statusMessage = `Email simulated for ${targetRecipients.join(', ')}. (Notice: 'nodemailer' package not found in node_modules; run 'npm install' to enable live SMTP delivery).`;
      console.warn(`[EmailService] 'nodemailer' not found. Simulating dispatch for #${transaction.transactionNo}`);
    } else {
      try {
        const transporter = nodemailer.createTransport({
          host: emailSettings.smtpHost,
          port: emailSettings.smtpPort || 587,
          secure: emailSettings.smtpSecure ?? false,
          auth: {
            user: emailSettings.smtpUser,
            pass: emailSettings.smtpPassword
          },
          connectionTimeout: 8000,
          greetingTimeout: 8000
        });

        const sender = `"${emailSettings.senderName || 'Weighbridge Automated Dispatch'}" <${emailSettings.senderEmail || emailSettings.smtpUser}>`;

        await transporter.sendMail({
          from: sender,
          to: targetRecipients.join(', '),
          subject,
          text: textContent,
          html: htmlContent,
          attachments: attachments.length > 0 ? attachments : undefined
        });

        dispatchStatus = 'sent';
        statusMessage = `Email successfully dispatched via SMTP (${emailSettings.smtpHost}) to ${targetRecipients.join(', ')}`;
        console.log(`[EmailService] Live email dispatched for ticket #${transaction.transactionNo} to ${targetRecipients.join(', ')}`);
      } catch (sendErr: any) {
        console.warn(`[EmailService] SMTP transmission failed:`, sendErr.message);
        const formatted = formatSmtpErrorMessage(sendErr.message);
        dispatchStatus = 'failed';
        errorMessage = formatted.userFriendly;
        statusMessage = `SMTP Transmission Error: ${formatted.userFriendly}`;
      }
    }
  } else {
    // Simulated delivery (e.g. preview environment or SMTP credentials not configured yet)
    dispatchStatus = 'simulated';
    statusMessage = `Email prepared & simulated successfully for ${targetRecipients.join(', ')} (SMTP password not configured in Email Settings). Ready for delivery.`;
    console.log(`[EmailService] Simulated dispatch for ticket #${transaction.transactionNo} to ${targetRecipients.join(', ')}`);
  }

  const emailLog: EmailDispatchLog = {
    id: `elog_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    transactionNo: transaction.transactionNo,
    recipients: targetRecipients,
    subject,
    status: dispatchStatus,
    dispatchType,
    errorDetails: errorMessage,
    operatorName: operatorName || transaction.operatorName,
    vehicleNumber: transaction.vehicleNumber,
    companyName: resolved.companyName,
    companyEmail: resolved.companyEmail
  };

  DB.addEmailLog(emailLog);

  // Also log into Audit Trail for complete operational traceability
  if (dispatchStatus === 'sent' || dispatchStatus === 'simulated') {
    const op = operatorName || transaction.operatorName || 'System';
    const opRole = (op.toLowerCase() === 'admin') ? 'Admin' : 'Operator';
    DB.logAction(
      op,
      opRole,
      dispatchType === 'automatic' ? 'Auto-Email Docket' : 'Manual Email Docket',
      'Email',
      `${dispatchType === 'automatic' ? 'Automatically dispatched' : 'Operator sent'} weighment certificate #${transaction.transactionNo} to ${targetRecipients.join(', ')} [Status: ${dispatchStatus.toUpperCase()}]`
    );
  } else {
    DB.logError({
      action: 'Email Dispatch Failure',
      module: 'Email',
      errorCode: 'ERR_SMTP_DISPATCH_FAILED',
      errorReason: errorMessage || 'Failed to deliver email through configured SMTP gateway.',
      details: `Failed sending docket #${transaction.transactionNo} to recipients: ${targetRecipients.join(', ')}.`,
      resolution: 'Verify SMTP host, port, credentials, and firewall connectivity in Settings > Email.',
      endpoint: 'POST /api/transactions/:id/send-email',
      level: 'error'
    });
  }

  return {
    success: dispatchStatus !== 'failed',
    message: statusMessage,
    recipients: targetRecipients,
    status: dispatchStatus,
    error: errorMessage,
    log: emailLog
  };
}

/**
 * Send Report Summary Email
 */
export async function sendReportSummaryEmail(params: {
  recipients?: string[];
  reportType: string;
  dateRange?: string;
  summaryText: string;
  transactionsCount: number;
  operatorName?: string;
}): Promise<{
  success: boolean;
  message: string;
  recipients: string[];
  status: 'sent' | 'simulated' | 'failed';
  error?: string;
}> {
  const { recipients: customRecipients, reportType, dateRange, summaryText, transactionsCount, operatorName } = params;
  const settings = DB.getSystemSettings();
  const emailSettings = settings.emailSettings || DEFAULT_EMAIL_SETTINGS;

  const targetRecipients = customRecipients && customRecipients.length > 0
    ? customRecipients.flatMap(r => parseEmailList(r))
    : parseEmailList(emailSettings.defaultEmail);

  if (targetRecipients.length === 0) {
    return {
      success: false,
      message: 'No recipient email specified and default email is empty in settings.',
      recipients: [],
      status: 'failed',
      error: 'Missing recipient'
    };
  }

  const subject = `[Weighbridge Report] ${reportType.toUpperCase()} Summary - ${transactionsCount} Records (${dateRange || 'All Dates'})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: sans-serif; background: #f8fafc; padding: 20px; color: #0f172a; }
    .card { max-width: 600px; margin: 0 auto; background: #fff; border: 2px solid #0f172a; border-radius: 8px; overflow: hidden; box-shadow: 4px 4px 0 #0f172a; }
    .header { background: #0f172a; color: #fff; padding: 18px 24px; border-bottom: 3px solid #f97316; }
    .body { padding: 20px 24px; font-size: 14px; line-height: 1.6; }
    .kpi { display: inline-block; padding: 8px 14px; background: #f1f5f9; border-radius: 6px; margin-right: 8px; font-weight: bold; border: 1px solid #cbd5e1; }
    .pre { background: #0f172a; color: #f8fafc; padding: 14px; border-radius: 6px; font-family: monospace; font-size: 12px; white-space: pre-wrap; margin-top: 16px; }
    .footer { background: #f1f5f9; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h2 style="margin: 0; text-transform: uppercase;">${settings.companyName || 'DG Weighbridge'}</h2>
      <div style="font-size: 12px; color: #94a3b8; font-family: monospace;">Weighbridge Operations Report Summary</div>
    </div>
    <div class="body">
      <div><strong>Report Type:</strong> ${reportType.toUpperCase()}</div>
      <div><strong>Date Filter:</strong> ${dateRange || 'All Time'}</div>
      <div><strong>Generated By:</strong> ${operatorName || 'Authorized Operator'}</div>
      <div style="margin-top: 12px;">
        <span class="kpi">Records: ${transactionsCount}</span>
      </div>
      <div class="pre">${summaryText}</div>
    </div>
    <div class="footer">
      Generated automatically by Weighbridge Dispatch System • ${formatDateTime(new Date().toISOString())}
    </div>
  </div>
</body>
</html>
  `.trim();

  let dispatchStatus: 'sent' | 'simulated' | 'failed' = 'sent';
  let message = '';
  let errorMessage: string | undefined;

  const hasSmtpCreds = Boolean(
    emailSettings.smtpHost && 
    emailSettings.smtpHost !== 'localhost' &&
    emailSettings.smtpUser &&
    emailSettings.smtpPassword
  );

  if (hasSmtpCreds) {
    const nodemailer = await getNodemailer();
    if (!nodemailer) {
      dispatchStatus = 'simulated';
      message = `Report summary simulated for ${targetRecipients.join(', ')} ('nodemailer' package not installed; run 'npm install').`;
    } else {
      try {
        const transporter = nodemailer.createTransport({
          host: emailSettings.smtpHost,
          port: emailSettings.smtpPort || 587,
          secure: emailSettings.smtpSecure ?? false,
          auth: {
            user: emailSettings.smtpUser,
            pass: emailSettings.smtpPassword
          }
        });

        const sender = `"${emailSettings.senderName || 'Weighbridge Report Dispatch'}" <${emailSettings.senderEmail || emailSettings.smtpUser}>`;

        await transporter.sendMail({
          from: sender,
          to: targetRecipients.join(', '),
          subject,
          text: summaryText,
          html
        });

        dispatchStatus = 'sent';
        message = `Report summary dispatched to ${targetRecipients.join(', ')}`;
      } catch (err: any) {
        const formatted = formatSmtpErrorMessage(err.message);
        dispatchStatus = 'failed';
        errorMessage = formatted.userFriendly;
        message = `SMTP error: ${formatted.userFriendly}`;
      }
    }
  } else {
    dispatchStatus = 'simulated';
    message = `Report prepared & simulated for ${targetRecipients.join(', ')} (SMTP password not set in settings).`;
  }

  DB.logAction(
    operatorName || 'Operator',
    'Operator',
    'Email Report Summary',
    'Reports',
    `Emailed ${reportType} report summary (${transactionsCount} records) to ${targetRecipients.join(', ')} [${dispatchStatus.toUpperCase()}]`
  );

  return {
    success: dispatchStatus !== 'failed',
    message,
    recipients: targetRecipients,
    status: dispatchStatus,
    error: errorMessage
  };
}

/**
 * Send Test Email for Admin Configuration Verification
 */
export async function sendTestEmail(
  targetEmail: string, 
  tempConfig?: Partial<EmailSettings>,
  operatorName?: string
): Promise<{
  success: boolean;
  message: string;
  status: 'sent' | 'simulated' | 'failed';
  error?: string;
  rawError?: string;
  isGoogleAppPasswordRequired?: boolean;
  helpLink?: string;
}> {
  const currentSettings = DB.getSystemSettings().emailSettings || DEFAULT_EMAIL_SETTINGS;
  const config = { ...currentSettings, ...tempConfig };

  const recipients = parseEmailList(targetEmail);
  if (recipients.length === 0) {
    return {
      success: false,
      message: 'Invalid test recipient email address.',
      status: 'failed',
      error: 'Invalid email'
    };
  }

  const subject = `[SMTP Test] Weighbridge Automated Dispatch Connection Test`;
  const text = `This is a test notification from the Weighbridge Management System.\nSMTP Host: ${config.smtpHost}\nPort: ${config.smtpPort}\nTimestamp: ${new Date().toISOString()}\nIf you received this, your email configuration is functioning correctly.`;
  const html = `
    <div style="font-family: sans-serif; padding: 20px; border: 2px solid #0f172a; border-radius: 8px; max-width: 500px; background: #ffffff;">
      <h3 style="color: #0f172a; margin-top: 0; border-bottom: 2px solid #f97316; padding-bottom: 8px;">Weighbridge SMTP Connection Test</h3>
      <p style="color: #166534; font-weight: bold;">✔ Connection verified successfully!</p>
      <table style="font-size: 13px; width: 100%; border-collapse: collapse;">
        <tr><td style="font-weight: bold; padding: 4px 0;">SMTP Host:</td><td>${config.smtpHost}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px 0;">Port:</td><td>${config.smtpPort}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px 0;">SSL / TLS:</td><td>${config.smtpSecure ? 'SSL (Port 465)' : 'TLS / STARTTLS'}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px 0;">Sender Address:</td><td>${config.senderEmail || config.smtpUser}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px 0;">Timestamp:</td><td>${new Date().toISOString()}</td></tr>
      </table>
      <p style="font-size: 12px; color: #64748b; margin-top: 16px;">Weighbridge Management System • Automated Test Ping</p>
    </div>
  `;

  const hasSmtpCreds = Boolean(config.smtpHost && config.smtpUser && config.smtpPassword);

  if (hasSmtpCreds) {
    const nodemailer = await getNodemailer();
    if (!nodemailer) {
      return {
        success: false,
        message: "The 'nodemailer' module is not found in your local project's node_modules. Please open your command prompt/terminal in the project folder and run: npm install nodemailer",
        status: 'failed'
      };
    }
    try {
      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort || 587,
        secure: config.smtpSecure ?? false,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPassword
        },
        connectionTimeout: 8000
      });

      // Verify SMTP credentials
      await transporter.verify();

      const sender = `"${config.senderName || 'Weighbridge Test'}" <${config.senderEmail || config.smtpUser}>`;

      await transporter.sendMail({
        from: sender,
        to: recipients.join(', '),
        subject,
        text,
        html
      });

      DB.logAction(operatorName || 'Admin', 'Admin', 'Test SMTP Connection', 'Settings', `Successfully sent SMTP test email to ${recipients.join(', ')} via ${config.smtpHost}`);

      return {
        success: true,
        message: `SMTP connection verified and test email successfully delivered to ${recipients.join(', ')}!`,
        status: 'sent'
      };
    } catch (err: any) {
      const formatted = formatSmtpErrorMessage(err.message);
      DB.logError({
        action: 'SMTP Test Failed',
        module: 'Settings',
        errorCode: formatted.isGoogleAppPasswordRequired ? 'ERR_GOOGLE_APP_PASSWORD_REQUIRED' : 'ERR_SMTP_VERIFICATION_FAILED',
        errorReason: formatted.userFriendly,
        details: `Connection check to host ${config.smtpHost}:${config.smtpPort} failed: ${err.message}`,
        resolution: formatted.isGoogleAppPasswordRequired 
          ? 'Generate a 16-character Google App Password at https://myaccount.google.com/apppasswords and enter it in the SMTP Password field.'
          : 'Check SMTP host address, port, and authentication credentials.',
        level: 'error'
      });

      return {
        success: false,
        message: formatted.userFriendly,
        rawError: err.message,
        isGoogleAppPasswordRequired: formatted.isGoogleAppPasswordRequired,
        helpLink: formatted.helpLink,
        status: 'failed',
        error: formatted.userFriendly
      };
    }
  } else {
    // Simulated test response
    DB.logAction(operatorName || 'Admin', 'Admin', 'Test Email (Simulated)', 'Settings', `Simulated test email sent to ${recipients.join(', ')}`);
    return {
      success: true,
      message: `Test email simulated for ${recipients.join(', ')}. To send live emails over internet, configure a real SMTP host and password.`,
      status: 'simulated'
    };
  }
}
