import React, { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import Papa from 'papaparse';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { User, Sender, Email } from '../types';
import { senderApi, emailApi } from '../api/client';
import { SenderModal } from '../components/SenderModal';
import {
  Clock,
  Send as SendIcon,
  Search,
  Filter,
  RotateCw,
  Plus,
  Star,
  ExternalLink,
  Trash2,
  ChevronDown,
  Mail,
  X,
  ArrowLeft,
  Archive,
  Paperclip,
  Calendar,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Upload,
  AlertCircle,
  FileText,
  Sparkles,
  Zap,
  Check,
  Copy,
  Info,
  CheckCircle2,
  ShieldCheck,
  Timer,
  ChevronRight,
  HelpCircle,
  Undo,
  Redo,
} from 'lucide-react';

interface DashboardProps {
  user: User | null;
  onLogout: () => void;
}

interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [scheduledEmails, setScheduledEmails] = useState<Email[]>([]);
  const [sentEmails, setSentEmails] = useState<Email[]>([]);

  // Navigation & View States
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [viewMode, setViewMode] = useState<'list' | 'detail' | 'compose'>('list');
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSenderModalOpen, setIsSenderModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [expandedQueueInfo, setExpandedQueueInfo] = useState<string | null>(null);

  // Drag and Drop file upload state
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Toast System
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 75,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#00b050', '#10b981', '#6366f1', '#f59e0b'],
    });
  };

  // Compose Form State
  const [composeSenderId, setComposeSenderId] = useState('');
  const [composeRecipients, setComposeRecipients] = useState('');
  const [isEditingRecipients, setIsEditingRecipients] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [delayBetweenEmails, setDelayBetweenEmails] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(100);

  // Dynamic Image / File Attachment State
  const [attachedFile, setAttachedFile] = useState<{
    file: File;
    name: string;
    size: string;
    previewUrl?: string;
  } | null>(null);

  // Send Later Popover State
  const [showSendLater, setShowSendLater] = useState(false);
  const [customScheduleTime, setCustomScheduleTime] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  // Live 1-second ticker for smooth, real-time countdowns
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Data (supports silent background sync to prevent loading flashes)
  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [sendersRes, scheduledRes, sentRes] = await Promise.all([
        senderApi.getSenders(),
        emailApi.getScheduledEmails(),
        emailApi.getSentEmails(),
      ]);

      setSenders(sendersRes.data);
      setScheduledEmails(scheduledRes.data);
      setSentEmails(sentRes.data);

      if (sendersRes.data.length > 0 && !composeSenderId) {
        setComposeSenderId(sendersRes.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Automatic 3-second background sync fallback (completely silent)
    const bgSync = setInterval(() => {
      fetchData(true);
    }, 3000);

    const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const socket: Socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      setSocketConnected(true);
      if (user?.id) {
        socket.emit('join', user.id);
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('email:update', (data) => {
      console.log('⚡ Realtime email update received:', data);
      fetchData(true);
      if (data?.status === 'SENT') {
        addToast(`Email sent to ${data.recipient || 'recipient'}!`, 'success');
      }
    });

    return () => {
      clearInterval(bgSync);
      socket.disconnect();
    };
  }, [user]);

  // Handle Dynamic File / Image Upload
  const processUploadedFile = (file: File) => {
    if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      setCsvFileName(file.name);
      Papa.parse(file, {
        complete: (results) => {
          const extracted: string[] = [];
          results.data.forEach((row: any) => {
            if (Array.isArray(row)) {
              row.forEach((cell) => {
                if (typeof cell === 'string' && cell.includes('@')) {
                  extracted.push(cell.trim());
                }
              });
            } else if (typeof row === 'object' && row !== null) {
              Object.values(row).forEach((val: any) => {
                if (typeof val === 'string' && val.includes('@')) {
                  extracted.push(val.trim());
                }
              });
            }
          });
          const uniqueRecipients = Array.from(new Set(extracted));
          setComposeRecipients(uniqueRecipients.join(', '));
          addToast(`Loaded ${uniqueRecipients.length} recipients from ${file.name}`, 'info');
        },
      });
    }

    const isImage = file.type.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
    const formattedSize = (file.size / (1024 * 1024)).toFixed(1) + ' MB';

    setAttachedFile({
      file,
      name: file.name,
      size: formattedSize,
      previewUrl,
    });
  };

  const handleAttachmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file);
  };

  const removeAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    setCsvFileName('');
  };

  const removeRecipientChip = (targetEmail: string) => {
    const remaining = parsedRecipientList.filter((e) => e !== targetEmail);
    setComposeRecipients(remaining.join(', '));
  };

  const getPresetTime = (preset: string): string => {
    const now = new Date();
    if (preset === 'Tomorrow') {
      now.setDate(now.getDate() + 1);
      return now.toISOString();
    }
    if (preset === 'Tomorrow, 10:00 AM') {
      now.setDate(now.getDate() + 1);
      now.setHours(10, 0, 0, 0);
      return now.toISOString();
    }
    if (preset === 'Tomorrow, 11:00 AM') {
      now.setDate(now.getDate() + 1);
      now.setHours(11, 0, 0, 0);
      return now.toISOString();
    }
    if (preset === 'Tomorrow, 3:00 PM') {
      now.setDate(now.getDate() + 1);
      now.setHours(15, 0, 0, 0);
      return now.toISOString();
    }
    return '';
  };

  const handleSendCampaign = async (scheduleIsoTime?: string) => {
    setFormError('');

    const parsedRecipients = composeRecipients
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes('@'));

    if (parsedRecipients.length === 0) {
      setFormError('Please provide at least one valid recipient email');
      return;
    }
    if (!composeSubject.trim()) {
      setFormError('Subject is required');
      return;
    }
    if (!composeBody.trim()) {
      setFormError('Email body is required');
      return;
    }

    setLoading(true);
    try {
      await emailApi.scheduleEmails({
        subject: composeSubject,
        body: composeBody,
        recipients: parsedRecipients,
        startTime: scheduleIsoTime || (customScheduleTime ? new Date(customScheduleTime).toISOString() : undefined),
        delayBetweenEmails,
        hourlyLimit,
        senderId: composeSenderId || (senders[0]?.id || ''),
      });

      triggerConfetti();
      addToast(`Successfully scheduled campaign for ${parsedRecipients.length} recipients!`, 'success');

      setComposeSubject('');
      setComposeBody('');
      setComposeRecipients('');
      removeAttachment();
      setShowSendLater(false);
      setViewMode('list');
      await fetchData();
    } catch (err: any) {
      setFormError(err.response?.data?.error || err.message || 'Failed to send campaign');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNow = async (id: string) => {
    try {
      await emailApi.sendNowEmail(id);
      addToast('Dispatched email immediately!', 'success');
      setTimeout(fetchData, 800);
    } catch (err) {
      console.error('Failed to trigger Send Now:', err);
      addToast('Failed to send email immediately', 'error');
    }
  };

  const handleCreateCustomSender = async (data: any) => {
    await senderApi.createSender(data);
    addToast('Sender profile created successfully', 'success');
    await fetchData();
  };

  const handleCreateEtherealSender = async () => {
    await senderApi.createDemoEtherealSender();
    addToast('Created Ethereal test sender account', 'success');
    await fetchData();
  };

  const handleDeleteSender = async (id: string) => {
    await senderApi.deleteSender(id);
    addToast('Sender profile deleted', 'info');
    await fetchData();
  };

  const handleCancelEmail = async (id: string) => {
    await emailApi.cancelEmail(id);
    addToast('Scheduled email job cancelled', 'info');
    if (selectedEmail?.id === id) {
      setSelectedEmail(null);
      setViewMode('list');
    }
    await fetchData();
  };

  const handleRetryEmail = async (id: string) => {
    try {
      await emailApi.retryFailedEmail(id);
      addToast('Retrying email delivery...', 'info');
      await fetchData();
    } catch (err) {
      console.error('Failed to retry email:', err);
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    addToast('Copied preview link to clipboard!', 'info');
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Format dispatch ETA and relative time using live currentTime state
  const getFormattedEta = (scheduledIso: string) => {
    const target = new Date(scheduledIso);
    const diffMs = target.getTime() - currentTime;
    
    const timeStr = target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dayStr = target.toLocaleDateString([], { month: 'short', day: 'numeric' });

    if (diffMs <= 0) {
      return { timeStr, relativeStr: 'Dispatching Now', isImmediate: true };
    }

    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) {
      return { timeStr, relativeStr: `in ${diffSec}s`, isImmediate: false };
    }

    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) {
      const remSec = diffSec % 60;
      return { timeStr, relativeStr: `in ${diffMin}m ${remSec}s`, isImmediate: false };
    }

    const diffHr = Math.floor(diffMin / 60);
    return { timeStr, relativeStr: `on ${dayStr} (in ~${diffHr}h)`, isImmediate: false };
  };

  const selectedSenderObj = senders.find((s) => s.id === composeSenderId) || senders[0];
  const isEtherealSender = selectedSenderObj?.smtpHost?.includes('ethereal.email');

  const parsedRecipientList = composeRecipients
    .split(/[\n,;]+/)
    .map((e) => e.trim())
    .filter((e) => e.length > 0 && e.includes('@'));

  const currentList = activeTab === 'scheduled' ? scheduledEmails : sentEmails;
  const filteredList = currentList.filter(
    (e) =>
      e.recipient.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.body.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex font-sans relative">
      
      {/* FLOATING TOAST NOTIFICATIONS */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col space-y-2.5 pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.9 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              className={`pointer-events-auto px-4 py-3 rounded-2xl shadow-xl border flex items-center space-x-3 text-xs font-bold ${
                toast.type === 'success'
                  ? 'bg-slate-900 text-white border-emerald-500/50'
                  : toast.type === 'error'
                  ? 'bg-rose-900 text-white border-rose-500/50'
                  : 'bg-slate-800 text-slate-100 border-slate-700'
              }`}
            >
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />}
              {toast.type === 'info' && <Info className="w-4 h-4 text-indigo-400 flex-shrink-0" />}
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* LEFT SIDEBAR - WIDER WITH ZERO OVERLAP FIX */}
      <aside className="w-72 sm:w-80 flex-shrink-0 border-r border-slate-200/80 p-6 flex flex-col justify-between bg-white min-h-screen shadow-xs">
        
        <div className="space-y-6">
          {/* Logo & Connection Indicator */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <motion.div
                whileHover={{ rotate: 12, scale: 1.05 }}
                className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00b050] to-emerald-400 text-white flex items-center justify-center shadow-md shadow-emerald-600/20"
              >
                <Zap className="w-5 h-5" />
              </motion.div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight font-serif">
                ReachInbox
              </h1>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/60" title={socketConnected ? 'Realtime WebSocket Active' : 'Connecting WebSocket...'}>
              <span
                className={`w-2 h-2 rounded-full ${
                  socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400 animate-ping'
                }`}
              />
              <span className="text-[10px] font-bold text-slate-600">
                {socketConnected ? 'Live' : 'Sync'}
              </span>
            </div>
          </div>

          {/* User Profile Card */}
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/70 hover:bg-slate-100/60 transition cursor-pointer">
            <img
              src={
                user?.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
              }
              alt={user?.name || 'User'}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-xs"
            />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-slate-900 truncate">
                {user?.name || 'Oliver Brown'}
              </h4>
              <p className="text-[11px] text-slate-400 truncate font-mono">
                {user?.email || 'oliver.brown@domain.io'}
              </p>
            </div>
          </div>

          {/* Compose New Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setViewMode('compose');
              setSelectedEmail(null);
            }}
            className={`w-full py-3 px-4 rounded-2xl border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-xs font-bold transition flex items-center justify-center space-x-2 shadow-xs ${
              viewMode === 'compose' ? 'bg-[#e8f7ee]' : 'bg-white'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Compose Campaign</span>
          </motion.button>

          {/* Navigation Links - STRICT NON-OVERLAPPING Z-INDEX FIX */}
          <div className="space-y-2 pt-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-3 mb-2">
              QUEUE ENGINE NAVIGATION
            </p>

            {/* Scheduled Jobs Tab */}
            <div className="relative">
              <button
                onClick={() => {
                  setActiveTab('scheduled');
                  setSelectedEmail(null);
                  setViewMode('list');
                }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold transition ${
                  activeTab === 'scheduled' && viewMode === 'list'
                    ? 'text-[#00b050]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <div className="relative z-10 flex items-center space-x-3 min-w-0 pr-2">
                  <Clock className={`w-4 h-4 flex-shrink-0 ${activeTab === 'scheduled' ? 'text-[#00b050]' : 'text-slate-400'}`} />
                  <span className="truncate font-bold">Scheduled Jobs</span>
                </div>
                <span className="relative z-10 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-slate-100 text-slate-800 border border-slate-200/80 flex-shrink-0">
                  {scheduledEmails.length}
                </span>
              </button>

              {activeTab === 'scheduled' && viewMode === 'list' && (
                <motion.div
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 bg-[#e8f7ee] rounded-xl z-0 border border-[#00b050]/20"
                />
              )}
            </div>

            {/* Sent Messages Tab */}
            <div className="relative">
              <button
                onClick={() => {
                  setActiveTab('sent');
                  setSelectedEmail(null);
                  setViewMode('list');
                }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold transition ${
                  activeTab === 'sent' && viewMode === 'list'
                    ? 'text-[#00b050]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <div className="relative z-10 flex items-center space-x-3 min-w-0 pr-2">
                  <SendIcon className={`w-4 h-4 flex-shrink-0 ${activeTab === 'sent' ? 'text-[#00b050]' : 'text-slate-400'}`} />
                  <span className="truncate font-bold">Sent Messages</span>
                </div>
                <span className="relative z-10 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-slate-100 text-slate-800 border border-slate-200/80 flex-shrink-0">
                  {sentEmails.length}
                </span>

                {activeTab === 'sent' && viewMode === 'list' && (
                  <motion.div
                    layoutId="sidebarActivePill"
                    className="absolute inset-0 bg-[#e8f7ee] rounded-xl z-0 border border-[#00b050]/20"
                  />
                )}
              </button>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-slate-100 space-y-2">
          <button
            onClick={() => setIsSenderModalOpen(true)}
            className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <Mail className="w-4 h-4 text-emerald-600" />
            <span>Manage Senders ({senders.length})</span>
          </button>

          <button
            onClick={onLogout}
            className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
          >
            <X className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>

      </aside>

      {/* RIGHT MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 bg-white shadow-2xs">
        
        {viewMode === 'compose' ? (
          /* COMPOSE NEW EMAIL PAGE */
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex-1 flex flex-col min-h-0 bg-white relative transition-colors ${
              isDraggingOver ? 'bg-emerald-50/40 border-2 border-dashed border-[#00b050]' : ''
            }`}
          >
            
            {/* Header Action Bar */}
            <header className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-4 min-w-0">
                <button
                  onClick={() => setViewMode('list')}
                  className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                  title="Back to Queue"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold text-slate-900">
                  Compose New Campaign
                </h2>
              </div>

              <div className="flex items-center space-x-4">
                <label
                  className={`p-2 rounded-full transition cursor-pointer ${
                    attachedFile
                      ? 'text-[#00b050] bg-[#e8f7ee]'
                      : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                  title={attachedFile ? `Attached: ${attachedFile.name}` : 'Attach File or Photo'}
                >
                  <Paperclip className="w-5 h-5" />
                  <input
                    type="file"
                    accept="image/*,.csv,.txt,.pdf,.doc,.docx"
                    onChange={handleAttachmentUpload}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={() => setShowSendLater(!showSendLater)}
                  className={`p-2 rounded-full transition ${
                    showSendLater
                      ? 'text-[#00b050] bg-[#e8f7ee]'
                      : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Send Later Options"
                >
                  <Clock className="w-5 h-5" />
                </button>

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleSendCampaign()}
                  disabled={loading}
                  className="px-6 py-2 rounded-full border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-xs font-bold transition shadow-sm disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{loading ? 'Scheduling Queue...' : 'Send Campaign'}</span>
                </motion.button>
              </div>
            </header>

            {/* Form Fields Area */}
            <div className="flex-1 overflow-y-auto p-8 max-w-4xl space-y-6">
              
              {isEtherealSender && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center space-x-2.5 pr-2">
                    <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>
                      <strong>Notice:</strong> Using <strong>Ethereal Test Sender</strong>. Generates live web preview links without sending real emails. Click Manage Senders to add real Gmail SMTP!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSenderModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold text-[11px] hover:bg-amber-700 transition flex-shrink-0 shadow-xs"
                  >
                    + Add Gmail SMTP
                  </button>
                </motion.div>
              )}

              {formError && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center space-x-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </motion.div>
              )}

              {/* From Row */}
              <div className="flex items-center space-x-4 text-xs font-semibold text-slate-400">
                <span className="w-16 font-bold">From</span>
                <div className="flex-1 flex items-center space-x-3">
                  {senders.length > 0 ? (
                    <select
                      value={composeSenderId}
                      onChange={(e) => setComposeSenderId(e.target.value)}
                      className="px-4 py-2 rounded-full bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-semibold focus:bg-white focus:border-slate-300 focus:outline-none cursor-pointer"
                    >
                      {senders.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fromEmail} ({s.name})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCreateEtherealSender}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition"
                    >
                      + Auto-Generate Test Sender
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsSenderModalOpen(true)}
                    className="text-xs font-bold text-[#00b050] hover:underline"
                  >
                    + Manage Real SMTP
                  </button>
                </div>
              </div>

              {/* To Row with Green Chips */}
              <div className="flex items-center space-x-4 text-xs font-semibold text-slate-400">
                <span className="w-16 font-bold">To</span>
                <div className="flex-1 flex items-center justify-between border-b border-slate-100 pb-2">
                  
                  <div
                    className="flex-1 flex flex-wrap items-center gap-2 cursor-pointer min-h-[32px]"
                    onClick={() => setIsEditingRecipients(true)}
                  >
                    {!isEditingRecipients && parsedRecipientList.length > 0 ? (
                      <>
                        <AnimatePresence>
                          {parsedRecipientList.slice(0, 4).map((email) => (
                            <motion.span
                              key={email}
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.8, opacity: 0 }}
                              className="inline-flex items-center space-x-1 px-3 py-1 rounded-full border border-[#00b050] text-[#00b050] bg-[#e8f7ee] text-xs font-mono font-bold shadow-xs"
                            >
                              <span>{email}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeRecipientChip(email);
                                }}
                                className="p-0.5 hover:bg-emerald-200/50 rounded-full transition"
                              >
                                <X className="w-3 h-3 text-[#00b050]" />
                              </button>
                            </motion.span>
                          ))}
                        </AnimatePresence>

                        {parsedRecipientList.length > 4 && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-[#00b050] text-[#00b050] bg-[#e8f7ee] text-xs font-bold">
                            +{parsedRecipientList.length - 4} more
                          </span>
                        )}
                      </>
                    ) : (
                      <input
                        type="text"
                        autoFocus={isEditingRecipients}
                        placeholder="Type email address or upload CSV..."
                        value={composeRecipients}
                        onBlur={() => setIsEditingRecipients(false)}
                        onChange={(e) => setComposeRecipients(e.target.value)}
                        className="flex-1 bg-transparent text-slate-800 text-xs font-mono font-medium placeholder-slate-400 focus:outline-none"
                      />
                    )}
                  </div>

                  <label className="flex items-center space-x-1.5 text-xs font-bold text-[#00b050] hover:text-[#009b46] cursor-pointer pl-2 flex-shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{csvFileName ? csvFileName : 'Upload List (.csv)'}</span>
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleAttachmentUpload}
                      className="hidden"
                    />
                  </label>

                </div>
              </div>

              {/* Subject Row */}
              <div className="flex items-center space-x-4 text-xs font-semibold text-slate-400">
                <span className="w-16 font-bold">Subject</span>
                <input
                  type="text"
                  placeholder="Subject"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="flex-1 py-1.5 bg-transparent border-b border-slate-100 text-slate-800 text-xs placeholder-slate-400 focus:border-slate-300 focus:outline-none font-semibold"
                />
              </div>

              {/* Delivery Speed & Limits Card */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#00b050]" />
                    <span>Queue Delivery & Rate Limit Policy</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    Calculates dispatch ETA per email
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200/70 shadow-2xs">
                    <div>
                      <div className="flex items-center space-x-1">
                        <span className="text-xs font-bold text-slate-800">Stagger Delay</span>
                        <span className="text-[10px] text-slate-400">
                          (pause per email)
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">Wait between 2 emails</p>
                    </div>

                    <div className="flex items-center space-x-1.5 pl-2">
                      <input
                        type="number"
                        min="0"
                        max="3600"
                        value={delayBetweenEmails}
                        onChange={(e) => setDelayBetweenEmails(parseInt(e.target.value, 10) || 0)}
                        className="w-16 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 font-mono text-center text-xs font-bold focus:bg-white focus:border-[#00b050] focus:outline-none border border-slate-200"
                      />
                      <span className="text-xs font-semibold text-slate-500">sec</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200/70 shadow-2xs">
                    <div>
                      <div className="flex items-center space-x-1">
                        <span className="text-xs font-bold text-slate-800">Hourly Cap</span>
                        <span className="text-[10px] text-slate-400">
                          (max limit/hr)
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">Max sending limit per hour</p>
                    </div>

                    <div className="flex items-center space-x-1.5 pl-2">
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        value={hourlyLimit}
                        onChange={(e) => setHourlyLimit(parseInt(e.target.value, 10) || 100)}
                        className="w-16 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 font-mono text-center text-xs font-bold focus:bg-white focus:border-[#00b050] focus:outline-none border border-slate-200"
                      />
                      <span className="text-xs font-semibold text-slate-500">/hr</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Rich Text Editor */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/50 shadow-xs">
                <div className="flex flex-wrap items-center gap-1.5 p-3 bg-white border-b border-slate-200 text-slate-400">
                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <Undo className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <Redo className="w-4 h-4" />
                  </button>

                  <div className="h-4 w-px bg-slate-200 mx-1" />

                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <Bold className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <Italic className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <Underline className="w-4 h-4" />
                  </button>

                  <div className="h-4 w-px bg-slate-200 mx-1" />

                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <List className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition">
                    <ListOrdered className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  rows={8}
                  placeholder="Type your campaign message..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full p-4 bg-transparent text-slate-800 text-xs font-sans placeholder-slate-400 focus:outline-none resize-none"
                />
              </div>

              {/* Attachment Preview */}
              <AnimatePresence>
                {attachedFile && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="pt-2"
                  >
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Attachment Preview
                    </p>
                    <div className="w-44 rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      {attachedFile.previewUrl ? (
                        <div className="h-28 relative overflow-hidden bg-slate-100">
                          <img
                            src={attachedFile.previewUrl}
                            alt={attachedFile.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-28 bg-slate-100 flex items-center justify-center text-slate-400">
                          <FileText className="w-8 h-8 text-slate-500" />
                        </div>
                      )}
                      <div className="p-3 flex items-center justify-between border-t border-slate-100">
                        <div className="min-w-0 flex-1 pr-1">
                          <p className="text-xs font-bold text-slate-800 truncate" title={attachedFile.name}>
                            {attachedFile.name}
                          </p>
                          <p className="text-[11px] text-slate-400">{attachedFile.size}</p>
                        </div>
                        <button
                          type="button"
                          onClick={removeAttachment}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>

            {/* Send Later Popover */}
            <AnimatePresence>
              {showSendLater && (
                <motion.div
                  initial={{ opacity: 0, y: 15, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 15, scale: 0.95 }}
                  className="absolute top-20 right-8 z-30 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
                >
                  <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-[#00b050]" />
                    <span>Schedule Delivery Time</span>
                  </h4>

                  <div>
                    <div className="relative">
                      <input
                        type="datetime-local"
                        value={customScheduleTime}
                        onChange={(e) => {
                          setCustomScheduleTime(e.target.value);
                          setSelectedPreset(null);
                        }}
                        className="w-full pl-3 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:bg-white focus:border-[#00b050] focus:outline-none transition"
                      />
                      <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-1 pt-1">
                    {[
                      'Tomorrow',
                      'Tomorrow, 10:00 AM',
                      'Tomorrow, 11:00 AM',
                      'Tomorrow, 3:00 PM',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(preset);
                          setCustomScheduleTime('');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition ${
                          selectedPreset === preset
                            ? 'bg-[#e8f7ee] text-[#00b050] font-bold'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowSendLater(false)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const timeIso = selectedPreset ? getPresetTime(selectedPreset) : undefined;
                        handleSendCampaign(timeIso);
                      }}
                      className="px-4 py-1.5 rounded-full border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-xs font-bold transition shadow-xs"
                    >
                      Save & Schedule
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.div>
        ) : selectedEmail ? (
          /* EMAIL DETAIL VIEW */
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 flex flex-col min-h-0 bg-white"
          >
            <header className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-4 min-w-0">
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                  title="Back to List"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold text-slate-900 truncate">
                  {selectedEmail.subject}
                </h2>
              </div>

              <div className="flex items-center space-x-3 text-slate-400">
                {activeTab === 'scheduled' && (
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSendNow(selectedEmail.id)}
                    className="px-4 py-2 rounded-xl bg-[#00b050] text-white text-xs font-bold hover:bg-[#009b46] transition flex items-center space-x-1.5 shadow-md shadow-emerald-600/20"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Send Now</span>
                  </motion.button>
                )}

                {activeTab === 'scheduled' && (
                  <button
                    onClick={() => handleCancelEmail(selectedEmail.id)}
                    className="p-2 rounded-full hover:text-rose-600 hover:bg-slate-100 transition"
                    title="Cancel Email Job"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-8 sm:p-12 space-y-8 max-w-4xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#00b050] text-white font-bold flex items-center justify-center text-base shadow-sm">
                    {selectedEmail.sender?.name?.charAt(0) || 'S'}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                      <span>{selectedEmail.sender?.name || 'Campaign Sender'}</span>
                      <span className="text-xs font-normal text-slate-400 font-mono">
                        &lt;{selectedEmail.sender?.fromEmail || 'sender@domain.io'}&gt;
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 flex items-center space-x-1 mt-0.5">
                      <span>to {selectedEmail.recipient}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400 font-semibold font-mono">
                    Scheduled: {new Date(selectedEmail.scheduledAt || selectedEmail.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                  <div className="text-[11px] text-[#00b050] font-bold mt-0.5">
                    ETA: {getFormattedEta(selectedEmail.scheduledAt || selectedEmail.createdAt).relativeStr}
                  </div>
                </div>
              </div>

              <div className="text-slate-800 text-sm leading-relaxed space-y-4">
                <div
                  className="prose max-w-none text-slate-800 font-sans"
                  dangerouslySetInnerHTML={{ __html: selectedEmail.body }}
                />
              </div>

              {selectedEmail.etherealPreviewUrl && (
                <div className="pt-6 border-t border-slate-100 flex items-center space-x-3">
                  <a
                    href={selectedEmail.etherealPreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20"
                  >
                    <span>Open Ethereal Live Web Preview</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  <button
                    onClick={() => handleCopyText(selectedEmail.etherealPreviewUrl || '')}
                    className="p-2.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-semibold transition flex items-center space-x-1"
                  >
                    {isCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              )}
            </div>

          </motion.div>
        ) : (
          /* INBOX QUEUE LIST VIEW */
          <>
            <header className="p-6 border-b border-slate-100 flex items-center justify-between space-x-4">
              <div className="relative flex-1 max-w-2xl">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search recipient, subject, or message..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 rounded-full bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-semibold placeholder-slate-400 focus:bg-white focus:border-slate-300 focus:outline-none transition"
                />
              </div>

              <div className="flex items-center space-x-2">
                <motion.button
                  whileHover={{ rotate: 90 }}
                  onClick={() => fetchData()}
                  title="Refresh Data"
                  className="p-2.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00b050]' : ''}`} />
                </motion.button>
                <button
                  onClick={() => setIsSenderModalOpen(true)}
                  title="Sender Configuration"
                  className="p-2.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <Filter className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* LIVE QUEUE & RATE LIMIT STATUS BAR FOR SCHEDULED JOBS */}
            {activeTab === 'scheduled' && (
              <div className="px-6 py-3.5 bg-gradient-to-r from-emerald-50/80 via-teal-50/50 to-emerald-50/80 border-b border-emerald-100/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center space-x-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#00b050] animate-pulse" />
                  <span className="font-extrabold text-emerald-950">
                    Active Delivery Queue: {scheduledEmails.length} Email{scheduledEmails.length !== 1 ? 's' : ''} Pending
                  </span>
                </div>

                <div className="flex items-center space-x-4 text-emerald-900 font-semibold text-[11px]">
                  <span className="flex items-center space-x-1" title="Configured delay between consecutive emails">
                    <Timer className="w-3.5 h-3.5 text-[#00b050]" />
                    <span>Stagger: <strong>{delayBetweenEmails}s delay</strong></span>
                  </span>

                  <span className="flex items-center space-x-1" title="Configured hourly rate limit cap">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00b050]" />
                    <span>Hourly Cap: <strong>{hourlyLimit}/hr max</strong></span>
                  </span>

                  {scheduledEmails.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#00b050] text-white font-bold text-[10px] shadow-2xs">
                      Queue Finishes in ~{scheduledEmails.length * delayBetweenEmails}s
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Email List Feed */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loading && filteredList.length === 0 ? (
                /* Shimmer Skeletons */
                <div className="p-6 space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 rounded-xl border border-slate-100">
                      <div className="w-36 h-4 rounded-md bg-slate-200 shimmer-light" />
                      <div className="w-24 h-6 rounded-full bg-slate-200 shimmer-light" />
                      <div className="flex-1 h-4 rounded-md bg-slate-200 shimmer-light" />
                    </div>
                  ))}
                </div>
              ) : filteredList.length === 0 ? (
                <div className="p-16 text-center text-slate-400 space-y-3">
                  <Clock className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
                  <p className="text-sm font-bold text-slate-700">
                    No {activeTab} emails found.
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Click <strong>Compose Campaign</strong> on the left sidebar to schedule your reachouts!
                  </p>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {filteredList.map((email, idx) => {
                    const scheduledIso = email.scheduledAt || email.createdAt;
                    const { timeStr, relativeStr, isImmediate } = getFormattedEta(scheduledIso);
                    const isExpanded = expandedQueueInfo === email.id;

                    return (
                      <motion.div
                        key={email.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        whileHover={{ backgroundColor: 'rgba(248, 250, 252, 0.95)' }}
                        className="p-5 transition flex flex-col space-y-2 group cursor-pointer"
                        onClick={() => {
                          setSelectedEmail(email);
                          setViewMode('detail');
                        }}
                      >
                        <div className="flex items-center justify-between space-x-4">
                          <div className="flex items-center space-x-4 min-w-0 flex-1 pr-4">
                            {/* Recipient info */}
                            <div className="w-44 flex-shrink-0">
                              <span className="text-xs font-bold text-slate-900 truncate block">
                                To: {email.recipient.split('@')[0]}
                              </span>
                              <span className="text-[11px] text-slate-400 truncate block font-mono">
                                {email.recipient}
                              </span>
                            </div>

                            {/* Live Status & ETA Badge */}
                            <div className="flex-shrink-0 flex items-center space-x-2">
                              {email.status === 'FAILED' ? (
                                <span
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200"
                                  title={email.errorMessage || 'SMTP Delivery Failed'}
                                >
                                  <AlertCircle className="w-3 h-3 text-rose-600" />
                                  <span>FAILED</span>
                                </span>
                              ) : activeTab === 'scheduled' ? (
                                <div className="flex items-center space-x-2">
                                  {/* Prominent Delivery Time & ETA Badge */}
                                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#e8f7ee] text-[#00b050] border border-[#00b050]/30 shadow-2xs">
                                    <Clock className="w-3.5 h-3.5 text-[#00b050]" />
                                    <span>
                                      ETA: {timeStr} ({relativeStr})
                                    </span>
                                  </span>

                                  {/* Queue Order Pill */}
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-mono font-bold border border-slate-200">
                                    Queue #{idx + 1}
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200/60">
                                  Sent at {timeStr}
                                </span>
                              )}
                            </div>

                            {/* Subject & snippet */}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-700 truncate">
                                <span className="font-bold text-slate-900 mr-2">
                                  {email.subject}
                                </span>
                                <span className="text-slate-400 font-normal">
                                  - {email.body.replace(/<[^>]*>?/gm, '')}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Quick Actions */}
                          <div className="flex items-center space-x-2 flex-shrink-0">
                            {activeTab === 'scheduled' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedQueueInfo(isExpanded ? null : email.id);
                                }}
                                title="Inspect Queue Policy & Delivery Parameters"
                                className={`p-1.5 rounded-lg text-xs font-semibold transition ${
                                  isExpanded ? 'bg-[#00b050] text-white' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <HelpCircle className="w-4 h-4" />
                              </button>
                            )}

                            {email.status === 'FAILED' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRetryEmail(email.id);
                                }}
                                title="Retry Delivery Now"
                                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition flex items-center space-x-1 shadow-xs active:scale-95"
                              >
                                <RotateCw className="w-3 h-3" />
                                <span>Retry</span>
                              </button>
                            )}

                            {activeTab === 'scheduled' && email.status !== 'FAILED' && (
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSendNow(email.id);
                                }}
                                title="Bypass queue delay and send immediately"
                                className="px-3 py-1 rounded-lg bg-[#00b050] hover:bg-[#009b46] text-white text-[11px] font-bold transition flex items-center space-x-1 shadow-xs cursor-pointer"
                              >
                                <Zap className="w-3 h-3" />
                                <span>Send Now</span>
                              </motion.button>
                            )}

                            {email.etherealPreviewUrl && (
                              <a
                                href={email.etherealPreviewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                              >
                                <span>Ethereal Preview</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {activeTab === 'scheduled' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCancelEmail(email.id);
                                }}
                                title="Cancel Scheduled Job"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* INTERACTIVE EXPANDABLE QUEUE BREAKDOWN TOOLTIP/PANEL */}
                        <AnimatePresence>
                          {isExpanded && activeTab === 'scheduled' && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2 p-3 rounded-xl bg-slate-100/90 border border-slate-200/80 text-xs text-slate-700 space-y-1.5"
                            >
                              <div className="flex items-center justify-between font-bold text-slate-900 border-b border-slate-200/70 pb-1">
                                <span className="flex items-center space-x-1.5 text-[#00b050]">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Queue Item Breakdown & Limits Policy</span>
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">Job ID: {email.id.substring(0, 8)}</span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 font-medium text-[11px]">
                                <div className="p-2 rounded-lg bg-white border border-slate-200/60">
                                  <span className="text-slate-400 block text-[10px] font-bold">EXACT DISPATCH TIME</span>
                                  <span className="font-mono text-slate-900 font-bold">{timeStr}</span>
                                  <span className="text-slate-500 text-[10px] block">{relativeStr}</span>
                                </div>

                                <div className="p-2 rounded-lg bg-white border border-slate-200/60">
                                  <span className="text-slate-400 block text-[10px] font-bold">STAGGER DELAY APPLIED</span>
                                  <span className="font-mono text-[#00b050] font-bold">{delayBetweenEmails} sec pause</span>
                                  <span className="text-slate-500 text-[10px] block">Prevents bulk spam flag</span>
                                </div>

                                <div className="p-2 rounded-lg bg-white border border-slate-200/60">
                                  <span className="text-slate-400 block text-[10px] font-bold">HOURLY CAP STATUS</span>
                                  <span className="font-mono text-indigo-600 font-bold">{hourlyLimit} emails/hr cap</span>
                                  <span className="text-slate-500 text-[10px] block">Queue Pos #{idx + 1}</span>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </>
        )}

      </main>

      {/* Senders Configuration Modal */}
      <SenderModal
        isOpen={isSenderModalOpen}
        onClose={() => setIsSenderModalOpen(false)}
        senders={senders}
        onCreateCustomSender={handleCreateCustomSender}
        onCreateEtherealSender={handleCreateEtherealSender}
        onDeleteSender={handleDeleteSender}
      />

    </div>
  );
};
