/**
 * Robust 1-Page Printing Helper for Weighbridge Tickets
 * Prints directly in-place without navigating or opening blank browser tabs.
 * Injects self-contained styles with exact dimensions for 80mm Thermal Rolls
 * and 1-Page A4 Sheets, ensuring what the user sees on screen is exactly what prints.
 */

export function printDocketTicket(htmlContent: string, title: string, isThermal: boolean = false) {
  // 1. Remove any previous temporary print iframe
  const existingFrame = document.getElementById('weighbridge-print-frame');
  if (existingFrame) {
    existingFrame.remove();
  }

  // 2. Create an invisible off-screen iframe attached to the current document
  const iframe = document.createElement('iframe');
  iframe.id = 'weighbridge-print-frame';
  iframe.setAttribute('title', 'Weighbridge Ticket Print Frame');
  iframe.style.position = 'fixed';
  iframe.style.right = '-9999px';
  iframe.style.bottom = '-9999px';
  iframe.style.width = isThermal ? '80mm' : '210mm';
  iframe.style.height = isThermal ? '300mm' : '297mm';
  iframe.style.border = 'none';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-9999';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    // Fallback if browser security denies iframe document access
    window.print();
    return;
  }

  // 3. Self-contained standalone CSS with exact styling rules
  const printStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@500;700&display=swap');

    @page {
      size: ${isThermal ? '80mm auto' : 'A4 portrait'};
      margin: ${isThermal ? '2mm 3mm' : '6mm 8mm'};
    }

    * {
      box-sizing: border-box !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      width: 100% !important;
      font-family: ${isThermal ? "'JetBrains Mono', 'Courier New', monospace" : "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"} !important;
    }

    ${isThermal ? `
      /* ======================================================== */
      /* THERMAL 3" (80MM) RECEIPT STYLING                        */
      /* ======================================================== */
      body {
        width: 76mm !important;
        max-width: 80mm !important;
        margin: 0 auto !important;
        padding: 4px 6px !important;
        font-family: 'JetBrains Mono', 'Courier New', monospace !important;
        font-size: 11px !important;
        line-height: 1.3 !important;
      }
      #print-ticket-content {
        width: 100% !important;
        max-width: 76mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        border: none !important;
        box-shadow: none !important;
        font-family: 'JetBrains Mono', 'Courier New', monospace !important;
      }
      .flex { display: flex !important; }
      .justify-between { justify-content: space-between !important; }
      .items-center { align-items: center !important; }
      .text-center { text-align: center !important; }
      .text-right { text-align: right !important; }
      .font-mono { font-family: 'JetBrains Mono', monospace !important; }
      .font-bold { font-weight: 700 !important; }
      .font-black { font-weight: 900 !important; }
      .uppercase { text-transform: uppercase !important; }
      .border-b { border-bottom-width: 1px !important; }
      .border-t { border-top-width: 1px !important; }
      .border-dashed { border-style: dashed !important; }
      .border-slate-900, .border-black { border-color: #000000 !important; }
      .border-slate-300 { border-color: #cccccc !important; }
      .bg-black { background-color: #000000 !important; color: #ffffff !important; }
      .text-white { color: #ffffff !important; }
      .text-slate-900 { color: #000000 !important; }
      .text-slate-600 { color: #444444 !important; }
      .text-slate-500 { color: #666666 !important; }
      .text-xs { font-size: 12px !important; }
      .text-sm { font-size: 13px !important; }
      .text-base { font-size: 15px !important; }
    ` : `
      /* ======================================================== */
      /* A4 OFFICE SHEET (GUARANTEED 1-PAGE STYLING)              */
      /* ======================================================== */
      body {
        width: 100% !important;
        margin: 0 auto !important;
        padding: 0 !important;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
      }
      .ticket-page-root {
        width: 100% !important;
        max-width: 194mm !important;
        max-height: 275mm !important;
        height: auto !important;
        margin: 0 auto !important;
        padding: 6mm 8mm !important;
        overflow: hidden !important;
        page-break-inside: avoid !important;
        page-break-after: avoid !important;
        page-break-before: avoid !important;
        border: none !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
      }
      img {
        max-width: 100% !important;
        object-fit: cover !important;
        object-position: center !important;
        display: block !important;
      }
      .w-full { width: 100% !important; }
      .h-full { height: 100% !important; }
      .max-w-\[360px\] { max-width: 360px !important; }
      .mx-auto { margin-left: auto !important; margin-right: auto !important; }
      .h-\[160px\] { height: 160px !important; }
      .h-\[145px\] { height: 145px !important; }
      .h-\[190px\] { height: 190px !important; }
      .h-\[110px\] { height: 110px !important; }
      .border-dashed { border-style: dashed !important; }
      .grid { display: grid !important; }
      .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
      .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
      .gap-1 { gap: 4px !important; }
      .gap-2 { gap: 8px !important; }
      .gap-3 { gap: 12px !important; }
      .gap-4 { gap: 16px !important; }
      .gap-6 { gap: 24px !important; }
      .gap-x-4 { column-gap: 16px !important; }
      .gap-x-6 { column-gap: 24px !important; }
      .gap-y-1 { row-gap: 4px !important; }
      .gap-y-1\.5 { row-gap: 6px !important; }
      .flex { display: flex !important; }
      .flex-1 { flex: 1 1 0% !important; }
      .flex-col { flex-direction: column !important; }
      .flex-wrap { flex-wrap: wrap !important; }
      .justify-between { justify-content: space-between !important; }
      .items-center { align-items: center !important; }
      .items-start { align-items: flex-start !important; }
      .items-end { align-items: flex-end !important; }
      .text-center { text-align: center !important; }
      .text-right { text-align: right !important; }
      .font-mono { font-family: 'JetBrains Mono', monospace !important; }
      .font-display { font-family: 'Space Grotesk', sans-serif !important; }
      .font-bold { font-weight: 700 !important; }
      .font-black { font-weight: 900 !important; }
      .uppercase { text-transform: uppercase !important; }
      .rounded { border-radius: 4px !important; }
      .rounded-md { border-radius: 6px !important; }
      .rounded-lg { border-radius: 8px !important; }
      .rounded-xl { border-radius: 12px !important; }
      .rounded-full { border-radius: 9999px !important; }
      .border { border-width: 1px !important; }
      .border-2 { border-width: 2px !important; }
      .border-t { border-top-width: 1px !important; }
      .border-t-2 { border-top-width: 2px !important; }
      .border-b { border-bottom-width: 1px !important; }
      .border-b-2 { border-bottom-width: 2px !important; }
      .border-slate-950, .border-slate-900 { border-color: #0f172a !important; }
      .border-slate-300 { border-color: #cbd5e1 !important; }
      .border-slate-200 { border-color: #e2e8f0 !important; }
      .border-slate-400 { border-color: #94a3b8 !important; }
      .border-emerald-800 { border-color: #065f46 !important; }
      .bg-white { background-color: #ffffff !important; }
      .bg-slate-50, .bg-slate-50\/70, .bg-slate-50\/50 { background-color: #f8fafc !important; }
      .bg-slate-100 { background-color: #f1f5f9 !important; }
      .bg-slate-950, .bg-slate-900 { background-color: #0f172a !important; color: #ffffff !important; }
      .bg-emerald-100 { background-color: #d1fae5 !important; }
      .text-slate-950, .text-slate-900 { color: #0f172a !important; }
      .text-slate-800 { color: #1e293b !important; }
      .text-slate-700 { color: #334155 !important; }
      .text-slate-600 { color: #475569 !important; }
      .text-slate-500 { color: #64748b !important; }
      .text-slate-400 { color: #94a3b8 !important; }
      .text-slate-300 { color: #cbd5e1 !important; }
      .text-emerald-950 { color: #064e3b !important; }
      .text-emerald-700 { color: #047857 !important; }
      .text-emerald-400 { color: #34d399 !important; }
      .text-emerald-300 { color: #6ee7b7 !important; }
      .text-amber-400 { color: #fbbf24 !important; }
      .text-amber-300 { color: #fcd34d !important; }
      .text-\[\#F97316\] { color: #ea580c !important; }
      .text-white { color: #ffffff !important; }
      .shadow-\[1px_1px_0px_\#000\],
      .shadow-\[2px_2px_0px_\#000\],
      .shadow-\[4px_4px_0px_\#000\] {
        box-shadow: none !important;
      }
    `}
  `;

  // 4. Inject clean document into the hidden iframe
  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>${printStyles}</style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `);
  iframeDoc.close();

  // 5. Trigger print cleanly on the hidden iframe
  const executePrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (err) {
      console.warn('Direct iframe print was blocked; falling back to window.print():', err);
      window.print();
    } finally {
      // Clean up the temporary iframe after printing dialog closes
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          iframe.remove();
        }
      }, 3000);
    }
  };

  // 6. Ensure all images inside the iframe are loaded before printing
  const images = Array.from(iframeDoc.images || []);
  if (images.length === 0) {
    setTimeout(executePrint, 150);
  } else {
    let pending = images.length;
    const checkDone = () => {
      pending--;
      if (pending <= 0) {
        setTimeout(executePrint, 150);
      }
    };
    images.forEach(img => {
      if (img.complete) {
        checkDone();
      } else {
        img.onload = checkDone;
        img.onerror = checkDone;
      }
    });
    // Safety fallback timeout if an image fails to load
    setTimeout(executePrint, 1200);
  }
}

