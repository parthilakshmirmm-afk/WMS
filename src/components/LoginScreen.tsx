import React, { useState } from 'react';
import { Terminal, KeyRound, User, RefreshCw, ShieldAlert, KeySquare } from 'lucide-react';
import { api } from '../utils/api';

interface LoginScreenProps {
  onLoginSuccess: (user: any) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const response = await api.login({
        username: username.trim(),
        password: password
      });

      // Save user session in LocalStorage
      localStorage.setItem('wb_session', JSON.stringify(response.user));
      onLoginSuccess(response.user);

    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid username or password. Account may be inactive.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-container" className="min-h-screen bg-[#0F172A] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Visual glowing geometric overlays */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-25%] right-[-10%] w-[600px] h-[600px] bg-emerald-950/15 rounded-full blur-3xl pointer-events-none"></div>
      
      <div className="w-full max-w-md space-y-6 z-10">
        
        {/* Terminal Header Info */}
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-full bg-slate-900 border border-slate-800 text-orange-500 shadow-md">
            <Terminal className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-wider uppercase">DG WEIGHBRIDGE</h1>
            <p className="text-xs text-slate-400">Control Cabin Operating System [v2.4]</p>
          </div>
        </div>

        {/* Credentials login card */}
        <div className="bg-slate-900/85 backdrop-blur-md border border-slate-800/80 p-8 rounded-2xl shadow-2xl space-y-6">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">Terminal Ingress Authentication</h2>
            <p className="text-xs text-slate-400">Identify yourself to start weighing logs and process tickets</p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            
            {/* Feedback alert */}
            {errorMsg && (
              <div className="bg-rose-950/40 border border-rose-900/50 p-3.5 rounded-lg text-xs font-semibold text-rose-400 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Username Input */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Username</label>
              <div className="mt-1 relative rounded-lg">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <User className="w-4 h-4 text-slate-500" />
                </div>
                <input 
                  type="text"
                  required
                  placeholder="admin, operator, supervisor..."
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Password</label>
              <div className="mt-1 relative rounded-lg">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <KeyRound className="w-4 h-4 text-slate-500" />
                </div>
                <input 
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition"
                />
              </div>
            </div>

            {/* Actions Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/30 font-mono tracking-widest"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-300" /> CONNECTING...
                </>
              ) : (
                <>
                  <KeySquare className="w-4 h-4 text-blue-200" /> AUTHENTICATE_OPERATOR
                </>
              )}
            </button>
          </form>

        </div>

        {/* Demo Users Tip Box */}
        <div className="bg-slate-950/40 border border-slate-800/40 p-4 rounded-xl text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Cabin Test Access Profiles</p>
          <div className="grid grid-cols-2 gap-2 text-[9px] font-mono text-slate-400">
            <div>Admin: <span className="text-white">admin / admin123</span></div>
            <div>Supervisor: <span className="text-white">supervisor / super123</span></div>
            <div>Operator: <span className="text-white">operator / op123</span></div>
            <div>Viewer: <span className="text-white">viewer / view123</span></div>
          </div>
        </div>

      </div>
    </div>
  );
}
