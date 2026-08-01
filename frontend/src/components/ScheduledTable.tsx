import React from 'react';
import { Email } from '../types';
import { Clock, Trash2, Loader2, AlertCircle, Inbox } from 'lucide-react';

interface ScheduledTableProps {
  emails: Email[];
  onCancel: (id: string) => Promise<void>;
  loading: boolean;
}

export const ScheduledTable: React.FC<ScheduledTableProps> = ({
  emails,
  onCancel,
  loading,
}) => {
  if (loading && emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p className="text-sm font-medium">Fetching scheduled queue...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-3 glass-card rounded-2xl border border-slate-800">
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-500">
          <Inbox className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-300">No Emails Currently Scheduled</h3>
        <p className="text-xs text-slate-500 max-w-sm text-center">
          Schedule your first reachout campaign using the "Schedule Campaign" button above. Emails will appear here in real-time as BullMQ queues them.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-900/80 text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
            <tr>
              <th className="px-6 py-4">Recipient</th>
              <th className="px-6 py-4">Subject</th>
              <th className="px-6 py-4">Scheduled For</th>
              <th className="px-6 py-4">Sender</th>
              <th className="px-6 py-4">Live Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {emails.map((email) => {
              const scheduledDate = new Date(email.scheduledAt);
              const isProcessing = email.status === 'PROCESSING';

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

                  {/* Scheduled For */}
                  <td className="px-6 py-4 text-xs text-slate-400">
                    <div className="flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{scheduledDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                      <span className="text-slate-600">({scheduledDate.toLocaleDateString()})</span>
                    </div>
                  </td>

                  {/* Sender */}
                  <td className="px-6 py-4 text-xs text-slate-400">
                    {email.sender?.name || email.senderId}
                  </td>

                  {/* Live Status Badge */}
                  <td className="px-6 py-4">
                    {isProcessing ? (
                      <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending SMTP...</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping"></span>
                        <span>BullMQ Delayed</span>
                      </span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => onCancel(email.id)}
                      title="Cancel Scheduled Job"
                      className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
