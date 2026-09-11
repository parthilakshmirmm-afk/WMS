/**
 * Robust 1-Page Printing Helper for Weighbridge Tickets
 * Ensures exact 1-page output by copying all active stylesheets,
 * enforcing @page margins, and constraining CCTV images.
 */
export function printDocketTicket(htmlContent: string, title: string, isThermal: boolean = false) {
  // Collect all link and style elements from the main application DOM
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map(el => el.outerHTML)
    .join('\n');

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to enable docket ticket printing.');
    return;
  }

  const pageCss = isThermal
    ? `
      @page {
        size: 80mm auto;
        margin: 2mm;
      }
      body {
        margin: 0;
        padding: 4px;
        width: 80mm;
        background: #fff;
        color: #000;
        font-family: monospace;
      }
    `
    : `
      @page {
        size: A4 portrait;
        margin: 6mm 8mm;
      }
      html, body {
        width: 100%;
        margin: 0;
        padding: 0;
        background: #ffffff;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .ticket-page-root {
        width: 100% !important;
        max-width: 194mm !important;
        height: auto !important;
        max-height: 282mm !important;
        overflow: hidden !important;
        page-break-inside: avoid !important;
        page-break-after: avoid !important;
        page-break-before: avoid !important;
        margin: 0 auto !important;
        padding: 6mm 8mm !important;
      }
      img {
        max-height: 85px !important;
        object-fit: cover !important;
        display: block !important;
      }
      @media print {
        .no-print {
          display: none !important;
        }
      }
    `;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        ${styles}
        <style>
          ${pageCss}
        </style>
      </head>
      <body>
        ${htmlContent}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
              window.close();
            }, 300);
          };
        <\/script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
