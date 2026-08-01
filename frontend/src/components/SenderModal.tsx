import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Sender } from '../types';
import { X, Mail, Plus, Trash2, Zap, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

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
  const [successMessage, setSuccessMessage] = useState('');

  if (!isOpen) return null;

  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
      colors: ['#00b050', '#10b981', '#6366f1'],
    });
  };

  const applyGmailPreset = () => {
    setSmtpHost('smtp.gmail.com');
    setSmtpPort(587);
    if (!name) setName('My Gmail Sender');
    if (!fromEmail && smtpUser) setFromEmail(smtpUser);
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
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
      triggerConfetti();
      setSuccessMessage('Sender added successfully!');
      setName('');
      setSmtpHost('');
      setSmtpUser('');
      setSmtpPass('');
      setFromEmail('');
      setTimeout(() => {
        setSuccessMessage('');
        setActiveTab('list');
      }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to add sender');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEthereal = async () => {
    setError('');
    setSuccessMessage('');
    setLoading(true);
    try {
      await onCreateEtherealSender();
      triggerConfetti();
      setSuccessMessage('Ethereal test sender created!');
      setTimeout(() => {
        setSuccessMessage('');
        setActiveTab('list');
      }, 1000);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to auto-create Ethereal sender');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans text-slate-800">
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-8 z-10"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 text-[#00b050]">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Sender Profiles & Real SMTP Config</h2>
                  <p className="text-xs text-slate-400">Configure email senders and Gmail SMTP credentials</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Buttons */}
            <div className="flex border-b border-slate-100 bg-slate-50/30 px-6 pt-3 space-x-6 relative">
              <button
                onClick={() => setActiveTab('list')}
                className={`pb-3 text-xs font-bold transition relative ${
                  activeTab === 'list' ? 'text-[#00b050]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Active Senders ({senders.length})
                {activeTab === 'list' && (
                  <motion.div
                    layoutId="senderModalTabHighlight"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00b050] rounded-full"
                  />
                )}
              </button>
              <button
                onClick={() => setActiveTab('create')}
                className={`pb-3 text-xs font-bold transition relative ${
                  activeTab === 'create' ? 'text-[#00b050]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                + Add Real SMTP Sender
                {activeTab === 'create' && (
                  <motion.div
                    layoutId="senderModalTabHighlight"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00b050] rounded-full"
                  />
                )}
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 flex items-center space-x-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}

              {successMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 flex items-center space-x-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#00b050] flex-shrink-0" />
                  <span>{successMessage}</span>
                </motion.div>
              )}

              {activeTab === 'list' ? (
                <div className="space-y-4">
                  {/* 1-Click Ethereal Banner */}
                  <motion.div
                    whileHover={{ scale: 1.01 }}
                    className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50/50 border border-emerald-200 flex items-center justify-between shadow-xs"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-emerald-950 flex items-center space-x-1.5">
                        <Zap className="w-4 h-4 text-[#00b050]" />
                        <span>Quick Ethereal Test Sender</span>
                      </h4>
                      <p className="text-[11px] text-emerald-800/80 mt-0.5">
                        Instant test account with live web preview rendered inbox links.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddEthereal}
                      disabled={loading}
                      className="px-4 py-2 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-50 flex-shrink-0"
                    >
                      {loading ? 'Generating...' : '+ Auto-Generate'}
                    </button>
                  </motion.div>

                  {/* Senders List */}
                  {senders.length === 0 ? (
                    <div className="text-center py-10 text-xs text-slate-400 space-y-2">
                      <Mail className="w-8 h-8 mx-auto text-slate-300 stroke-1" />
                      <p className="font-semibold text-slate-600">No senders configured yet</p>
                      <p className="text-slate-400 max-w-sm mx-auto">
                        Click "+ Add Real SMTP Sender" above to add your Gmail/SMTP address!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                      <AnimatePresence>
                        {senders.map((s) => (
                          <motion.div
                            key={s.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100/60 transition group"
                          >
                            <div className="min-w-0 flex-1 pr-3">
                              <div className="flex items-center space-x-2">
                                <h4 className="text-xs font-bold text-slate-900 truncate">{s.name}</h4>
                                {s.smtpHost?.includes('ethereal.email') && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                    Ethereal Test
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-mono text-slate-500 truncate mt-0.5">{s.fromEmail}</p>
                              <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                                {s.smtpHost}:{s.smtpPort} ({s.smtpUser})
                              </p>
                            </div>

                            <button
                              onClick={() => onDeleteSender(s.id)}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition opacity-70 group-hover:opacity-100"
                              title="Delete Sender"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCreateCustom} className="space-y-4">
                  {/* Quick Gmail Preset Banner */}
                  <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-slate-700">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Sending from your Gmail account?</span>
                    </div>
                    <button
                      type="button"
                      onClick={applyGmailPreset}
                      className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-bold hover:bg-slate-50 active:scale-95 transition shadow-2xs"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:bg-white focus:border-[#00b050] focus:outline-none transition font-medium"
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
                      className="px-5 py-2 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                    >
                      {loading ? 'Saving...' : 'Save Real SMTP Sender'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
