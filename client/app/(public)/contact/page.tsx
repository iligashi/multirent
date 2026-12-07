'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Phone, Mail, MessageCircle, Send, Clock, ExternalLink } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { toast } from '@/components/ui/Toast';
import { useLanguageStore } from '@/stores/languageStore';
import { useStorefront } from '@/components/layout/StorefrontProvider';
import { fullAddress, mapsHref, telHref, whatsappHref } from '@/lib/storefrontProfile';
import type { Branch } from '@/types';

const actionClass =
  'flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors';

export default function ContactPage() {
  const { t } = useLanguageStore();
  const profile = useStorefront();
  const { contact, hours } = profile;
  const address = fullAddress(profile);
  const phoneHref = telHref(contact.phone);
  const chatHref = whatsappHref(contact.whatsapp, t.whatsappGreeting);
  const [branches, setBranches] = useState<Branch[]>([]);

  useEffect(() => {
    api.get('/branches').then((r) => setBranches(r.data.branches ?? [])).catch(() => {});
  }, []);

  const details = [
    address && { icon: MapPin, title: t.ourOffice, detail: address, href: mapsHref(address) },
    phoneHref && { icon: Phone, title: t.phone, detail: contact.phone, href: phoneHref },
    contact.email && { icon: Mail, title: t.email, detail: contact.email, href: `mailto:${contact.email}` },
    (hours.weekday || hours.weekend) && {
      icon: Clock,
      title: t.workingHours,
      detail: [hours.weekday && `${t.weekdays}: ${hours.weekday}`, hours.weekend && `${t.weekends}: ${hours.weekend}`]
        .filter(Boolean)
        .join(' · '),
      href: null,
    },
  ].filter((item): item is { icon: typeof MapPin; title: string; detail: string; href: string | null } => Boolean(item));
  const hasInfo = details.length > 0 || branches.length > 0 || Boolean(chatHref || phoneHref);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  const isValidPhone = (phone: string): boolean => {
    if (!phone) return true; // optional
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    return /^\+?\d{8,15}$/.test(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.phone && !isValidPhone(form.phone)) {
      setPhoneError(t.validPhoneError);
      return;
    }
    setLoading(true);
    try {
      await api.post('/contact', form);
      toast.success(t.messageSent);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch {
      toast.error(t.messageFailed);
    }
    setLoading(false);
  };

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }));

  return (
    <div className="pt-28 pb-16 px-6">
      <div className="max-w-[1280px] mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-16">
          <p className="text-accent text-sm font-semibold mb-3">{t.contactUs}</p>
          <h1 className="font-semibold tracking-tight text-4xl text-text-primary mb-4">{t.getInTouch}</h1>
          <p className="text-text-secondary max-w-xl mx-auto">
            {profile.name} · {t.contactSubtitle}
          </p>
        </motion.div>

        <div className={hasInfo ? 'grid grid-cols-1 lg:grid-cols-2 gap-12' : 'mx-auto max-w-2xl'}>
          {/* Contact Info */}
          <div className={hasInfo ? 'space-y-6' : 'hidden'}>
            {details.map(item => (
              <div key={item.title} className="flex items-start gap-4 p-5 bg-white border border-border rounded-2xl shadow-sm">
                <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center shrink-0">
                  <item.icon className="w-5 h-5 text-accent" aria-hidden />
                </div>
                <div>
                  <p className="text-text-primary font-medium">{item.title}</p>
                  {item.href ? (
                    <a
                      href={item.href}
                      {...(item.href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="text-text-secondary text-sm hover:text-accent"
                    >
                      {item.detail}
                    </a>
                  ) : (
                    <p className="text-text-secondary text-sm">{item.detail}</p>
                  )}
                </div>
              </div>
            ))}

            {/* Quick action buttons */}
            {(chatHref || phoneHref) && (
              <div className="flex gap-4">
                {chatHref && (
                  <a href={chatHref} target="_blank" rel="noopener noreferrer" className={`${actionClass} border border-border bg-white text-text-primary hover:bg-bg-tertiary`}>
                    <MessageCircle className="w-4 h-4" aria-hidden /> WhatsApp
                  </a>
                )}
                {phoneHref && (
                  <a href={phoneHref} className={`${actionClass} bg-accent text-white hover:bg-accent-hover`}>
                    <Phone className="w-4 h-4" aria-hidden /> {t.callUs}
                  </a>
                )}
              </div>
            )}

            {/* The company's own pickup locations, each with a map link. */}
            {branches.length > 0 && (
              <div className="bg-white border border-border rounded-2xl shadow-sm p-5">
                <h2 className="text-text-primary font-semibold mb-4">{t.whereToFindUs}</h2>
                <ul className="divide-y divide-border">
                  {branches.map((branch) => {
                    const where = [branch.address, branch.city].filter(Boolean).join(', ');
                    const query = branch.lat != null && branch.lng != null ? `${branch.lat},${branch.lng}` : where || branch.name;
                    return (
                      <li key={branch.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <div className="flex items-start gap-3">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                          <div>
                            <p className="text-sm font-medium text-text-primary">{branch.name}</p>
                            {where && <p className="text-sm text-text-secondary">{where}</p>}
                          </div>
                        </div>
                        <a
                          href={mapsHref(query)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent hover:underline"
                        >
                          {t.openInMaps} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Contact Form */}
          <form onSubmit={handleSubmit} className="bg-white border border-border rounded-2xl shadow-sm p-6 space-y-5">
            <h3 className="font-semibold text-text-primary text-xl mb-2">{t.sendUsMessage}</h3>
            <div className="grid grid-cols-2 gap-4">
              <Input label={t.name} value={form.name} onChange={set('name')} placeholder={t.yourName} />
              <Input
                label={t.phone}
                type="tel"
                value={form.phone}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '' || /^[+\d\s\-()]*$/.test(val)) {
                    setForm(prev => ({ ...prev, phone: val }));
                    setPhoneError('');
                  }
                }}
                onBlur={() => {
                  if (form.phone && !isValidPhone(form.phone)) {
                    setPhoneError(t.validPhoneError);
                  } else {
                    setPhoneError('');
                  }
                }}
                error={phoneError}
                placeholder="+383 44 123 456"
              />
            </div>
            <Input label={t.email} type="email" value={form.email} onChange={set('email')} placeholder="your@email.com" />
            <Input label={t.subject} value={form.subject} onChange={set('subject')} placeholder={t.rentalInquiry} />
            <div>
              <label className="text-text-secondary text-sm font-medium mb-2 block">{t.message}</label>
              <textarea
                value={form.message}
                onChange={set('message')}
                rows={5}
                placeholder={t.howCanWeHelp}
                className="w-full bg-surface border border-border rounded px-4 py-2.5 text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 resize-none"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              <Send className="w-4 h-4 mr-2" /> {t.sendMessage}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
