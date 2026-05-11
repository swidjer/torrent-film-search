'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect, Suspense, useMemo } from 'react';
import Image from 'next/image';
import Header from '@/components/Header';
import type { TorrentResult, TrackerLink } from '@/lib/torrents';
import { getPosterUrl } from '@/lib/tmdb';
import { useSession } from 'next-auth/react';

function TorrentsContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const router = useRouter();
  const query = searchParams.get('q') || '';
  const movieId = searchParams.get('movieId');
  const posterFromUrl = searchParams.get('poster') || null;
  const titleFromUrl = searchParams.get('title') || null;
  const yearFromUrl = searchParams.get('year') || null;
  const [torrents, setTorrents] = useState<TorrentResult[]>([]);
  const [trackerLinks, setTrackerLinks] = useState<TrackerLink[]>([]);
  const [movieInfo, setMovieInfo] = useState<{ title: string; poster: string | null; year: string } | null>(
    titleFromUrl
      ? { title: titleFromUrl, poster: posterFromUrl, year: yearFromUrl || '' }
      : null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'seeders' | 'size' | 'date'>('seeders');
  const [hasTorrserver, setHasTorrserver] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  useEffect(() => {
    if (session?.user) {
      fetch('/api/profile')
        .then((res) => res.ok ? res.json() : {})
        .then((data: Record<string, unknown>) => setHasTorrserver(!!data.torrserver_url))
        .catch(() => {});
    }
  }, [session]);

  const sendToTorrserver = async (torrent: TorrentResult, index: number) => {
    if (!session?.user) {
      router.push('/login');
      return;
    }
    if (!hasTorrserver) {
      setToast({ message: 'Сначала привяжите Torrserver в настройках профиля', type: 'info' });
      return;
    }
    if (!torrent.magnetUrl) {
      if (torrent.downloadUrl) {
        setToast({ message: 'Нет magnet-ссылки. Скачайте Torrent-Файл', type: 'info' });
      } else {
        setToast({ message: 'У торрента нет ссылки для загрузки', type: 'error' });
      }
      return;
    }
    setSendingId(index);
    try {
      const res = await fetch('/api/torrserver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          magnet: torrent.magnetUrl,
          title: torrent.title 
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setToast({ message: `Ошибка: ${err?.error || res.status}`, type: 'error' });
      } else {
        setToast({ message: 'Торрент отправлен в Torrserver', type: 'success' });
      }
    } catch {
      setToast({ message: 'Ошибка сети, не удалось отправить на Torrserver', type: 'error' });
    } finally {
      setSendingId(null);
    }
  };

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  useEffect(() => {
    if (!query) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const fetchTorrents = fetch(`/api/torrents?q=${encodeURIComponent(query)}`)
      .then((res) => res.json())
      .then((data) => {
        setTorrents(data.torrents || []);
        setTrackerLinks(data.trackerLinks || []);
      });

    const fetchMovie = (movieId && !titleFromUrl)
      ? fetch(`/api/movie/${movieId}`)
          .then((res) => res.json())
          .then((data) => {
            if (data.title || data.name) {
              setMovieInfo({
                title: data.title || data.name,
                poster: data.poster_path || null,
                year: (data.release_date || data.first_air_date || '').split('-')[0] || '',
              });
            }
          })
          .catch(() => {})
      : Promise.resolve();

    Promise.allSettled([fetchTorrents, fetchMovie]).finally(() => {
      setIsLoading(false);
    });
  }, [query, movieId, titleFromUrl]);

  const filteredTorrents = useMemo(
    () => torrents.filter((t) => (filter === 'all' ? true : t.source === filter)),
    [torrents, filter]
  );

  const sortedTorrents = useMemo(() => {
    return [...filteredTorrents].sort((a, b) => {
      if (sortBy === 'seeders') return b.seeders - a.seeders;
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'date') return new Date(b.publishDateRaw).getTime() - new Date(a.publishDateRaw).getTime();
      return 0;
    });
  }, [filteredTorrents, sortBy]);

  const sources = [...new Set(torrents.map((t) => t.source))];

  // Torrserver integration removed

  return (
    <>
      {movieInfo && (
        <div className="flex flex-col md:flex-row gap-6 mb-8 p-6 card">
          <div className="relative w-32 h-48 flex-shrink-0 rounded overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            <Image
              src={getPosterUrl(movieInfo.poster)}
              alt={movieInfo.title}
              fill
              className="object-cover"
              sizes="128px"
            />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{movieInfo.title}</h1>
            {movieInfo.year && <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{movieInfo.year}</p>}
            <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
              Найдено {torrents.length} торрентов
            </p>
          </div>
        </div>
      )}

      {!movieInfo && (
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>
            Торренты для <span style={{ color: 'var(--accent)' }}>&quot;{query}&quot;</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            {torrents.length > 0 ? `Найдено ${torrents.length} торрентов` : 'Поиск торрентов на трекерах'}
          </p>
        </div>
      )}

      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-lg shadow-lg flex items-center gap-3 transition-all"
          style={{
            background: toast.type === 'success' ? '#166534' : toast.type === 'error' ? '#991b1b' : '#1e3a5f',
            color: '#fff',
          }}
        >
          <span className="text-sm">{toast.message}</span>
          {toast.type === 'info' && (
            <button
              onClick={() => router.push('/profile/torrserver')}
              className="text-xs px-2 py-1 rounded underline"
              style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}
            >
              Настроить
            </button>
          )}
          <button onClick={() => setToast(null)} className="text-xs opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {!isLoading && session?.user && !hasTorrserver && torrents.length > 0 && (
        <div className="mb-4 p-3 rounded-lg flex items-center gap-3" style={{ background: 'var(--accent-soft)', border: '1px solid rgba(196,168,130,0.2)' }}>
          <svg className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--accent)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Привяжите Torrserver, чтобы отправлять торренты одной кнопкой
          </span>
          <button
            onClick={() => router.push('/profile/torrserver')}
            className="text-xs px-3 py-1 rounded ml-auto"
            style={{ background: 'var(--accent)', color: 'var(--bg-primary)' }}
          >
            Настроить
          </button>
        </div>
      )}

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-20">
          <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="mt-4" style={{ color: 'var(--text-secondary)' }}>Ищем торренты...</p>
        </div>
      )}

      {!isLoading && torrents.length > 0 && (
        <>
          <div className="mb-6 flex flex-wrap gap-4 items-center">
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className="badge px-3 py-1.5 cursor-pointer transition-all duration-200"
                style={filter === 'all'
                  ? { background: 'var(--accent)', color: 'var(--bg-primary)', border: '1px solid var(--accent)' }
                  : { background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid rgba(196, 168, 130, 0.2)' }
                }
              >
                Все ({torrents.length})
              </button>
              {sources.map((source) => (
                <button
                  key={source}
                  onClick={() => setFilter(source)}
                  className="badge px-3 py-1.5 cursor-pointer transition-all duration-200"
                  style={filter === source
                    ? { background: 'var(--accent)', color: 'var(--bg-primary)', border: '1px solid var(--accent)' }
                    : { background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid rgba(196, 168, 130, 0.2)' }
                  }
                >
                  {source} ({torrents.filter((t) => t.source === source).length})
                </button>
              ))}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Сортировка:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'seeders' | 'size' | 'date')}
                className="rounded px-3 py-1.5 text-sm focus:outline-none transition-colors"
                style={{ background: 'var(--bg-input)', border: '1px solid var(--input-border)', color: 'var(--text-primary)' }}
                onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent)'; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--input-border)'; }}
              >
                <option value="seeders">По сидам</option>
                <option value="size">По размеру</option>
                <option value="date">По дате</option>
              </select>
            </div>
          </div>

          <div className="card">
            <div className="torrent-header" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 0.8fr 0.8fr 1.2fr', alignItems: 'center', padding: '12px 20px' }}>
              <div style={{ fontWeight: 600 }}>Название</div>
              <div style={{ fontWeight: 600 }}>Источник</div>
              <div style={{ fontWeight: 600 }}>Размер</div>
              <div style={{ fontWeight: 600 }}>Сиды</div>
              <div style={{ fontWeight: 600 }}>Личи</div>
              <div style={{}}></div>
            </div>

            {sortedTorrents.map((torrent, index) => (
  <div key={index} className="torrent-row" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr .8fr .8fr 1.2fr', alignItems: 'center', padding: '12px 20px' }}>
                <div className="torrent-cell" style={{ minWidth: 0 }}>
                  <p className="text-sm truncate" style={{ color: 'var(--text-primary)' }} title={torrent.title}>
                    {torrent.title}
                  </p>
                  {torrent.publishDate && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{torrent.publishDate}</p>
                  )}
                </div>
                <div className="torrent-cell">
                  <span className="badge badge-source">{torrent.source}</span>
                </div>
                <div className="torrent-cell" style={{ color: 'var(--text-secondary)' }}>{torrent.size}</div>
                <div className="torrent-cell">
                  <span className="badge badge-seeders">{torrent.seeders}</span>
                </div>
                <div className="torrent-cell">
                  <span className="badge badge-leechers">{torrent.leechers}</span>
                </div>
                <div className="torrent-cell" style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => sendToTorrserver(torrent, index)}
                    disabled={sendingId === index}
                    className="text-xs px-2 py-1 rounded transition-opacity hover:opacity-80"
                    style={{
                      background: sendingId === index ? 'var(--bg-tertiary)' : 'var(--accent)',
                      color: 'var(--bg-primary)',
                      opacity: sendingId === index ? 0.6 : 1,
                    }}
                  >
                    {sendingId === index ? '...' : 'Отправить'}
                  </button>
                  {torrent.magnetUrl ? (
                    <a href={torrent.magnetUrl} className="text-sm" style={{ color: 'var(--accent)' }}>
                      Magnet
                    </a>
                  ) : torrent.downloadUrl ? (
                    <a href={torrent.downloadUrl} target="_blank" rel="noopener noreferrer" className="text-sm" style={{ color: 'var(--accent)' }}>
                      Скачать
                    </a>
                  ) : (
                    <span className="text-sm" style={{ color: 'var(--text-muted)' }}>—</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {!isLoading && torrents.length === 0 && (
        <div className="space-y-6">
          <div className="card p-8 text-center">
            <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <h3 className="text-xl font-semibold mb-2" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>Торренты не найдены</h3>
            <p className="mb-6" style={{ color: 'var(--text-secondary)' }}>
              Проверьте, что в Jackett добавлены и настроены трекеры, или найдите вручную:
            </p>
            <a
              href={`https://rutracker.org/forum/tracker.php?nm=${encodeURIComponent(query)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              Найти на Rutracker
            </a>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>Другие трекеры</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { name: 'Rutor', url: `http://rutor.info/search/0/1/000/0/${encodeURIComponent(query)}`, icon: 'R' },
                { name: 'Kinozal', url: `http://kinozal.tv/browse.php?s=${encodeURIComponent(query)}&c=1001&o=5`, icon: 'K' },
                { name: 'NNMClub', url: `https://nnmclub.to/forum/tracker.php?nm=${encodeURIComponent(query)}`, icon: 'N' },
                { name: 'Bitru', url: `https://bitru.org/search/?q=${encodeURIComponent(query)}`, icon: 'B' },
              ].map((tracker) => (
                <a
                  key={tracker.name}
                  href={tracker.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative overflow-hidden rounded border transition-all duration-200"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--accent)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; }}
                >
                  <div className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded flex items-center justify-center font-bold flex-shrink-0" style={{ background: 'var(--bg-tertiary)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
                      {tracker.icon}
                    </div>
                    <span className="text-sm font-semibold transition-colors" style={{ color: 'var(--text-primary)' }}>
                      {tracker.name}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function TorrentsPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-6xl mx-auto px-4 py-8">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-20">
              <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className="mt-4" style={{ color: 'var(--text-secondary)' }}>Загрузка...</p>
            </div>
          }
        >
          <TorrentsContent />
        </Suspense>
      </main>
    </div>
  );
}
