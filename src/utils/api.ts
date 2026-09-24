/**
 * Client-side API Service for Weighbridge Management System
 */
import { ApiIntegrationSettings, ApiIntegrationLog } from '../types';

// Helper to get active user headers for auditing
function getAuthHeaders(): Record<string, string> {
  const userJson = localStorage.getItem('wb_session');
  if (userJson) {
    try {
      const { username, roleName } = JSON.parse(userJson);
      return {
        'x-user-name': username || '',
        'x-user-role': roleName || '',
        'Content-Type': 'application/json'
      };
    } catch (e) {
      // ignore
    }
  }
  return { 'Content-Type': 'application/json' };
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    ...getAuthHeaders(),
    ...options.headers,
  };

  const response = await fetch(url, { ...options, headers });
  
  if (!response.ok) {
    let errMsg = `HTTP Error ${response.status}`;
    let errCode = `ERR_HTTP_${response.status}`;
    try {
      const errData = await response.json();
      if (errData && (errData.error || errData.message || errData.warning)) {
        errMsg = errData.error || errData.message || errData.warning;
      }
      if (errData && errData.errorCode) {
        errCode = errData.errorCode;
      }
    } catch {
      try {
        const text = await response.text();
        if (text && text.length < 150 && !text.includes('<!DOCTYPE')) {
          errMsg = text;
        }
      } catch {
        // ignore
      }
    }

    // Auto-trace failed operations to Audit Trail so admin can inspect the cause
    if (!url.includes('/api/audit-logs')) {
      const method = (options.method || 'GET').toUpperCase();
      const targetModule = url.includes('/transactions') ? 'Weighment' :
                           url.includes('/cameras') ? 'CCTV' :
                           url.includes('/users') || url.includes('/roles') ? 'Security' :
                           url.includes('/settings') || url.includes('/weighing-controller') ? 'Settings' : 'System';

      fetch('/api/audit-logs/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          action: `${method} Request Failed`,
          module: targetModule,
          errorCode: errCode,
          errorReason: errMsg,
          endpoint: `${method} ${url}`,
          details: `Client HTTP request to "${url}" failed with code ${response.status}. Reason: ${errMsg}`,
          level: response.status >= 500 ? 'critical' : response.status === 404 ? 'error' : 'warning',
          resolution: response.status === 404 
            ? 'Verify target docket ID or resource route exists in database.' 
            : response.status === 403 || response.status === 401 
            ? 'Verify operator account permissions and session token validity.'
            : 'Check server network connectivity and error logs.'
        })
      }).catch(() => {});
    }

    throw new Error(errMsg);
  }

  return response.json() as Promise<T>;
}

