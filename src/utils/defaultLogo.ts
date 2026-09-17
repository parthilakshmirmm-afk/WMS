// Default Logo Asset Configuration for Weighment Ticket Printouts & Slips
// Features the official 88 Laurel Wreath Logo with registered trademark (R)

export const DEFAULT_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240">
  <!-- Laurel Leaves Left Branch -->
  <g fill="#DC2626">
    <path d="M 100 220 C 65 210, 20 160, 25 100 C 27 75, 45 45, 75 25 C 72 32, 65 42, 60 52 C 40 75, 34 110, 42 145 C 50 180, 75 205, 100 220 Z" opacity="0.95"/>
    <path d="M 68 28 C 45 35, 30 50, 24 72 C 32 64, 48 56, 68 54 Z"/>
    <path d="M 78 48 C 55 58, 38 78, 30 102 C 42 92, 58 84, 76 80 Z"/>
    <path d="M 32 68 C 16 80, 8 100, 6 122 C 16 112, 30 104, 42 98 Z"/>
    <path d="M 22 96 C 8 112, 4 134, 6 156 C 16 142, 28 132, 38 124 Z"/>
    <path d="M 22 130 C 12 148, 12 170, 18 190 C 26 174, 36 162, 46 152 Z"/>
    <path d="M 32 165 C 26 182, 30 202, 40 218 C 46 202, 54 188, 64 176 Z"/>
    <path d="M 52 195 C 50 208, 56 220, 70 230 C 72 216, 78 206, 86 198 Z"/>
  </g>
  <!-- Laurel Leaves Right Branch -->
  <g fill="#DC2626">
    <path d="M 100 220 C 135 210, 180 160, 175 100 C 173 75, 155 45, 125 25 C 128 32, 135 42, 140 52 C 160 75, 166 110, 158 145 C 150 180, 125 205, 100 220 Z" opacity="0.95"/>
    <path d="M 132 28 C 155 35, 170 50, 176 72 C 168 64, 152 56, 132 54 Z"/>
    <path d="M 122 48 C 145 58, 162 78, 170 102 C 158 92, 142 84, 124 80 Z"/>
    <path d="M 168 68 C 184 80, 192 100, 194 122 C 184 112, 170 104, 158 98 Z"/>
    <path d="M 178 96 C 192 112, 196 134, 194 156 C 184 142, 172 132, 162 124 Z"/>
    <path d="M 178 130 C 188 148, 188 170, 182 190 C 174 174, 164 162, 154 152 Z"/>
    <path d="M 168 165 C 174 182, 170 202, 160 218 C 154 202, 146 188, 136 176 Z"/>
    <path d="M 148 195 C 150 208, 144 220, 130 230 C 128 216, 122 206, 114 198 Z"/>
  </g>
  <!-- Bottom Ribbon Knot -->
  <path d="M 88 226 Q 100 232 112 226 Q 100 222 88 226 Z" fill="#DC2626"/>
  <path d="M 94 227 Q 85 238 78 245 Q 86 242 98 231 Z" fill="#DC2626"/>
  <path d="M 106 227 Q 115 238 122 245 Q 114 242 102 231 Z" fill="#DC2626"/>
  
  <!-- Number 88 in Heavy Black -->
  <text x="100" y="148" font-family="'Arial Black', Arial, Helvetica, sans-serif" font-size="94" font-weight="900" fill="#111827" text-anchor="middle" letter-spacing="-2">88</text>
  
  <!-- Registered Trademark (R) -->
  <g transform="translate(162, 45)">
    <circle cx="8" cy="8" r="7.5" fill="none" stroke="#111827" stroke-width="1.6"/>
    <text x="8" y="11.5" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="bold" fill="#111827" text-anchor="middle">R</text>
  </g>
</svg>`;

export const DEFAULT_LOGO_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(DEFAULT_LOGO_SVG)}`;
export const DEFAULT_LOGO_URL = '/logo1.svg';
export const DEFAULT_LOGO_JPG = '/logo1.jpg';

/**
 * Returns the effective image source to display for the print slip
 */
export function getEffectiveLogoUrl(logoUrl?: string | null): string {
  if (!logoUrl) return DEFAULT_LOGO_URL;
  return logoUrl;
}
