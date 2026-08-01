import React, { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import Papa from 'papaparse';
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
  Quote,
  Link as LinkIcon,
  Undo,
  Redo,
  Upload,
  AlertCircle,
  FileText,
  Sparkles,
  Zap,
} from 'lucide-react';

interface DashboardProps {
  user: User | null;
  onLogout: () => void;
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

  // Fetch Data
  const fetchData = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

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
      fetchData();
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  // Handle Dynamic File / Image Upload
  const handleAttachmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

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

  const removeAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    setCsvFileName('');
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
      setTimeout(fetchData, 1000);
    } catch (err) {
      console.error('Failed to trigger Send Now:', err);
    }
  };

  const handleCreateCustomSender = async (data: any) => {
    await senderApi.createSender(data);
    await fetchData();
  };

  const handleCreateEtherealSender = async () => {
    await senderApi.createDemoEtherealSender();
    await fetchData();
  };

  const handleDeleteSender = async (id: string) => {
    await senderApi.deleteSender(id);
    await fetchData();
  };

  const handleCancelEmail = async (id: string) => {
    await emailApi.cancelEmail(id);
    if (selectedEmail?.id === id) {
      setSelectedEmail(null);
      setViewMode('list');
    }
    await fetchData();
  };

  const handleRetryEmail = async (id: string) => {
    try {
      await emailApi.retryFailedEmail(id);
      await fetchData();
    } catch (err) {
      console.error('Failed to retry email:', err);
    }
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
    <div className="min-h-screen bg-white text-slate-800 flex font-sans">
      
      {/* LEFT SIDEBAR */}
      <aside className="w-72 flex-shrink-0 border-r border-slate-200 p-6 flex flex-col justify-between bg-white min-h-screen">
        
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight font-serif">
              OMG
            </h1>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                socketConnected ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'
              }`}
              title={socketConnected ? 'Realtime Socket Connected' : 'Connecting Socket'}
            />
          </div>

          <div className="flex items-center space-x-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/80 transition cursor-pointer">
            <img
              src={
                user?.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
              }
              alt={user?.name || 'User'}
              className="w-9 h-9 rounded-full object-cover border border-slate-200"
            />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-slate-900 truncate">
                {user?.name || 'Oliver Brown'}
              </h4>
              <p className="text-[11px] text-slate-400 truncate">
                {user?.email || 'oliver.brown@domain.io'}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </div>

          <button
            onClick={() => {
              setViewMode('compose');
              setSelectedEmail(null);
            }}
            className={`w-full py-2.5 px-4 rounded-full border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-sm font-bold transition flex items-center justify-center space-x-2 shadow-sm ${
              viewMode === 'compose' ? 'bg-[#e8f7ee]' : ''
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Compose</span>
          </button>

          <div className="space-y-1 pt-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-2">
              CORE
            </p>

            <button
              onClick={() => {
                setActiveTab('scheduled');
                setSelectedEmail(null);
                setViewMode('list');
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'scheduled' && viewMode === 'list'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Clock className="w-4 h-4 text-slate-500" />
                <span>Scheduled</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 text-slate-700">
                {scheduledEmails.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('sent');
                setSelectedEmail(null);
                setViewMode('list');
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'sent' && viewMode === 'list'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <SendIcon className="w-4 h-4 text-slate-500" />
                <span>Sent</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 text-slate-700">
                {sentEmails.length}
              </span>
            </button>
          </div>

        </div>

        <div className="pt-6 border-t border-slate-100 space-y-2">
          <button
            onClick={() => setIsSenderModalOpen(true)}
            className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <Mail className="w-4 h-4 text-emerald-600" />
            <span>Manage Senders ({senders.length})</span>
          </button>

          <button
            onClick={onLogout}
            className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
          >
            <X className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>

      </aside>

      {/* RIGHT MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        
        {viewMode === 'compose' ? (
          /* FIGMA COMPOSE NEW EMAIL PAGE */
          <div className="flex-1 flex flex-col min-h-0 bg-white relative">
            
            {/* Header Action Bar */}
            <header className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-4 min-w-0">
                <button
                  onClick={() => setViewMode('list')}
                  className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                  title="Back to Inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold text-slate-900">
                  Compose New Email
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

                <button
                  onClick={() => handleSendCampaign()}
                  disabled={loading}
                  className="px-6 py-1.5 rounded-full border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-xs font-bold transition shadow-sm disabled:opacity-50"
                >
                  {loading ? 'Scheduling...' : 'Send Campaign'}
                </button>
              </div>
            </header>

            {/* Form Fields Area */}
            <div className="flex-1 overflow-y-auto p-8 max-w-4xl space-y-6">
              
              {isEtherealSender && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between shadow-xs">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>
                      <strong>Notice:</strong> Using <strong>Ethereal Test Sender</strong>. Generates a live web preview. To send directly to real Gmail inboxes, click <strong>Manage Senders</strong> below to add your Gmail SMTP!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSenderModalOpen(true)}
                    className="ml-3 px-3 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] hover:bg-amber-700 transition flex-shrink-0"
                  >
                    + Add Gmail SMTP
                  </button>
                </div>
              )}

              {formError && (
                <div className="flex items-center space-x-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* From Row */}
              <div className="flex items-center space-x-4 text-xs font-semibold text-slate-400">
                <span className="w-16">From</span>
                <div className="flex-1 flex items-center space-x-3">
                  {senders.length > 0 ? (
                    <select
                      value={composeSenderId}
                      onChange={(e) => setComposeSenderId(e.target.value)}
                      className="px-4 py-2 rounded-full bg-[#f4f4f5] border border-transparent text-slate-800 text-xs font-medium focus:bg-white focus:border-slate-300 focus:outline-none cursor-pointer"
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
                      className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition"
                    >
                      + Generate Ethereal Sender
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

              {/* To Row with Figma Green Recipient Chips */}
              <div className="flex items-center space-x-4 text-xs font-semibold text-slate-400">
                <span className="w-16">To</span>
                <div className="flex-1 flex items-center justify-between border-b border-slate-100 pb-1.5">
                  
                  <div
                    className="flex-1 flex flex-wrap items-center gap-2 cursor-pointer min-h-[28px]"
                    onClick={() => setIsEditingRecipients(true)}
                  >
                    {!isEditingRecipients && parsedRecipientList.length > 0 ? (
                      <>
                        {parsedRecipientList.slice(0, 3).map((email, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center px-3 py-1 rounded-full border border-[#00b050] text-[#00b050] bg-[#e8f7ee] text-xs font-mono font-medium shadow-xs"
                          >
                            {email}
                          </span>
                        ))}

                        {parsedRecipientList.length > 3 && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-[#00b050] text-[#00b050] bg-[#e8f7ee] text-xs font-bold">
                            +{parsedRecipientList.length - 3}
                          </span>
                        )}
                      </>
                    ) : (
                      <input
                        type="text"
                        autoFocus={isEditingRecipients}
                        placeholder="recipient@example.com, same@gmail.com..."
                        value={composeRecipients}
                        onBlur={() => setIsEditingRecipients(false)}
                        onChange={(e) => setComposeRecipients(e.target.value)}
                        className="flex-1 bg-transparent text-slate-800 text-xs placeholder-slate-400 focus:outline-none"
                      />
                    )}
                  </div>

                  <label className="flex items-center space-x-1 text-xs font-bold text-[#00b050] hover:text-[#009b46] cursor-pointer pl-2 flex-shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{csvFileName ? csvFileName : 'Upload List'}</span>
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
                <span className="w-16">Subject</span>
                <input
                  type="text"
                  placeholder="Subject"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="flex-1 py-1.5 bg-transparent border-b border-slate-100 text-slate-800 text-xs placeholder-slate-400 focus:border-slate-300 focus:outline-none font-medium"
                />
              </div>

              {/* Campaign Sending Speed & Rate Limits Section */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 mt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#00b050]" />
                    <span>Delivery Rate & Protection Settings</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Prevents spam flags & protects sender reputation
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Delay Between Emails */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200/70 shadow-xs">
                    <div>
                      <div className="flex items-center space-x-1">
                        <span className="text-xs font-bold text-slate-700">Stagger Delay</span>
                        <span className="text-[10px] text-slate-400" title="Pauses sending between consecutive emails so mail servers treat your campaign as natural messages rather than automated spam blasts.">
                          (ℹ️ pause per email)
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">Wait time between 2 emails</p>
                    </div>

                    <div className="flex items-center space-x-1.5 pl-2">
                      <input
                        type="number"
                        min="0"
                        max="3600"
                        value={delayBetweenEmails}
                        onChange={(e) => setDelayBetweenEmails(parseInt(e.target.value, 10) || 0)}
                        className="w-16 px-2.5 py-1 rounded-md bg-slate-100 text-slate-900 font-mono text-center text-xs font-bold focus:bg-white focus:border-[#00b050] focus:outline-none border border-slate-200"
                      />
                      <span className="text-xs font-semibold text-slate-500">sec</span>
                    </div>
                  </div>

                  {/* Hourly Rate Limit */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200/70 shadow-xs">
                    <div>
                      <div className="flex items-center space-x-1">
                        <span className="text-xs font-bold text-slate-700">Hourly Limit</span>
                        <span className="text-[10px] text-slate-400" title="Maximum emails allowed per 60 minutes. If reached, ReachInbox automatically pauses & resumes next hour without losing emails.">
                          (ℹ️ max cap/hr)
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">Max sending cap per hour</p>
                    </div>

                    <div className="flex items-center space-x-1.5 pl-2">
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        value={hourlyLimit}
                        onChange={(e) => setHourlyLimit(parseInt(e.target.value, 10) || 100)}
                        className="w-16 px-2.5 py-1 rounded-md bg-slate-100 text-slate-900 font-mono text-center text-xs font-bold focus:bg-white focus:border-[#00b050] focus:outline-none border border-slate-200"
                      />
                      <span className="text-xs font-semibold text-slate-500">/hr</span>
                    </div>
                  </div>
                </div>

                {/* Dynamic Exception & Warning Notices */}
                <div className="space-y-1.5 pt-1">
                  {delayBetweenEmails < 2 && (
                    <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span>
                        <strong>Low Delay Warning ({delayBetweenEmails}s):</strong> Sending without stagger delay increases risk of spam detection by Google/Outlook. Recommended: 2+ seconds.
                      </span>
                    </div>
                  )}

                  {delayBetweenEmails > 60 && (
                    <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-800 text-[11px] font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>
                        <strong>Long Stagger Notice ({delayBetweenEmails}s):</strong> Campaign emails will be spaced out by {Math.round(delayBetweenEmails / 60)} minute(s) each.
                      </span>
                    </div>
                  )}

                  {hourlyLimit > 500 && (
                    <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span>
                        <strong>High Hourly Limit Warning ({hourlyLimit}/hr):</strong> Ensure your SMTP provider (e.g. Gmail / SendGrid) permits high volume to avoid provider account blocks.
                      </span>
                    </div>
                  )}

                  {hourlyLimit < 5 && (
                    <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-800 text-[11px] font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>
                        <strong>Low Hourly Cap Notice ({hourlyLimit}/hr):</strong> ReachInbox will dispatch up to {hourlyLimit} email(s) per hour and automatically defer remaining emails to subsequent hours.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Rich Text Editor Area */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/50 shadow-sm mt-4">
                <div className="flex flex-wrap items-center gap-2 p-3 bg-white border-b border-slate-200 text-slate-400">
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Undo className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Redo className="w-4 h-4" />
                  </button>

                  <div className="h-4 w-px bg-slate-200 mx-1" />

                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Bold className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Italic className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Underline className="w-4 h-4" />
                  </button>

                  <div className="h-4 w-px bg-slate-200 mx-1" />

                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <List className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <ListOrdered className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <Quote className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 rounded hover:text-slate-700 hover:bg-slate-100">
                    <LinkIcon className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  rows={8}
                  placeholder="Type Your Message..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full p-4 bg-transparent text-slate-800 text-xs font-sans placeholder-slate-400 focus:outline-none resize-none"
                />
              </div>

              {/* DYNAMIC ATTACHMENT THUMBNAIL */}
              {attachedFile && (
                <div className="pt-2 animate-fadeIn">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Attachment Preview
                  </p>
                  <div className="w-40 rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 relative shadow-sm group">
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
                    <div className="p-2.5 flex items-center justify-between bg-white border-t border-slate-100">
                      <div className="min-w-0 flex-1 pr-1">
                        <p className="text-xs font-bold text-slate-800 truncate" title={attachedFile.name}>
                          {attachedFile.name}
                        </p>
                        <p className="text-[11px] text-slate-400">{attachedFile.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={removeAttachment}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition flex-shrink-0"
                        title="Remove Attachment"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* SEND LATER POPOVER CARD */}
            {showSendLater && (
              <div className="absolute top-20 right-8 z-30 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  Send Later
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
                      className="w-full pl-3 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                    <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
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
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs transition ${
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
                    className="px-4 py-1.5 rounded-full border-2 border-[#00b050] text-[#00b050] hover:bg-[#e8f7ee] text-xs font-bold transition shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

          </div>
        ) : selectedEmail ? (
          /* FIGMA EMAIL DETAIL VIEW */
          <div className="flex-1 flex flex-col min-h-0 bg-white">
            <header className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-4 min-w-0">
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                  title="Back to Inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold text-slate-900 truncate">
                  {selectedEmail.subject}
                </h2>
              </div>

              <div className="flex items-center space-x-3 text-slate-400">
                {activeTab === 'scheduled' && (
                  <button
                    onClick={() => handleSendNow(selectedEmail.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#00b050] text-white text-xs font-bold hover:bg-[#009b46] transition flex items-center space-x-1.5"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Send Now</span>
                  </button>
                )}

                <button className="p-2 rounded-full hover:text-amber-500 hover:bg-slate-100 transition">
                  <Star className="w-4 h-4" />
                </button>
                {activeTab === 'scheduled' && (
                  <button
                    onClick={() => handleCancelEmail(selectedEmail.id)}
                    className="p-2 rounded-full hover:text-rose-600 hover:bg-slate-100 transition"
                    title="Delete Email"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button className="p-2 rounded-full hover:text-slate-700 hover:bg-slate-100 transition">
                  <Archive className="w-4 h-4" />
                </button>
                <img
                  src={
                    user?.avatar ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
                  }
                  alt={user?.name || 'User'}
                  className="w-7 h-7 rounded-full border border-slate-200"
                />
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-8 sm:p-12 space-y-8 max-w-4xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-[#00b050] text-white font-bold flex items-center justify-center text-sm shadow-sm">
                    {selectedEmail.sender?.name?.charAt(0) || 'A'}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                      <span>{selectedEmail.sender?.name || 'Amanda Clark'}</span>
                      <span className="text-xs font-normal text-slate-400 font-mono">
                        &lt;{selectedEmail.sender?.fromEmail || 'sender@example.com'}&gt;
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 flex items-center space-x-1">
                      <span>to {selectedEmail.recipient}</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-400 font-medium">
                  {new Date(selectedEmail.scheduledAt || selectedEmail.createdAt).toLocaleDateString(
                    [],
                    { month: 'short', day: 'numeric' }
                  )}
                  ,{' '}
                  {new Date(selectedEmail.scheduledAt || selectedEmail.createdAt).toLocaleTimeString(
                    [],
                    { hour: '2-digit', minute: '2-digit' }
                  )}
                </div>
              </div>

              <div className="text-slate-800 text-sm leading-relaxed space-y-4">
                <div
                  className="prose max-w-none text-slate-800 font-sans"
                  dangerouslySetInnerHTML={{ __html: selectedEmail.body }}
                />
              </div>

              {selectedEmail.etherealPreviewUrl && (
                <div className="pt-4">
                  <a
                    href={selectedEmail.etherealPreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20"
                  >
                    <span>Open Ethereal Rendered SMTP View</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>

          </div>
        ) : (
          /* INBOX LIST VIEW */
          <>
            <header className="p-6 border-b border-slate-100 flex items-center justify-between space-x-4">
              <div className="relative flex-1 max-w-2xl">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search recipient, subject, or message..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 rounded-full bg-[#f4f4f5] border border-transparent text-slate-800 text-xs placeholder-slate-400 focus:bg-white focus:border-slate-300 focus:outline-none transition"
                />
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={fetchData}
                  title="Refresh Data"
                  className="p-2.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
                </button>
                <button
                  onClick={() => setIsSenderModalOpen(true)}
                  title="Sender Configuration"
                  className="p-2.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <Filter className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Email Rows Feed */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {filteredList.length === 0 ? (
                <div className="p-16 text-center text-slate-400 space-y-3">
                  <p className="text-sm font-medium">
                    No {activeTab} emails found.
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Click <strong>Compose</strong> on the left sidebar to schedule a campaign!
                  </p>
                </div>
              ) : (
                filteredList.map((email) => {
                  const scheduledDate = new Date(email.scheduledAt || email.createdAt);
                  const formattedTime = scheduledDate.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const dayStr = scheduledDate.toLocaleDateString([], {
                    weekday: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={email.id}
                      className="p-5 hover:bg-slate-50/80 transition flex items-center justify-between group cursor-pointer"
                      onClick={() => {
                        setSelectedEmail(email);
                        setViewMode('detail');
                      }}
                    >
                      <div className="flex items-center space-x-4 min-w-0 flex-1 pr-4">
                        <div className="w-44 flex-shrink-0">
                          <span className="text-xs font-bold text-slate-900 truncate block">
                            To: {email.recipient.split('@')[0]}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate block font-mono">
                            {email.recipient}
                          </span>
                        </div>

                        <div className="flex-shrink-0">
                          {email.status === 'FAILED' ? (
                            <span
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200"
                              title={email.errorMessage || 'SMTP Delivery Failed'}
                            >
                              <AlertCircle className="w-3 h-3 text-rose-600" />
                              <span>FAILED</span>
                            </span>
                          ) : activeTab === 'scheduled' ? (
                            <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#fff3e0] text-[#e65100]">
                              <Clock className="w-3 h-3 text-[#f57c00]" />
                              <span>
                                {dayStr} {formattedTime}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              Sent
                            </span>
                          )}
                        </div>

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

                      <div className="flex items-center space-x-2 flex-shrink-0">
                        {email.status === 'FAILED' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRetryEmail(email.id);
                            }}
                            title="Retry Delivery Now"
                            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition flex items-center space-x-1 shadow-xs"
                          >
                            <RotateCw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        )}

                        {activeTab === 'scheduled' && email.status !== 'FAILED' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSendNow(email.id);
                            }}
                            title="Send Immediately Now"
                            className="px-3 py-1 rounded-lg bg-[#00b050] hover:bg-[#009b46] text-white text-[11px] font-bold transition flex items-center space-x-1 shadow-xs"
                          >
                            <Zap className="w-3 h-3" />
                            <span>Send Now</span>
                          </button>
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

                        <Star className="w-4 h-4 text-slate-300 group-hover:text-amber-400 transition" />
                      </div>
                    </div>
                  );
                })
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
