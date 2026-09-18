/**
 * Client-side API Service for Weighbridge Management System
 */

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
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || errData.warning || `HTTP Error ${response.status}`);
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
  updateTransaction: (id: string, body: any) => request<any>(`/api/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  cancelTransaction: (id: string, reason: string) => request<any>(`/api/transactions/${id}/cancel`, { method: 'PUT', body: JSON.stringify({ reason }) }),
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

  // Audit logs
  getAuditLogs: () => request<any[]>('/api/audit-logs')
};
