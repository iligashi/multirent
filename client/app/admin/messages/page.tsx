'use client';

import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { formatDateTime, cn } from '@/lib/utils';
import { Mail, MailOpen, X } from 'lucide-react';
import type { ContactMessage } from '@/types';
import { useLanguageStore } from '@/stores/languageStore';
import { BulkBar, SelectBox, runBulk, useSelection, type BulkOutcome } from '@/components/admin/BulkActions';

export default function AdminMessagesPage() {
  const { t } = useLanguageStore();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ContactMessage | null>(null);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const { data } = await api.get('/admin/messages');
        setMessages(data.messages);
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, []);

  const markRead = async (id: string) => {
    try {
      await api.put(`/admin/messages/${id}/read`);
      setMessages(prev => prev.map(m => m.id === id ? { ...m, is_read: true } : m));
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const openMessage = (msg: ContactMessage) => {
    setSelected(msg);
    if (!msg.is_read) markRead(msg.id);
  };

  const unreadCount = messages.filter(m => !m.is_read).length;

  const selection = useSelection(useMemo(() => messages.map(m => m.id), [messages]));
  const bulkActions = [{ label: t.bulkMarkRead, run: (ids: string[]) => runBulk('/admin/messages/bulk/read', ids) }];
  const applyRead = (outcomes: BulkOutcome[]) => {
    const read = new Set(outcomes.filter(o => o.ok).map(o => o.id));
    setMessages(prev => prev.map(m => read.has(m.id) ? { ...m, is_read: true } : m));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.messages}</h1>
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => <div key={i} className="bg-white rounded-xl p-4 animate-pulse h-16" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.messages}</h1>
        {unreadCount > 0 && (
          <span className="px-2.5 py-0.5 bg-primary text-white text-xs font-semibold rounded-full">{unreadCount} new</span>
        )}
      </div>

      <BulkBar selection={selection} actions={bulkActions} onDone={applyRead} />

      {messages.length === 0 ? (
        <div className="bg-card rounded-xl border border-line shadow-sm p-12 text-center">
          <Mail className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-ink-muted">{t.noMessagesYet}</p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-line shadow-sm divide-y divide-line">
          <div className="flex items-center gap-4 px-6 py-2.5 bg-slate-50/80">
            <SelectBox checked={selection.allSelected} onChange={selection.toggleAll} label={t.bulkSelectAll} />
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t.messages}</span>
          </div>
          {messages.map(msg => (
            <div key={msg.id} className={cn('flex items-start gap-4 pl-6', !msg.is_read && 'bg-blue-50/50')}>
              <div className="pt-[1.15rem]">
                <SelectBox checked={selection.selected.includes(msg.id)} onChange={() => selection.toggle(msg.id)}
                  label={t.bulkSelectRow.replace('{name}', msg.name)} />
              </div>
              <button
                onClick={() => openMessage(msg)}
                className="flex-1 min-w-0 text-left pr-6 py-4 hover:bg-slate-50 transition-colors flex items-start gap-4"
              >
                <div className="mt-0.5">
                  {msg.is_read ? <MailOpen className="w-5 h-5 text-slate-400" /> : <Mail className="w-5 h-5 text-primary" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={cn('text-sm truncate', !msg.is_read ? 'font-semibold text-ink' : 'font-medium text-slate-700')}>{msg.name}</p>
                    <span className="text-xs text-slate-400 whitespace-nowrap">{formatDateTime(msg.created_at)}</span>
                  </div>
                  <p className="text-sm text-slate-600 truncate">{msg.subject || t.noSubject}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{msg.message}</p>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Message detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-line">
              <h2 className="text-base font-semibold text-ink">{selected.subject || 'No subject'}</h2>
              <button onClick={() => setSelected(null)} className="p-1 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5 text-ink-muted" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-ink-muted">{t.from}</p><p className="font-medium">{selected.name}</p></div>
                <div><p className="text-ink-muted">{t.email}</p><p className="font-medium">{selected.email}</p></div>
                {selected.phone && <div><p className="text-ink-muted">{t.phone}</p><p className="font-medium">{selected.phone}</p></div>}
                <div><p className="text-ink-muted">{t.date}</p><p className="font-medium">{formatDateTime(selected.created_at)}</p></div>
              </div>
              <div className="border-t border-line pt-4">
                <p className="text-sm text-ink-muted mb-2">{t.message}</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{selected.message}</p>
              </div>
              <div className="border-t border-line pt-4 flex gap-3">
                <a href={`mailto:${selected.email}`} className="px-4 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary-hover">{t.replyViaEmail}</a>
                {selected.phone && (
                  <a href={`https://wa.me/${selected.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="px-4 py-2.5 bg-green-500 text-white text-sm font-semibold rounded-lg hover:bg-green-600">WhatsApp</a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
