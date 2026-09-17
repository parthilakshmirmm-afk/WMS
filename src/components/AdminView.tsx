import React, { useState, useEffect } from 'react';
import { 
  Users, Plus, Edit2, Trash2, ShieldCheck, Check, AlertTriangle, RefreshCw, X, 
  Lock, Shield, ToggleLeft, ToggleRight, BadgeAlert, Database, UserCheck, KeyRound,
  ShieldAlert
} from 'lucide-react';
import { api } from '../utils/api';
import { User, Role, ALL_PRIVILEGES, AuditLog } from '../types';
import AuditLogsSection from './AuditLogsSection';

interface AdminViewProps {
  userPrivileges: string[];
}

export default function AdminView({ userPrivileges }: AdminViewProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Active Admin Sub-tab: 'users_roles' or 'audit_logs'
  const [activeAdminTab, setActiveAdminTab] = useState<'users_roles' | 'audit_logs'>('users_roles');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  // Active Role Privilege editing
  const [selectedRoleForPrivileges, setSelectedRoleForPrivileges] = useState<Role | null>(null);
  const [rolePrivilegesChecklist, setRolePrivilegesChecklist] = useState<string[]>([]);

  // User form modal controllers
  const [showUserModal, setShowUserModal] = useState(false);
  const [modalType, setModalType] = useState<'add' | 'edit'>('add');
  const [editUserId, setEditUserId] = useState<string | null>(null);

  // User form states
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [userStatus, setUserStatus] = useState<'Active' | 'Inactive'>('Active');

  const fetchSecurityData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [u, r] = await Promise.all([
        api.getUsers(),
        api.getRoles()
      ]);
      setUsers(u);
      setRoles(r);

      // Select default role for matrix editing if none selected
      if (r.length > 0 && !selectedRoleForPrivileges) {
        setSelectedRoleForPrivileges(r[0]);
        setRolePrivilegesChecklist(r[0].privileges);
      } else if (selectedRoleForPrivileges) {
        // Sync checklist if re-fetched
        const syncRole = r.find(x => x.id === selectedRoleForPrivileges.id);
        if (syncRole) setRolePrivilegesChecklist(syncRole.privileges);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to pull administrative security data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async () => {
    setLoadingAuditLogs(true);
    try {
      const logs = await api.getAuditLogs();
      setAuditLogs(logs || []);
    } catch (err: any) {
      console.error('Failed to pull audit logs:', err);
    } finally {
      setLoadingAuditLogs(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
    fetchAuditLogs();
  }, []);

  const hasAdminPrivilege = () => {
    return userPrivileges.includes('manage_users');
  };

  const handleRoleSelectForMatrix = (role: Role) => {
    setSelectedRoleForPrivileges(role);
    setRolePrivilegesChecklist(role.privileges);
  };

  // Toggle checklist privilege
  const handleTogglePrivilegeInChecklist = (privId: string) => {
    if (!hasAdminPrivilege()) {
      alert('Access Denied: Your role does not possess permissions to modify security rules.');
      return;
    }
    if (selectedRoleForPrivileges?.id === 'r_admin') {
      alert('Security Alert: System Administrator role must retain all privileges to avoid accidental system lockouts.');
      return;
    }
    setRolePrivilegesChecklist(prev => 
      prev.includes(privId) ? prev.filter(p => p !== privId) : [...prev, privId]
    );
  };

  // Save role-privilege checklist
  const handleSaveRolePrivileges = async () => {
    if (!hasAdminPrivilege()) {
      alert('Access Denied: Administrative rights required.');
      return;
    }
    if (!selectedRoleForPrivileges) return;
    setLoading(true);
    try {
      await api.updateRolePrivileges(selectedRoleForPrivileges.id, rolePrivilegesChecklist);
      setSuccessMsg(`Security privileges updated successfully for role: ${selectedRoleForPrivileges.name}`);
      fetchSecurityData();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to modify role permissions.');
    } finally {
      setLoading(false);
    }
  };

  // User Actions
  const openAddUserModal = () => {
    if (!hasAdminPrivilege()) {
      alert('Access Denied: Administrative rights required.');
      return;
    }
    setErrorMsg('');
    setUsername('');
    setPassword('');
    setSelectedRoleId(roles[2]?.id || ''); // Default to operator if available
    setUserStatus('Active');
    setModalType('add');
    setEditUserId(null);
    setShowUserModal(true);
  };

  const openEditUserModal = (u: User) => {
    if (!hasAdminPrivilege()) {
      alert('Access Denied: Administrative rights required.');
      return;
    }
    setErrorMsg('');
    setUsername(u.username);
    setPassword(''); // Leave empty for no password change
    setSelectedRoleId(u.roleId);
    setUserStatus(u.status);
    setModalType('edit');
    setEditUserId(u.id);
    setShowUserModal(true);
  };

  const submitUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    
    setLoading(true);
    setErrorMsg('');
    try {
      if (modalType === 'add') {
        if (!password) throw new Error('Password is required for new accounts.');
        await api.addUser({
          username: username.trim(),
          password,
          roleId: selectedRoleId,
          status: userStatus
        });
        setSuccessMsg(`User account "${username}" added successfully.`);
      } else {
        await api.updateUser(editUserId!, {
          roleId: selectedRoleId,
          status: userStatus,
          password: password ? password : undefined // Only update if typed
        });
        setSuccessMsg(`User account details for "${username}" updated.`);
      }
      setShowUserModal(false);
      fetchSecurityData();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save user account.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (u.username === 'admin') {
      alert('Root Safety Lock: The primary system administrator account cannot be deleted.');
      return;
    }
    if (!window.confirm(`Are you absolutely sure you want to delete user account "${u.username}"?`)) return;
    
    try {
      await api.deleteUser(u.id);
      setSuccessMsg(`User "${u.username}" removed from system registries.`);
      fetchSecurityData();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to remove user account.');
    }
  };

  const manualOverridesCount = auditLogs.filter(log => 
    log.action.toLowerCase().includes('override') || 
    log.details.toLowerCase().includes('override')
  ).length;

  return (
    <div id="admin-view-main" className="space-y-6 font-sans text-left">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-950 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveAdminTab('users_roles')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-mono text-xs font-black uppercase tracking-wider transition-all border-2 ${
              activeAdminTab === 'users_roles'
                ? 'bg-slate-950 text-white border-slate-950 shadow-[2px_2px_0px_#F97316]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            <Users className="w-4 h-4 text-[#F97316]" />
            User Accounts & Roles (RBAC)
            <span className="text-[10px] bg-slate-800 text-slate-200 px-1.5 py-0.5 rounded font-mono">
              {users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveAdminTab('audit_logs');
              fetchAuditLogs();
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-mono text-xs font-black uppercase tracking-wider transition-all border-2 ${
              activeAdminTab === 'audit_logs'
                ? 'bg-slate-950 text-white border-slate-950 shadow-[2px_2px_0px_#F97316]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-[#F97316]" />
            Security Audit Trail
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
              manualOverridesCount > 0 ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-800'
            }`}>
              {auditLogs.length}
            </span>
            {manualOverridesCount > 0 && (
              <span className="text-[9px] bg-rose-600 text-white px-1.5 py-0.5 rounded font-black tracking-wide animate-pulse">
                {manualOverridesCount} OVERRIDE{manualOverridesCount > 1 ? 'S' : ''}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeAdminTab === 'audit_logs' ? (
        <AuditLogsSection 
          auditLogs={auditLogs}
          loading={loadingAuditLogs}
          onRefresh={fetchAuditLogs}
          hasAdminPrivilege={hasAdminPrivilege()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Users Management Column (Left 2 Columns) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* SUCCESS / ERROR NOTIFICATIONS */}
            {successMsg && (
              <div className="bg-emerald-50 border-2 border-slate-950 text-emerald-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000] animate-in fade-in duration-100">
                <Check className="w-4.5 h-4.5 shrink-0 text-emerald-600 font-bold" /> {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 rounded-xl p-3.5 text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000] animate-in fade-in duration-100">
                <AlertTriangle className="w-4.5 h-4.5 shrink-0 text-red-600 animate-bounce" /> {errorMsg}
              </div>
            )}

        {/* Users registry list card */}
        <div className="bento-card bg-white p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b-2 border-slate-100 pb-3 gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                <Users className="w-5 h-5 text-[#F97316]" /> User Accounts Registry
              </h2>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5">Manage operator accounts, credentials, and toggle status blocks</p>
            </div>

            {hasAdminPrivilege() && (
              <button
                onClick={openAddUserModal}
                className="bento-btn-primary py-2.5 px-4 text-xs flex items-center gap-1.5 self-end sm:self-auto"
              >
                <Plus className="w-4 h-4" /> Add User Account
              </button>
            )}
          </div>

          {/* Table displaying accounts */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b-2 border-slate-950 font-black text-slate-900 uppercase font-mono text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Operator Username</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Date Created</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-100 font-bold text-slate-900">
                {users.map((u) => {
                  const matchingRole = roles.find(r => r.id === u.roleId);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-black text-slate-950 flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-100 border-2 border-slate-950 flex items-center justify-center text-xs text-slate-950 font-black uppercase">
                          {u.username[0]}
                        </div>
                        {u.username}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="bg-slate-100 text-slate-900 px-2.5 py-0.5 rounded border-2 border-slate-950 text-[10px] font-mono font-black uppercase">
                          {matchingRole ? matchingRole.name.toUpperCase() : 'UNKNOWN'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-mono text-xs">{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-slate-950 ${
                          u.status === 'Active' ? 'bg-emerald-100 text-emerald-950' : 'bg-red-100 text-red-950'
                        }`}>
                          {u.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        {hasAdminPrivilege() && (
                          <>
                            <button 
                              onClick={() => openEditUserModal(u)}
                              className="p-1.5 text-slate-700 hover:text-blue-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors inline-flex items-center"
                              title="Edit settings"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {u.username !== 'admin' && (
                              <button 
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 text-slate-700 hover:text-red-600 rounded border border-slate-200 hover:border-slate-950 hover:bg-slate-50 transition-colors inline-flex items-center"
                                title="Delete user"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Role Privilege Matrix (Right Column) */}
      <div className="space-y-6">
        <div className="bento-card bg-white p-5 space-y-4">
          <div className="border-b-2 border-slate-100 pb-2">
            <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <Shield className="w-4 h-4 text-[#F97316]" /> Role-Privileges Matrix
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5">Control module authorizations for user groups</p>
          </div>

          {/* Quick Select Role list */}
          <div className="flex gap-1 bg-slate-200 p-1.5 rounded-xl border-2 border-slate-950 shadow-[2px_2px_0px_#000]">
            {roles.map(r => (
              <button
                key={r.id}
                onClick={() => handleRoleSelectForMatrix(r)}
                className={`flex-1 text-center py-2 rounded-lg text-[10px] font-black tracking-wider transition-all uppercase ${
                  selectedRoleForPrivileges?.id === r.id 
                    ? 'bg-[#F97316] text-white border-2 border-slate-950 shadow-[1px_1px_0px_#000] translate-y-[-1px]' 
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-300'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          {/* Privileges checklist */}
          {selectedRoleForPrivileges && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-mono">Module checklists</span>
                {selectedRoleForPrivileges.id === 'r_admin' && (
                  <span className="text-[9px] font-black text-red-950 bg-red-100 border-2 border-slate-950 px-2.5 py-0.5 rounded-full flex items-center gap-0.5">
                    <Lock className="w-3 h-3" /> ALL_RULES_LOCKED
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {ALL_PRIVILEGES.map(priv => {
                  const isChecked = rolePrivilegesChecklist.includes(priv.id);
                  const isLockedAdmin = selectedRoleForPrivileges.id === 'r_admin';
                  return (
                    <div 
                      key={priv.id}
                      onClick={() => !isLockedAdmin && handleTogglePrivilegeInChecklist(priv.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all flex items-start gap-3 select-none ${
                        isLockedAdmin ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'
                      } ${
                        isChecked ? 'bg-slate-50 border-slate-950 shadow-[2px_2px_0px_#000]' : 'bg-white border-slate-300 hover:border-slate-950'
                      }`}
                    >
                      <input 
                        type="checkbox"
                        checked={isChecked}
                        disabled={isLockedAdmin}
                        onChange={() => {}} // handled by div click
                        className="w-4 h-4 text-[#F97316] rounded border-slate-950 mt-0.5 accent-[#F97316]"
                      />
                      <div>
                        <p className="text-[10px] font-black text-slate-950 uppercase tracking-wider font-mono leading-tight">{priv.name}</p>
                        <p className="text-[9px] font-bold text-slate-500 leading-normal mt-1 uppercase">{priv.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Save changes matrix */}
              {selectedRoleForPrivileges.id !== 'r_admin' && hasAdminPrivilege() && (
                <button
                  onClick={handleSaveRolePrivileges}
                  disabled={loading}
                  className="bento-btn-primary w-full py-2.5 text-xs font-black uppercase tracking-wider font-mono flex items-center justify-center gap-2"
                >
                  {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Save {selectedRoleForPrivileges.name} Permissions
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )}

      {/* USER FORM MODAL */}
      {showUserModal && (
        <div id="user-creation-modal" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-4 border-slate-950 shadow-[8px_8px_0px_#0F172A] w-full max-w-sm overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            
            <div className="bg-slate-950 text-white px-5 py-4 flex items-center justify-between border-b-4 border-slate-950">
              <h3 className="font-black text-xs tracking-wider uppercase font-mono">
                {modalType === 'add' ? 'Create User Account' : 'Edit User Account'}
              </h3>
              <button onClick={() => setShowUserModal(false)} className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submitUserForm} className="p-6 space-y-4 [&_input]:bento-input [&_select]:bento-input [&_label]:block [&_label]:text-[10px] [&_label]:font-black [&_label]:text-slate-500 [&_label]:uppercase [&_label]:tracking-wider [&_label]:font-mono">
              {errorMsg && (
                <div className="bg-rose-50 border-2 border-slate-950 text-rose-950 p-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-[2px_2px_0px_#000]">
                  <BadgeAlert className="w-4.5 h-4.5 text-red-600 shrink-0" /> {errorMsg}
                </div>
              )}

              {/* Username field */}
              <div>
                <label>Username *</label>
                <input 
                  type="text"
                  required
                  disabled={modalType === 'edit'}
                  placeholder="operator_john"
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase())}
                  className="mt-1"
                />
              </div>

              {/* Password field */}
              <div>
                <label>
                  {modalType === 'add' ? 'Account Password *' : 'Change Password (optional)'}
                </label>
                <input 
                  type="password"
                  placeholder={modalType === 'edit' ? '••••••••' : 'Password...'}
                  required={modalType === 'add'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Role Select */}
              <div>
                <label>Assigned System Role *</label>
                <select
                  value={selectedRoleId}
                  required
                  onChange={e => setSelectedRoleId(e.target.value)}
                  className="mt-1"
                >
                  {roles.map(r => (
                    <option key={r.id} value={r.id}>{r.name} (Scope: {r.privileges.length} rules)</option>
                  ))}
                </select>
              </div>

              {/* Status active/inactive */}
              <div>
                <label>Status</label>
                <div className="flex gap-4 mt-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
                    <input 
                      type="radio" 
                      checked={userStatus === 'Active'} 
                      onChange={() => setUserStatus('Active')} 
                      className="w-4 h-4 text-[#F97316] accent-[#F97316]"
                    /> Active Account
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
                    <input 
                      type="radio" 
                      checked={userStatus === 'Inactive'} 
                      onChange={() => setUserStatus('Inactive')} 
                      className="w-4 h-4 text-[#F97316] accent-[#F97316]"
                    /> Disable Account
                  </label>
                </div>
              </div>

              {/* Footer buttons */}
              <div className="pt-4 border-t-2 border-slate-100 flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="px-4 py-2 border-2 border-slate-950 text-slate-900 text-xs font-black rounded-lg hover:bg-slate-100 transition-all shadow-[2px_2px_0px_#000] active:translate-y-[1px] active:shadow-none"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="bento-btn-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider font-mono"
                >
                  {modalType === 'add' ? 'Create Account' : 'Save Details'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
