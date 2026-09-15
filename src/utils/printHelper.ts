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

  // 3. Extract all parent document styles and links so compiled Tailwind is available in the iframe
  const parentHeadStyles: string[] = [];
  try {
    document.querySelectorAll('style').forEach((st) => {
      if (st.textContent) {
        parentHeadStyles.push(`<style>${st.textContent}</style>`);
      }
    });
    document.querySelectorAll('link[rel="stylesheet"]').forEach((lk) => {
      const href = lk.getAttribute('href');
      if (href) {
        parentHeadStyles.push(`<link rel="stylesheet" href="${href}">`);
      }
    });
  } catch (err) {
    console.warn('Unable to copy parent document styles:', err);
  }

  // 4. Standalone self-contained CSS guaranteeing pixel-perfect alignment, borders, fonts, and print fidelity
  const printStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@500;700&display=swap');

    @page {
      size: ${isThermal ? '80mm auto' : 'A4 portrait'};
      margin: ${isThermal ? '2mm 3mm' : '6mm 8mm'};
    }

    *, *::before, *::after {
      box-sizing: border-box !important;
      border-style: solid;
      border-width: 0;
      border-color: #0f172a;
    }

    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      width: 100% !important;
      font-family: ${isThermal ? "'JetBrains Mono', 'Courier New', monospace" : "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"} !important;
    }

    /* Common Lucide SVG sizing and alignment */
    svg, svg.lucide {
      display: inline-block !important;
      vertical-align: middle !important;
      flex-shrink: 0 !important;
    }
    .w-1\\.5 { width: 6px !important; }
    .h-1\\.5 { height: 6px !important; }
    .w-3 { width: 12px !important; }
    .h-3 { height: 12px !important; }
    .w-3\\.5 { width: 14px !important; }
    .h-3\\.5 { height: 14px !important; }
    .w-4 { width: 16px !important; }
    .h-4 { height: 16px !important; }
    .w-5 { width: 20px !important; }
    .h-5 { height: 20px !important; }
    .w-7 { width: 28px !important; }
    .h-7 { height: 28px !important; }

    /* Positioning and overlays */
    .relative { position: relative !important; }
    .absolute { position: absolute !important; }
    .inset-0 { inset: 0 !important; }
    .bottom-1 { bottom: 4px !important; }
    .right-1 { right: 4px !important; }
    .bottom-0\\.5 { bottom: 2px !important; }
    .right-0\\.5 { right: 2px !important; }
    .top-0 { top: 0 !important; }
    .left-0 { left: 0 !important; }
    .z-10 { z-index: 10 !important; }

    /* Font Families */
    .font-mono { font-family: 'JetBrains Mono', monospace !important; }
    .font-display { font-family: 'Space Grotesk', sans-serif !important; }
    .font-sans { font-family: 'Inter', sans-serif !important; }

    /* Font Sizes */
    .text-\\[7px\\] { font-size: 7px !important; line-height: 1.1 !important; }
    .text-\\[7\\.5px\\] { font-size: 7.5px !important; line-height: 1.2 !important; }
    .text-\\[8px\\] { font-size: 8px !important; line-height: 1.2 !important; }
    .text-\\[9px\\] { font-size: 9px !important; line-height: 1.25 !important; }
    .text-\\[10px\\] { font-size: 10px !important; line-height: 1.3 !important; }
    .text-\\[11px\\] { font-size: 11px !important; line-height: 1.35 !important; }
    .text-xs { font-size: 12px !important; line-height: 1.4 !important; }
    .text-sm { font-size: 13px !important; line-height: 1.4 !important; }
    .text-base { font-size: 14px !important; line-height: 1.4 !important; }
    .text-lg { font-size: 17px !important; line-height: 1.3 !important; }
    .text-xl { font-size: 20px !important; line-height: 1.2 !important; }
    .text-2xl { font-size: 24px !important; line-height: 1.2 !important; }
    .text-3xl { font-size: 30px !important; line-height: 1.15 !important; }

    /* Font Weights & Transforms */
    .font-normal { font-weight: 400 !important; }
    .font-medium { font-weight: 500 !important; }
    .font-semibold { font-weight: 600 !important; }
    .font-bold { font-weight: 700 !important; }
    .font-black { font-weight: 900 !important; }
    .uppercase { text-transform: uppercase !important; }
    .tracking-wider { letter-spacing: 0.05em !important; }
    .tracking-tight { letter-spacing: -0.025em !important; }
    .tracking-wide { letter-spacing: 0.025em !important; }
    .leading-tight { line-height: 1.2 !important; }

    /* Borders (Always enforce solid style so borders never vanish) */
    .border { border-width: 1px !important; border-style: solid !important; }
    .border-2 { border-width: 2px !important; border-style: solid !important; }
    .border-t { border-top-width: 1px !important; border-top-style: solid !important; }
    .border-t-2 { border-top-width: 2px !important; border-top-style: solid !important; }
    .border-b { border-bottom-width: 1px !important; border-bottom-style: solid !important; }
    .border-b-2 { border-bottom-width: 2px !important; border-bottom-style: solid !important; }
    .border-dashed { border-style: dashed !important; }

    /* Border Colors */
    .border-slate-950, .border-slate-900, .border-slate-800, .border-black { border-color: #0f172a !important; }
    .border-slate-400 { border-color: #94a3b8 !important; }
    .border-slate-300 { border-color: #cbd5e1 !important; }
    .border-slate-200 { border-color: #e2e8f0 !important; }
    .border-emerald-800 { border-color: #065f46 !important; }
    .border-emerald-500\\/40 { border-color: rgba(16, 185, 129, 0.4) !important; }
    .border-amber-500\\/40 { border-color: rgba(245, 158, 11, 0.4) !important; }
    .border-\\[\\#F97316\\] { border-color: #f97316 !important; }

    /* Rounded corners */
    .rounded { border-radius: 4px !important; }
    .rounded-md { border-radius: 6px !important; }
    .rounded-lg { border-radius: 8px !important; }
    .rounded-xl { border-radius: 12px !important; }
    .rounded-2xl { border-radius: 16px !important; }
    .rounded-full { border-radius: 9999px !important; }

    /* Backgrounds */
    .bg-white { background-color: #ffffff !important; }
    .bg-black { background-color: #000000 !important; color: #ffffff !important; }
    .bg-slate-50, .bg-slate-50\\/70, .bg-slate-50\\/50 { background-color: #f8fafc !important; }
    .bg-slate-100, .bg-slate-100\\/90 { background-color: #f1f5f9 !important; }
    .bg-slate-200, .bg-slate-200\\/70 { background-color: #e2e8f0 !important; }
    .bg-slate-900, .bg-slate-950 { background-color: #0f172a !important; color: #ffffff !important; }
    .bg-emerald-100 { background-color: #d1fae5 !important; }
    .bg-emerald-950 { background-color: #064e3b !important; }
    .bg-amber-400 { background-color: #fbbf24 !important; }
    .bg-emerald-400 { background-color: #34d399 !important; }
    .bg-black\\/80, .bg-black\\/85 { background-color: rgba(0, 0, 0, 0.85) !important; color: #ffffff !important; }
    .bg-\\[\\#F97316\\] { background-color: #ea580c !important; color: #ffffff !important; }

    /* Text Colors */
    .text-white { color: #ffffff !important; }
    .text-slate-950, .text-slate-900, .text-black { color: #0f172a !important; }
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
    .text-\\[\\#F97316\\] { color: #ea580c !important; }

    /* Shadows */
    .shadow-\\[1px_1px_0px_\\#000\\] { box-shadow: 1px 1px 0px #000000 !important; }
    .shadow-\\[2px_2px_0px_\\#000\\] { box-shadow: 2px 2px 0px #000000 !important; }
    .shadow-\\[4px_4px_0px_\\#000\\] { box-shadow: 3px 3px 0px #000000 !important; }
    .shadow-sm { box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05) !important; }

    /* Layout & Spacing */
    .grid { display: grid !important; }
    .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
    .flex { display: flex !important; }
    .flex-1 { flex: 1 1 0% !important; }
    .flex-col { flex-direction: column !important; }
    .flex-wrap { flex-wrap: wrap !important; }
    .inline-flex { display: inline-flex !important; }
    .inline-block { display: inline-block !important; }
    .justify-between { justify-content: space-between !important; }
    .justify-center { justify-content: center !important; }
    .items-center { align-items: center !important; }
    .items-start { align-items: flex-start !important; }
    .items-end { align-items: flex-end !important; }
    .text-center { text-align: center !important; }
    .text-right { text-align: right !important; }
    .text-left { text-align: left !important; }
    .space-y-1 > * + * { margin-top: 4px !important; }

    .gap-1 { gap: 4px !important; }
    .gap-1\\.5 { gap: 6px !important; }
    .gap-2 { gap: 8px !important; }
    .gap-2\\.5 { gap: 10px !important; }
    .gap-3 { gap: 12px !important; }
    .gap-4 { gap: 16px !important; }
    .gap-6 { gap: 24px !important; }
    .gap-x-4 { column-gap: 16px !important; }
    .gap-x-6 { column-gap: 24px !important; }
    .gap-y-1 { row-gap: 4px !important; }
    .gap-y-1\\.5 { row-gap: 6px !important; }

    .p-1 { padding: 4px !important; }
    .p-1\\.5 { padding: 6px !important; }
    .p-2 { padding: 8px !important; }
    .p-2\\.5 { padding: 10px !important; }
    .p-3 { padding: 12px !important; }
    .p-4 { padding: 16px !important; }
    .py-0\\.5 { padding-top: 2px !important; padding-bottom: 2px !important; }
    .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
    .py-1\\.5 { padding-top: 6px !important; padding-bottom: 6px !important; }
    .py-2 { padding-top: 8px !important; padding-bottom: 8px !important; }
    .py-2\\.5 { padding-top: 10px !important; padding-bottom: 10px !important; }
    .px-1 { padding-left: 4px !important; padding-right: 4px !important; }
    .px-1\\.5 { padding-left: 6px !important; padding-right: 6px !important; }
    .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
    .px-2\\.5 { padding-left: 10px !important; padding-right: 10px !important; }
    .px-3 { padding-left: 12px !important; padding-right: 12px !important; }
    .pb-0\\.5 { padding-bottom: 2px !important; }
    .pb-1 { padding-bottom: 4px !important; }
    .pb-2 { padding-bottom: 8px !important; }
    .pb-2\\.5 { padding-bottom: 10px !important; }
    .pt-1 { padding-top: 4px !important; }
    .pt-2 { padding-top: 8px !important; }
    .pt-4 { padding-top: 16px !important; }
    .pt-6 { padding-top: 24px !important; }
    .mt-0\\.5 { margin-top: 2px !important; }
    .mt-1 { margin-top: 4px !important; }
    .mt-1\\.5 { margin-top: 6px !important; }
    .mt-2 { margin-top: 8px !important; }
    .mt-3 { margin-top: 12px !important; }
    .mt-4 { margin-top: 16px !important; }
    .mb-1\\.5 { margin-bottom: 6px !important; }
    .mb-2 { margin-bottom: 8px !important; }

    .w-full { width: 100% !important; }
    .h-full { height: 100% !important; }
    .max-w-\\[150px\\] { max-width: 150px !important; }
    .max-w-\\[160px\\] { max-width: 160px !important; }
    .max-w-\\[200px\\] { max-width: 200px !important; }
    .max-w-\\[360px\\] { max-width: 360px !important; }
    .max-w-\\[450px\\] { max-width: 450px !important; }
    .truncate { overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }
    .shrink-0 { flex-shrink: 0 !important; }

    /* CCTV Camera snapshot frame sizing */
    .h-\\[160px\\] { height: 160px !important; max-height: 160px !important; }
    .h-\\[145px\\] { height: 145px !important; max-height: 145px !important; }
    .h-\\[190px\\] { height: 190px !important; max-height: 190px !important; }
    .h-\\[110px\\] { height: 110px !important; max-height: 110px !important; }

    img {
      max-width: 100% !important;
      object-fit: cover !important;
      object-position: center !important;
      display: block !important;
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
        border: 2px solid #0f172a !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        background: #ffffff !important;
        color: #0f172a !important;
      }
    `}
  `;

  // 5. Inject clean document with styles into the hidden iframe
  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
        ${parentHeadStyles.join('\n')}
        <style>${printStyles}</style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `);
  iframeDoc.close();

  // 6. Trigger print cleanly on the hidden iframe after ensuring fonts & images loaded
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

  // 7. Ensure all images and fonts inside the iframe are ready before printing
  const images = Array.from(iframeDoc.images || []);
  const proceedWithPrint = () => {
    if (images.length === 0) {
      setTimeout(executePrint, 150);
    } else {
      let pending = images.length;
      let finished = false;
      const checkDone = () => {
        pending--;
        if (pending <= 0 && !finished) {
          finished = true;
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
      // Safety fallback timeout in case an image hangs or fails to resolve
      setTimeout(() => {
        if (!finished) {
          finished = true;
          executePrint();
        }
      }, 1200);
    }
  };

  if ((iframeDoc as any).fonts && (iframeDoc as any).fonts.ready) {
    (iframeDoc as any).fonts.ready.then(() => {
      proceedWithPrint();
    }).catch(() => {
      proceedWithPrint();
    });
  } else {
    proceedWithPrint();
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


