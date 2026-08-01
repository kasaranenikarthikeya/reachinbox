import React, { useState } from 'react';
import { Sender } from '../types';
import { X, Mail, Plus, Trash2, Zap, AlertCircle, Sparkles } from 'lucide-react';

interface SenderModalProps {
  isOpen: boolean;
  onClose: () => void;
  senders: Sender[];
  onCreateCustomSender: (data: any) => Promise<void>;
  onCreateEtherealSender: () => Promise<void>;
  onDeleteSender: (id: string) => Promise<void>;
}

export const SenderModal: React.FC<SenderModalProps> = ({
  isOpen,
  onClose,
  senders,
  onCreateCustomSender,
  onCreateEtherealSender,
  onDeleteSender,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'create'>('list');
  const [name, setName] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const applyGmailPreset = () => {
    setSmtpHost('smtp.gmail.com');
    setSmtpPort(587);
    if (!name) setName('My Gmail Sender');
    if (!fromEmail && smtpUser) setFromEmail(smtpUser);
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onCreateCustomSender({
        name,
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
        fromEmail: fromEmail || smtpUser,
      });
      setName('');
      setSmtpHost('');
      setSmtpUser('');
      setSmtpPass('');
      setFromEmail('');
      setActiveTab('list');
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to add sender');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEthereal = async () => {
    setError('');
    setLoading(true);
    try {
      await onCreateEtherealSender();
      setActiveTab('list');
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to auto-create Ethereal sender');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto font-sans text-slate-800">
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center space-x-2">
            <Mail className="w-5 h-5 text-[#00b050]" />
            <h2 className="text-lg font-bold text-slate-900">Sender Profiles & Real SMTP Config</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="flex border-b border-slate-100 bg-slate-50/30 px-6 pt-3 space-x-6">
          <button
            onClick={() => setActiveTab('list')}
            className={`pb-3 text-xs font-bold transition border-b-2 ${
              activeTab === 'list'
                ? 'border-[#00b050] text-[#00b050]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Active Senders ({senders.length})
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`pb-3 text-xs font-bold transition border-b-2 ${
              activeTab === 'create'
                ? 'border-[#00b050] text-[#00b050]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            + Add Real SMTP Sender
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 flex items-center space-x-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === 'list' ? (
            <div className="space-y-4">
              
              {/* 1-Click Ethereal Button Banner */}
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-emerald-950 flex items-center space-x-1.5">
                    <Zap className="w-4 h-4 text-[#00b050]" />
                    <span>Quick Ethereal Test Sender</span>
                  </h4>
                  <p className="text-[11px] text-emerald-800/80 mt-0.5">
                    Generates a test account with live web preview links.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddEthereal}
                  disabled={loading}
                  className="px-3.5 py-2 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20 disabled:opacity-50"
                >
                  {loading ? 'Generating...' : '+ Auto-Generate'}
                </button>
              </div>

              {/* Senders List */}
              {senders.length === 0 ? (
                <p className="text-center py-8 text-xs text-slate-400">
                  No senders configured yet. Click "+ Add Real SMTP Sender" above to add your Gmail/SMTP address!
                </p>
              ) : (
                <div className="space-y-2">
                  {senders.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{s.name}</h4>
                        <p className="text-xs font-mono text-slate-500">{s.fromEmail}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          SMTP: {s.smtpHost}:{s.smtpPort} ({s.smtpUser})
                        </p>
                      </div>

                      <button
                        onClick={() => onDeleteSender(s.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

            </div>
          ) : (
            <form onSubmit={handleCreateCustom} className="space-y-4">
              
              {/* Quick Gmail Preset Banner */}
              <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-xs font-semibold text-slate-700">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Sending from your Gmail account?</span>
                </div>
                <button
                  type="button"
                  onClick={applyGmailPreset}
                  className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-bold hover:bg-slate-50 transition"
                >
                  Fill Gmail Preset
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Sender Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Karthikeya"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    From Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="your.email@gmail.com"
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SMTP Host
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="smtp.gmail.com"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SMTP Port
                  </label>
                  <input
                    type="number"
                    required
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SMTP Username / Email
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="your.email@gmail.com"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SMTP App Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="16-character App Password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-100 space-x-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20 disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Real SMTP Sender'}
                </button>
              </div>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};