export const api = {
  // Authentication
  login: (body: any) => request<any>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: (body: any) => request<any>('/api/auth/logout', { method: 'POST', body: JSON.stringify(body) }),

  // Vehicles Master
  getVehicles: () => request<any[]>('/api/vehicles'),
  addVehicle: (body: any) => request<any>('/api/vehicles', { method: 'POST', body: JSON.stringify(body) }),
  updateVehicle: (id: string, body: any) => request<any>(`/api/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteVehicle: (id: string) => request<any>(`/api/vehicles/${id}`, { method: 'DELETE' }),

  // Customers / Companies Master
  getCustomers: () => request<any[]>('/api/customers'),
  addCustomer: (body: any) => request<any>('/api/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id: string, body: any) => request<any>(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCustomer: (id: string) => request<any>(`/api/customers/${id}`, { method: 'DELETE' }),

  getCompanies: () => request<any[]>('/api/companies'),
  addCompany: (body: any) => request<any>('/api/companies', { method: 'POST', body: JSON.stringify(body) }),
  updateCompany: (id: string, body: any) => request<any>(`/api/companies/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCompany: (id: string) => request<any>(`/api/companies/${id}`, { method: 'DELETE' }),

  // Materials Master
  getMaterials: () => request<any[]>('/api/materials'),
  addMaterial: (body: any) => request<any>('/api/materials', { method: 'POST', body: JSON.stringify(body) }),
  updateMaterial: (id: string, body: any) => request<any>(`/api/materials/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteMaterial: (id: string) => request<any>(`/api/materials/${id}`, { method: 'DELETE' }),

  // Transporters Master
  getTransporters: () => request<any[]>('/api/transporters'),
  addTransporter: (body: any) => request<any>('/api/transporters', { method: 'POST', body: JSON.stringify(body) }),
  updateTransporter: (id: string, body: any) => request<any>(`/api/transporters/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTransporter: (id: string) => request<any>(`/api/transporters/${id}`, { method: 'DELETE' }),

  // Drivers Master
  getDrivers: () => request<any[]>('/api/drivers'),
  addDriver: (body: any) => request<any>('/api/drivers', { method: 'POST', body: JSON.stringify(body) }),
  updateDriver: (id: string, body: any) => request<any>(`/api/drivers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDriver: (id: string) => request<any>(`/api/drivers/${id}`, { method: 'DELETE' }),

  // Sources Master
  getSources: () => request<any[]>('/api/sources'),
  addSource: (body: any) => request<any>('/api/sources', { method: 'POST', body: JSON.stringify(body) }),
  updateSource: (id: string, body: any) => request<any>(`/api/sources/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSource: (id: string) => request<any>(`/api/sources/${id}`, { method: 'DELETE' }),

  // Destinations Master
  getDestinations: () => request<any[]>('/api/destinations'),
  addDestination: (body: any) => request<any>('/api/destinations', { method: 'POST', body: JSON.stringify(body) }),
  updateDestination: (id: string, body: any) => request<any>(`/api/destinations/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDestination: (id: string) => request<any>(`/api/destinations/${id}`, { method: 'DELETE' }),

  // Contracts Master
  getContracts: () => request<any[]>('/api/contracts'),
  getContractById: (id: string) => request<any>(`/api/contracts/${id}`),
  addContract: (body: any) => request<any>('/api/contracts', { method: 'POST', body: JSON.stringify(body) }),
  updateContract: (id: string, body: any) => request<any>(`/api/contracts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteContract: (id: string) => request<any>(`/api/contracts/${id}`, { method: 'DELETE' }),
  getContractTransactions: (id: string) => request<any[]>(`/api/contracts/${id}/transactions`),

  // RFID lookup
  lookupRFID: (tag: string) => request<any>(`/api/rfid/lookup/${encodeURIComponent(tag)}`),

  // Weighing controller & test connection
  getControllerSettings: () => request<any>('/api/controller-settings'),
  saveControllerSettings: (body: any) => request<any>('/api/controller-settings', { method: 'POST', body: JSON.stringify(body) }),
  testControllerConnection: (body: any) => request<any>('/api/controller-settings/test', { method: 'POST', body: JSON.stringify(body) }),
  
  getLiveWeight: (targetWeight?: number, scaleProtocol?: string, isStable?: boolean) => {
    const params = new URLSearchParams();
    if (targetWeight !== undefined) params.append('targetWeight', String(targetWeight));
    if (scaleProtocol) params.append('scaleProtocol', scaleProtocol);
    if (isStable !== undefined) params.append('isStable', String(isStable));
    const queryString = params.toString();
    const url = queryString ? `/api/controller/weight?${queryString}` : '/api/controller/weight';
    return request<{ weight: number; rawData?: string; isSocketActive?: boolean; isStable?: boolean; statusChar?: string }>(url);
  },
  setMockWeight: (weight: number) => request<any>('/api/controller/set-mock-weight', { method: 'POST', body: JSON.stringify({ weight }) }),
  setMockStability: (isStable: boolean) => request<any>('/api/controller/set-mock-stability', { method: 'POST', body: JSON.stringify({ isStable }) }),

  // Transactions
  getTransactions: () => request<any[]>('/api/transactions'),
  saveTransaction: (body: any) => request<any>('/api/transactions', { method: 'POST', body: JSON.stringify(body) }),
  updateTransaction: async (id: string, body: any) => {
    const encodedId = encodeURIComponent(id.trim());
    try {
      return await request<any>(`/api/transactions/${encodedId}`, { method: 'PUT', body: JSON.stringify(body) });
    } catch (err: any) {
      // If PUT fails, retry with update POST endpoint
      if (err.message && (err.message.includes('404') || err.message.includes('Cannot PUT'))) {
        return await request<any>(`/api/transactions/${encodedId}/update`, { method: 'POST', body: JSON.stringify(body) });
      }
      throw err;
    }
  },
  cancelTransaction: (id: string, reason: string) => request<any>(`/api/transactions/${encodeURIComponent(id.trim())}/cancel`, { method: 'PUT', body: JSON.stringify({ reason }) }),
  getPendingTransactions: () => request<any[]>('/api/transactions/pending'),
  tareUpdate: (body: { vehicleNumber: string; capturedWeight: number; remarks?: string }) => 
    request<{ success: boolean; vehicle: any; oldTare: number; newTare: number; message: string }>('/api/tare-update', { method: 'POST', body: JSON.stringify(body) }),

  // System Settings
  getSystemSettings: () => request<any>('/api/system-settings'),
  saveSystemSettings: (body: any) => request<any>('/api/system-settings', { method: 'POST', body: JSON.stringify(body) }),
  uploadLogo: (body: { imageBase64: string; filename?: string; updateSettings?: boolean }) =>
    request<{ success: boolean; url: string; filename: string }>('/api/upload-logo', { method: 'POST', body: JSON.stringify(body) }),

  // CCTV Camera Settings
  getCameraSettings: () => request<any>('/api/camera-settings'),
  saveCameraSettings: (body: any) => request<any>('/api/camera-settings', { method: 'POST', body: JSON.stringify(body) }),
  testCamera: (body: { cameraType: 'entry' | 'exit'; config?: any }) => 
    request<{ success: boolean; imagePath: string; isReal: boolean; message: string; durationMs: number }>('/api/cameras/test', { method: 'POST', body: JSON.stringify(body) }),
  captureCameraSnapshot: (body: { cameraType: 'entry' | 'exit'; vehicleNumber?: string; weight?: number; txNo?: string }) =>
    request<{ success: boolean; imagePath: string; isReal: boolean; message: string; durationMs: number }>('/api/cameras/capture-snapshot', { method: 'POST', body: JSON.stringify(body) }),

  // Admin User & Roles
  getUsers: () => request<any[]>('/api/users'),
  addUser: (body: any) => request<any>('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id: string, body: any) => request<any>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUser: (id: string) => request<any>(`/api/users/${id}`, { method: 'DELETE' }),
  getRoles: () => request<any[]>('/api/roles'),
  updateRolePrivileges: (roleId: string, privileges: string[]) => request<any>(`/api/roles/${roleId}`, { method: 'PUT', body: JSON.stringify({ privileges }) }),

  // Audit & Error logs
  getAuditLogs: () => request<any[]>('/api/audit-logs'),
  logError: (body: {
    action: string;
    module: string;
    errorReason: string;
    errorCode?: string;
    details?: string;
    stack?: string;
    endpoint?: string;
    resolution?: string;
    level?: 'warning' | 'error' | 'critical';
  }) => request<{ success: boolean; log: any }>('/api/audit-logs/error', { method: 'POST', body: JSON.stringify(body) }),
  simulateAuditError: (errorType?: string) => 
    request<{ success: boolean; log: any }>('/api/audit-logs/simulate-error', { method: 'POST', body: JSON.stringify({ errorType: errorType || 'scale_timeout' }) }),
  deleteAuditLog: (id: string) => request<{ success: boolean }>(`/api/audit-logs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Email Configuration & Dispatch
  getEmailSettings: () => request<any>('/api/email-settings'),
  saveEmailSettings: (body: any) => request<any>('/api/email-settings', { method: 'POST', body: JSON.stringify(body) }),
  testEmailConnection: (body: { testEmail: string; config?: any }) =>
    request<{ success: boolean; message: string; status: 'sent' | 'simulated' | 'failed'; error?: string; rawError?: string; isGoogleAppPasswordRequired?: boolean; helpLink?: string }>('/api/email/test', { method: 'POST', body: JSON.stringify(body) }),
  sendTransactionEmail: (transactionId: string, body?: { recipients?: string[]; customMessage?: string; includeCompanyEmail?: boolean }) =>
    request<{ success: boolean; message: string; recipients: string[]; status: 'sent' | 'simulated' | 'failed'; error?: string; log?: any }>(
      `/api/transactions/${encodeURIComponent(transactionId)}/send-email`, 
      { method: 'POST', body: JSON.stringify(body || {}) }
    ),
  sendReportEmail: (body: { recipients?: string[]; reportType: string; dateRange?: string; summaryText: string; transactionsCount: number }) =>
    request<{ success: boolean; message: string; recipients: string[]; status: 'sent' | 'simulated' | 'failed'; error?: string }>('/api/reports/send-email', { method: 'POST', body: JSON.stringify(body) }),
  getEmailLogs: () => request<any[]>('/api/email/logs'),

  // WhatsApp Configuration & Dispatch (Text-only without First and Second CCTV images)
  getWhatsAppSettings: () => request<any>('/api/whatsapp-settings'),
  saveWhatsAppSettings: (body: any) => request<any>('/api/whatsapp-settings', { method: 'POST', body: JSON.stringify(body) }),
  testWhatsAppConnection: (body: { testPhone: string; config?: any; directApi?: boolean }) =>
    request<{ success: boolean; phone: string; message: string; directApiSent?: boolean; whatsappUrl: string; desktopUrl?: string; error?: string }>('/api/whatsapp/test', { method: 'POST', body: JSON.stringify(body) }),
  sendTransactionWhatsApp: (transactionId: string, body?: { phone?: string; recipientName?: string; customMessage?: string; excludeImages?: boolean; dispatchMethod?: 'direct_api' | 'desktop_app' | 'browser_web' }) =>
    request<{
      success: boolean;
      directApiSent?: boolean;
      fallbackRequired?: boolean;
      transactionNo: string;
      phone: string;
      recipientName: string;
      message: string;
      whatsappText: string;
      whatsappUrl: string;
      desktopUrl?: string;
      excludeImages: boolean;
      error?: string;
    }>(
      `/api/transactions/${encodeURIComponent(transactionId)}/send-whatsapp`,
      { method: 'POST', body: JSON.stringify(body || {}) }
    ),

  // API Integration Configuration & Dispatch
  getApiIntegrationSettings: () => request<ApiIntegrationSettings>('/api/integration/settings'),
  saveApiIntegrationSettings: (body: ApiIntegrationSettings) => 
    request<ApiIntegrationSettings>('/api/integration/settings', { method: 'POST', body: JSON.stringify(body) }),
  testApiIntegration: (body: ApiIntegrationSettings) =>
    request<{
      success: boolean;
      message: string;
      tokenStep?: any;
      pushStep: ApiIntegrationLog;
      payloadPreview: any;
    }>('/api/integration/test', { method: 'POST', body: JSON.stringify(body) }),
  getApiIntegrationLogs: () => request<ApiIntegrationLog[]>('/api/integration/logs'),
  clearApiIntegrationLogs: () => request<{ success: boolean }>('/api/integration/logs', { method: 'DELETE' }),
  pushTransactionToApi: (transactionId: string) =>
    request<{ success: boolean; log: ApiIntegrationLog; message: string }>(
      `/api/integration/push/${encodeURIComponent(transactionId)}`,
      { method: 'POST' }
    ),
  previewApiPayload: (body?: ApiIntegrationSettings) =>
    request<{ sampleTransactionNo: string; vehicleNumber: string; format: string; payload: any }>(
      '/api/integration/preview-payload',
      { method: 'POST', body: JSON.stringify(body || {}) }
    )
};