/**
 * Clean In-Page Printing for Audit and Transaction Reports
 * Avoids blank new tabs, formats neatly in A4 Landscape/Portrait,
 * and prints directly in-place.
 */
export function printReportLedger(htmlContent: string, title: string, isLandscape: boolean = true) {
  const existingFrame = document.getElementById('weighbridge-report-frame');
  if (existingFrame) {
    existingFrame.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'weighbridge-report-frame';
  iframe.setAttribute('title', 'Weighbridge Report Print Frame');
  iframe.style.position = 'fixed';
  iframe.style.right = '-9999px';
  iframe.style.bottom = '-9999px';
  iframe.style.width = isLandscape ? '297mm' : '210mm';
  iframe.style.height = isLandscape ? '210mm' : '297mm';
  iframe.style.border = 'none';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-9999';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    window.print();
    return;
  }

  const reportStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;700&display=swap');

    @page {
      size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
      margin: 8mm 10mm;
    }

    * {
      box-sizing: border-box !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
      font-size: 11px !important;
      line-height: 1.4 !important;
    }

    table {
      width: 100% !important;
      border-collapse: collapse !important;
      margin-top: 14px !important;
      font-size: 10.5px !important;
    }

    th {
      background-color: #0f172a !important;
      color: #ffffff !important;
      padding: 7px 10px !important;
      text-transform: uppercase !important;
      font-size: 9.5px !important;
      font-weight: 800 !important;
      letter-spacing: 0.5px !important;
      text-align: left !important;
    }

    td {
      padding: 6px 10px !important;
      border-bottom: 1px solid #e2e8f0 !important;
      vertical-align: middle !important;
    }

    tr:nth-child(even) td {
      background-color: #f8fafc !important;
    }

    .font-mono {
      font-family: 'JetBrains Mono', monospace !important;
    }

    .text-right {
      text-align: right !important;
    }

    .text-center {
      text-align: center !important;
    }

    .status-badge {
      padding: 2px 6px !important;
      border-radius: 4px !important;
      font-size: 9px !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
    }

    .status-completed {
      background-color: #d1fae5 !important;
      color: #065f46 !important;
    }

    .status-in-progress {
      background-color: #fef3c7 !important;
      color: #92400e !important;
    }

    .status-voided {
      background-color: #fee2e2 !important;
      color: #991b1b !important;
    }

    @media print {
      .no-print {
        display: none !important;
      }
    }
  `;

  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>${reportStyles}</style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `);
  iframeDoc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (err) {
      console.warn('Iframe print error in report:', err);
      window.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          iframe.remove();
        }
      }, 3000);
    }
  }, 200);
}


