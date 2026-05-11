'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import Header from '@/components/Header';
import MovieCard from '@/components/MovieCard';
import type { TmdbMovie, TmdbTVShow } from '@/lib/tmdb';

function SearchContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const [results, setResults] = useState<(TmdbMovie | TmdbTVShow)[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    fetch(`/api/search?q=${encodeURIComponent(query)}`)
      .then(async (res) => {
        if (!res.ok) {
          try {
            const data = await res.json();
            throw new Error(data.details || data.error || 'Failed to search');
          } catch {
            throw new Error(`Failed to search (${res.status})`);
          }
        }
        try {
          return res.json();
        } catch {
          throw new Error('Invalid response from server');
        }
      })
      .then((data) => {
        const filtered = (data.results || []).filter(
          (item: { media_type: string }) => item.media_type === 'movie' || item.media_type === 'tv'
        );
        setResults(filtered);
        setIsLoading(false);
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
        console.error('Search error:', message);
        setError(message);
        setIsLoading(false);
      });
  }, [query]);

  return (
    <>
      <h1 className="text-2xl font-bold mb-6" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>
        Результаты поиска: <span style={{ color: 'var(--accent)' }}>&quot;{query}&quot;</span>
      </h1>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-20">
          <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="mt-4" style={{ color: 'var(--text-secondary)' }}>Ищем фильмы и сериалы...</p>
        </div>
      )}

      {error && (
        <div className="text-center py-12">
          <p className="text-lg" style={{ color: 'var(--danger)' }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && results.length === 0 && (
        <div className="text-center py-12">
          <p className="text-lg" style={{ color: 'var(--text-secondary)' }}>Ничего не найдено</p>
          <p className="mt-2" style={{ color: 'var(--text-muted)' }}>Попробуйте другой запрос</p>
        </div>
      )}

      <div className="space-y-6">
        {results.map((item) => (
          <MovieCard key={item.id} item={item} />
        ))}
      </div>
    </>
  );
}

export default function SearchPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-4xl mx-auto px-4 py-8">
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
          <SearchContent />
        </Suspense>
      </main>
    </div>
  );
}
