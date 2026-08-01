import React, { useState } from 'react';
import Papa from 'papaparse';
import { Sender, SchedulePayload } from '../types';
import { X, Upload, Send, AlertCircle, Clock, ShieldAlert, Sparkles } from 'lucide-react';

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  senders: Sender[];
  onSchedule: (payload: SchedulePayload) => Promise<void>;
  onAddDemoSender: () => Promise<void>;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({
  isOpen,
  onClose,
  senders,
  onSchedule,
  onAddDemoSender,
}) => {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rawRecipients, setRawRecipients] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [selectedSenderId, setSelectedSenderId] = useState('');
  const [startTimeType, setStartTimeType] = useState<'now' | 'custom'>('now');
  const [customStartTime, setCustomStartTime] = useState('');
  const [delayBetweenEmails, setDelayBetweenEmails] = useState(5);
  const [hourlyLimit, setHourlyLimit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const currentSenderId = selectedSenderId || (senders.length > 0 ? senders[0].id : '');

  const getParsedRecipients = (): string[] => {
    return rawRecipients
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes('@'));
  };

  const parsedRecipients = getParsedRecipients();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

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
        setRawRecipients(uniqueRecipients.join('\n'));
      },
      error: (err) => {
        setError('Failed to parse CSV file: ' + err.message);
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (parsedRecipients.length === 0) {
      setError('Please provide at least one valid recipient email address');
      return;
    }
    if (!subject.trim()) {
      setError('Subject is required');
      return;
    }
    if (!body.trim()) {
      setError('Email body is required');
      return;
    }
    if (!currentSenderId) {
      setError('Please select an active Sender or generate an Ethereal test sender');
      return;
    }

    setLoading(true);
    try {
      await onSchedule({
        subject,
        body,
        recipients: parsedRecipients,
        startTime: startTimeType === 'custom' && customStartTime ? customStartTime : undefined,
        delayBetweenEmails,
        hourlyLimit,
        senderId: currentSenderId,
      });
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to schedule campaign');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto font-sans">
      <div className="bg-white w-full max-w-3xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Compose & Schedule Reachout</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-center space-x-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Sender Select */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              From Sender (SMTP)
            </label>
            {senders.length === 0 ? (
              <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                <span className="text-xs font-medium">No active sender profile. Create a test Ethereal sender with 1-click:</span>
                <button
                  type="button"
                  onClick={onAddDemoSender}
                  className="px-3 py-1.5 text-xs font-bold bg-[#00b050] hover:bg-[#009b46] text-white rounded-lg transition"
                >
                  + Add Ethereal Sender
                </button>
              </div>
            ) : (
              <select
                value={currentSenderId}
                onChange={(e) => setSelectedSenderId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                {senders.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.fromEmail})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Subject Line
            </label>
            <input
              type="text"
              placeholder="e.g. Meeting follow-up - Scheduled"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Recipients & CSV Import */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Recipients ({parsedRecipients.length} emails detected)
              </label>

              <label className="flex items-center space-x-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{csvFileName ? csvFileName : 'Import CSV File'}</span>
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={3}
              placeholder="Paste email addresses separated by commas or newlines..."
              value={rawRecipients}
              onChange={(e) => setRawRecipients(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Email Body */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Email Body (HTML / Text)
            </label>
            <textarea
              rows={5}
              placeholder="Hi {{name}}, just wanted to follow up on our meeting..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Delay & Rate Limit Controls */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>Queue & Rate Limit Settings</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Start Sending
                </label>
                <div className="flex items-center space-x-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setStartTimeType('now')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition ${
                      startTimeType === 'now'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Send Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartTimeType('custom')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition ${
                      startTimeType === 'custom'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Schedule Time
                  </button>
                </div>

                {startTimeType === 'custom' && (
                  <input
                    type="datetime-local"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Stagger Delay (Seconds)
                </label>
                <input
                  type="number"
                  min="0"
                  max="3600"
                  value={delayBetweenEmails}
                  onChange={(e) => setDelayBetweenEmails(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1 flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    <span>Hourly Rate Limit per Sender</span>
                  </span>
                  <span className="text-emerald-700 font-bold">{hourlyLimit} emails/hr</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Submit Actions */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-[#00b050] hover:bg-[#009b46] text-white text-xs font-bold transition shadow-md shadow-emerald-600/20 disabled:opacity-50"
            >
              {loading ? (
                <span>Scheduling Queue...</span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Start Campaign ({parsedRecipients.length})</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
