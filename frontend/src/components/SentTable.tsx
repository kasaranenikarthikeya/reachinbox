import React, { useState } from 'react';
import { Email } from '../types';
import { CheckCircle2, AlertCircle, ExternalLink, RotateCcw, Loader2, MailCheck, Eye, X } from 'lucide-react';

interface SentTableProps {
  emails: Email[];
  onRetry: (id: string) => Promise<void>;
  loading: boolean;
}

export const SentTable: React.FC<SentTableProps> = ({
  emails,
  onRetry,
  loading,
}) => {
  const [previewEmail, setPreviewEmail] = useState<Email | null>(null);

  if (loading && emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        <p className="text-sm font-medium">Fetching email log history...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-3 glass-card rounded-2xl border border-slate-800">
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-500">
          <MailCheck className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-300">No Sent Emails History Yet</h3>
        <p className="text-xs text-slate-500 max-w-sm text-center">
          Once BullMQ worker finishes delivering scheduled emails via SMTP, detailed delivery receipts and Ethereal preview links will populate here automatically.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900/80 text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">Recipient</th>
                <th className="px-6 py-4">Subject</th>
                <th className="px-6 py-4">Delivered At</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Ethereal Preview</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {emails.map((email) => {
                const isSent = email.status === 'SENT';
                const sentDate = email.sentAt ? new Date(email.sentAt) : new Date(email.createdAt);

                return (
                  <tr key={email.id} className="hover:bg-slate-800/40 transition">
                    
                    {/* Recipient */}
                    <td className="px-6 py-4 font-mono font-medium text-slate-200">
                      {email.recipient}
                    </td>

                    {/* Subject */}
                    <td className="px-6 py-4 font-semibold text-slate-300 max-w-xs truncate">
                      {email.subject}
                    </td>

                    {/* Delivered At */}
                    <td className="px-6 py-4 text-xs text-slate-400">
                      {sentDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} ({sentDate.toLocaleDateString()})
                    </td>

                    {/* Status Badge */}
                    <td className="px-6 py-4">
                      {isSent ? (
                        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sent via SMTP</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30" title={email.errorMessage}>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                    </td>

                    {/* Ethereal Preview Button */}
                    <td className="px-6 py-4">
                      {email.etherealPreviewUrl ? (
                        <div className="flex items-center space-x-2">
                          <a
                            href={email.etherealPreviewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 border border-indigo-500/30 transition"
                          >
                            <span>Open Ethereal URL</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          <button
                            onClick={() => setPreviewEmail(email)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
                            title="Quick View Body"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600 font-mono">Standard SMTP</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      {!isSent && (
                        <button
                          onClick={() => onRetry(email.id)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/30 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick View Email Body Modal */}
      {previewEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-modal w-full max-w-xl rounded-2xl border border-slate-700 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">{previewEmail.subject}</h3>
                <p className="text-xs text-slate-400">To: {previewEmail.recipient}</p>
              </div>
              <button
                onClick={() => setPreviewEmail(null)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs text-slate-300 max-h-60 overflow-y-auto whitespace-pre-wrap">
              {previewEmail.body}
            </div>
            {previewEmail.etherealPreviewUrl && (
              <div className="flex justify-end pt-2">
                <a
                  href={previewEmail.etherealPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-2 px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 transition"
                >
                  <span>Open Full Rendered Email in Ethereal</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
