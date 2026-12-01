'use client';

import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { Mail, Lock } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useLanguageStore } from '@/stores/languageStore';

/** Sign-in for a company's staff, separate from the store's customer sign-in. */
export default function StaffLoginPage() {
  const { t } = useLanguageStore();
  const router = useRouter();
  const { staffLogin } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await staffLogin(email, password);
      router.push('/admin');
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
      setError(message || 'Login failed');
    }
    setLoading(false);
  };

  return (
    <div className="px-6 min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-outfit font-bold text-3xl text-white mb-2">{t.staffSignInTitle}</h1>
          <p className="text-text-secondary">{t.staffSignInSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-bg-secondary border border-border rounded-xl p-6 space-y-5">
          {error && <p className="text-error text-sm bg-error/10 px-4 py-2 rounded">{error}</p>}
          <Input label={t.email} type="email" icon={Mail} value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" />
          <Input label={t.password} type="password" icon={Lock} value={password} onChange={e => setPassword(e.target.value)} placeholder={t.yourPassword} />
          <Button type="submit" size="lg" className="w-full" loading={loading}>{t.signIn}</Button>
        </form>
      </div>
    </div>
  );
}
