'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { CreditCard, Download } from 'lucide-react';
import api from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { formatCents, formatDate } from '@/lib/utils';
import { Button, Card, CardHeader, ErrorState, LoadingState, Notice, PageHeader } from '@/components/app';
import { billingChanged } from '@/components/admin/BillingBanner';
import { RecentSignInCancelled, useRecentSignIn } from '@/components/admin/RecentSignIn';
import { useLanguageStore } from '@/stores/languageStore';
import type { BillingOverview } from '@/types';

const fetchBilling = async () => (await api.get<BillingOverview>('/admin/billing')).data;

const apiError = (err: unknown) =>
  axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;

/**
 * The company's MultiRent subscription (ADR 21 in nexorarent-api): plan, status, next charge,
 * card and invoices. Owners manage it; saving a card and cancelling need a recent sign-in. With the
 * demo provider the owner picks a test card: no card number is ever typed here. Administrators see
 * it read-only (billing.view, ADR 24): the API leaves the card out and the changes are hidden.
 */
export default function BillingPage() {
  const { t } = useLanguageStore();
  const { guard, dialog: recentSignInDialog } = useRecentSignIn();
  const [billing, setBilling] = useState<BillingOverview | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchBilling()
      .then((data) => current && setBilling(data))
      .catch((err) => current && setLoadError(apiError(err) || t.billingLoadFailed));
    return () => {
      current = false;
    };
  }, [t.billingLoadFailed]);

  const downloadInvoice = async (invoice: BillingOverview['invoices'][number]) => {
    setError('');
    try {
      await downloadFile(`/admin/billing/invoices/${encodeURIComponent(invoice.id)}/pdf`, `${invoice.number}.pdf`);
    } catch {
      setError(t.billingPdfFailed);
    }
  };

  /** Runs a change; the API answers with the new overview, or an error such as a declined card. */
  const change = async (key: string, request: () => Promise<{ data: BillingOverview }>) => {
    setBusy(key);
    setError('');
    try {
      const { data } = await guard(request);
      setBilling(data);
    } catch (err) {
      if (!(err instanceof RecentSignInCancelled)) {
        setError(apiError(err) || 'Request failed');
        // A declined card is saved and its failed invoice recorded: show them.
        try {
          setBilling(await fetchBilling());
        } catch {
          // The error above is already shown.
        }
      }
    } finally {
      setBusy(null);
      billingChanged();
    }
  };

  if (loadError) return <ErrorState title={loadError} />;
  if (!billing) return <LoadingState />;

  const { plan, subscription: sub } = billing;
  const money = (cents: number) => formatCents(cents, plan.currency);
  const date = (value: string | null) => (value ? formatDate(value) : '—');
  const billable = sub.status !== 'complimentary';
  const overdue = sub.status === 'past_due' || sub.status === 'canceled';

  const statusLine = sub.cancel_at_period_end
    ? t.billingEndsOn.replace('{date}', date(sub.status === 'trialing' ? sub.trial_ends_at : sub.current_period_end))
    : {
        trialing: t.billingStatusTrialing.replace('{date}', date(sub.trial_ends_at)),
        active: t.billingStatusActive.replace('{date}', date(sub.current_period_end)),
        past_due: t.billingStatusPastDue.replace('{date}', date(sub.past_due_since)),
        canceled: t.billingStatusCanceled,
        complimentary: t.billingStatusComplimentary,
      }[sub.status];

  return (
    <div className="space-y-6">
      <PageHeader title={t.adminBillingLabel} description={t.billingSubtitle} />

      {!billing.billing_on && <Notice tone="info">{t.billingOff}</Notice>}
      {billing.billing_on && !billing.live && <Notice tone="warning">{t.billingDemoNotice}</Notice>}
      {billing.standing.value === 'grace' && (
        <Notice tone="warning">{t.billingGraceBanner.replace('{days}', String(billing.standing.grace_days_left ?? 0))}</Notice>
      )}
      {billing.standing.value === 'bookings_paused' && <Notice tone="danger">{t.billingPausedBanner}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{t.billingPlan}</p>
          <p className="mt-1 text-lg font-semibold text-ink">{plan.name}</p>
          <p className="text-sm text-slate-600">
            {t.billingPrice.replace('{base}', money(plan.base_price_cents)).replace('{branch}', money(plan.branch_price_cents))}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{t.billingStatus}</p>
          <p className="mt-1 text-lg font-semibold text-ink">{statusLine}</p>
          <p className="text-sm text-slate-600">{t.billingActiveBranches}: {billing.active_branches}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{t.billingNextCharge}</p>
          <p className="mt-1 text-lg font-semibold text-ink">
            {!billable
              ? t.billingNoNextCharge
              : overdue
                ? t.billingDueNow.replace('{amount}', money(billing.next_charge_cents))
                : billing.next_charge_at
                  ? t.billingNextChargeOn.replace('{amount}', money(billing.next_charge_cents)).replace('{date}', date(billing.next_charge_at))
                  : t.billingNoNextCharge}
          </p>
        </Card>
      </div>

      {billable && billing.billing_on && !billing.can_manage && <Notice tone="info">{t.billingViewOnly}</Notice>}

      {billable && billing.billing_on && billing.can_manage && (
        <Card>
          <CardHeader title={t.billingCard} />
          <div className="space-y-4 p-5">
            <p className="flex items-center gap-2 text-sm text-ink">
              <CreditCard className="h-4 w-4 text-ink-muted" aria-hidden />
              {sub.card_label ?? t.billingNoCard}
            </p>
            <div className="flex flex-wrap gap-2">
              {billing.test_cards.includes('approve') && (
                <Button variant="secondary" loading={busy === 'approve'} disabled={busy !== null}
                  onClick={() => change('approve', () => api.put<BillingOverview>('/admin/billing/card', { test_card: 'approve' }))}>
                  {t.billingUseApproveCard}
                </Button>
              )}
              {billing.test_cards.includes('decline') && (
                <Button variant="secondary" loading={busy === 'decline'} disabled={busy !== null}
                  onClick={() => change('decline', () => api.put<BillingOverview>('/admin/billing/card', { test_card: 'decline' }))}>
                  {t.billingUseDeclineCard}
                </Button>
              )}
              {(sub.status === 'past_due' || sub.status === 'canceled') && sub.card_label && (
                <Button loading={busy === 'pay'} disabled={busy !== null}
                  onClick={() => change('pay', () => api.post<BillingOverview>('/admin/billing/resume'))}>
                  {t.billingPayNow}
                </Button>
              )}
              {sub.cancel_at_period_end && (
                <Button loading={busy === 'resume'} disabled={busy !== null}
                  onClick={() => change('resume', () => api.post<BillingOverview>('/admin/billing/resume'))}>
                  {t.billingResume}
                </Button>
              )}
              {(sub.status === 'trialing' || sub.status === 'active' || sub.status === 'past_due') && !sub.cancel_at_period_end && (
                <Button variant="danger" loading={busy === 'cancel'} disabled={busy !== null}
                  onClick={() => window.confirm(t.billingCancelAsk) && change('cancel', () => api.post<BillingOverview>('/admin/billing/cancel'))}>
                  {t.billingCancel}
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title={t.billingInvoices} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-slate-50 text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">{t.billingInvoiceNumber}</th>
                <th className="px-4 py-3 font-medium">{t.billingInvoicePeriod}</th>
                <th className="px-4 py-3 font-medium">{t.billingInvoiceBranches}</th>
                <th className="px-4 py-3 font-medium">{t.billingInvoiceAmount}</th>
                <th className="px-4 py-3 font-medium">{t.billingStatus}</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">{t.billingInvoicePdf}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {billing.invoices.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-muted">{t.billingNoInvoices}</td></tr>
              )}
              {billing.invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="px-4 py-3 font-medium text-ink">{invoice.number}</td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(invoice.period_start)} – {formatDate(invoice.period_end)}</td>
                  <td className="px-4 py-3 text-slate-700">{invoice.branch_count}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{formatCents(invoice.total_cents, invoice.currency)}</td>
                  <td className="px-4 py-3">
                    {invoice.status === 'paid'
                      ? <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{t.billingPaid}</span>
                      : (
                        <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700" title={invoice.failure_reason ?? undefined}>
                          {t.billingFailed}
                        </span>
                      )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => downloadInvoice(invoice)}
                      aria-label={t.billingInvoicePdfLabel.replace('{number}', invoice.number)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      <Download className="h-3.5 w-3.5" aria-hidden /> {t.billingInvoicePdf}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {recentSignInDialog}
    </div>
  );
}
