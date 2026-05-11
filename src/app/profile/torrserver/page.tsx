'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import Header from '@/components/Header';

function TorrserverContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (status === 'authenticated') {
      (async () => {
        try {
          const res = await fetch('/api/profile');
          if (!res.ok) return;
          const data = await res.json();
          setUrl(data.torrserver_url || '');
          setLogin(data.torrserver_login || '');
          setPassword(data.torrserver_password || '');
        } catch {
          // ignore
        }
      })();
    }
  }, [status]);

  const save = async () => {
    if (status !== 'authenticated') {
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ torrserver_url: url || null, torrserver_login: login || null, torrserver_password: password || null }),
      });
      if (!res.ok) {
        return;
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex justify-center">
        <div className="card p-6" style={{ maxWidth: '720px', width: '100%' }}>
          <p style={{ color: 'var(--text-muted)' }}>Загрузка...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="flex justify-center">
        <div className="card p-6" style={{ maxWidth: '720px', width: '100%' }}>
          <p style={{ color: 'var(--text-muted)' }}>Перенаправление на страницу входа...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <div className="card p-6" style={{ maxWidth: '720px', width: '100%' }}>
        <h3 className="text-xl mb-4 text-center" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>Torrserver привязка</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm mb-1" style={{ color: 'var(--text-muted)' }}>URL Torrserver</label>
            <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://ip:port" className="input-search w-full py-2" />
          </div>
          <div>
            <label className="block text-sm mb-1" style={{ color: 'var(--text-muted)' }}>Логин (опционально)</label>
            <input type="text" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="admin" className="input-search w-full py-2" />
          </div>
          <div>
            <label className="block text-sm mb-1" style={{ color: 'var(--text-muted)' }}>Пароль (опционально)</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="" className="input-search w-full py-2" />
          </div>
        </div>
        <div className="flex justify-center mt-4">
          <button onClick={save} className="btn-primary" disabled={loading}>{loading ? 'Сохранение...' : 'Сохранить'}</button>
        </div>
      </div>
    </div>
  );
}

export default function TorrserverPage() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-8 flex-1">
        <Suspense fallback={
          <div className="flex justify-center">
            <div className="card p-6" style={{ maxWidth: '720px', width: '100%' }}>
              <p style={{ color: 'var(--text-muted)' }}>Загрузка...</p>
            </div>
          </div>
        }>
          <TorrserverContent />
        </Suspense>
      </main>
    </div>
  );
}