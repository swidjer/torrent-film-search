'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect } from 'react';
import Header from '@/components/Header';
import SearchBar from '@/components/SearchBar';
import Image from 'next/image';
import { getPosterUrl } from '@/lib/tmdb';
import Link from 'next/link';
import MultiCriteriaRating from '@/components/MultiCriteriaRating';
import * as XLSX from 'xlsx';

interface RatedMovie {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  rating: number;
  ratingScript: number | null;
  ratingVisual: number | null;
  ratingSound: number | null;
  year: string;
  createdAt: string;
}

export default function Home() {
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState<'home' | 'friends' | 'ratings'>('home');
  const [ratedMovies, setRatedMovies] = useState<RatedMovie[]>([]);
  const [isLoadingRatings, setIsLoadingRatings] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingMovieId, setEditingMovieId] = useState<number | null>(null);
  const [editRatings, setEditRatings] = useState<{ script: number | null; visual: number | null; sound: number | null }>({ script: null, visual: null, sound: null });
  const itemsPerPage = 10;

  const handleUpdateRating = async (movie: RatedMovie) => {
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tmdbId: movie.tmdbId,
          ratingScript: editRatings.script,
          ratingVisual: editRatings.visual,
          ratingSound: editRatings.sound,
          title: movie.title,
          posterPath: movie.posterPath,
          year: movie.year,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.cleared) {
          setRatedMovies((prev) => prev.filter((m) => m.tmdbId !== movie.tmdbId));
        } else {
          setRatedMovies((prev) =>
            prev.map((m) =>
              m.tmdbId === movie.tmdbId
                ? { ...m, rating: data.average?.average || 0, ratingScript: editRatings.script, ratingVisual: editRatings.visual, ratingSound: editRatings.sound }
                : m
            )
          );
        }
        setEditingMovieId(null);
      }
    } catch (error) {
      console.error('Failed to update rating:', error);
    }
  };

  const handleExportExcel = () => {
    const data = ratedMovies.map((m) => ({
      'Название': m.title,
      'Дата оценки': new Date(m.createdAt).toLocaleDateString('ru-RU'),
      'Сценарий': m.ratingScript ?? '-',
      'Визуал': m.ratingVisual ?? '-',
      'Звук': m.ratingSound ?? '-',
      'Общая оценка': m.rating ?? '-',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Оценки');
    XLSX.writeFile(wb, 'my-ratings.xlsx');
  };

  useEffect(() => {
    if (activeTab === 'ratings' && session?.user?.id) {
      setCurrentPage(1);
      setIsLoadingRatings(true);
      fetch(`/api/user/ratings?userId=${session.user.id}`)
        .then((res) => res.json())
        .then((data) => {
          setRatedMovies(data.ratings || []);
          setIsLoadingRatings(false);
        })
        .catch(() => setIsLoadingRatings(false));
    }
  }, [activeTab, session?.user?.id]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {status === 'authenticated' && session?.user ? (
        <main className="max-w-7xl mx-auto px-4 py-8 flex-1">
          <div className="flex justify-center gap-1 mb-8 p-1 rounded w-fit mx-auto" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
            <button
              onClick={() => setActiveTab('home')}
              className="px-5 py-2 rounded text-sm font-medium whitespace-nowrap"
              style={activeTab === 'home'
                ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
                : { color: 'var(--text-muted)', background: 'transparent' }
              }
            >
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                Главная
              </span>
            </button>
            <button
              onClick={() => setActiveTab('friends')}
              className="px-5 py-2 rounded text-sm font-medium whitespace-nowrap"
              style={activeTab === 'friends'
                ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
                : { color: 'var(--text-muted)', background: 'transparent' }
              }
            >
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Друзья
              </span>
            </button>
            <button
              onClick={() => setActiveTab('ratings')}
              className="px-5 py-2 rounded text-sm font-medium whitespace-nowrap"
              style={activeTab === 'ratings'
                ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
                : { color: 'var(--text-muted)', background: 'transparent' }
              }
            >
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
                Оценки
              </span>
            </button>
          </div>

          {activeTab === 'home' && (
            <div className="flex flex-col items-center justify-center min-h-[50vh]">
              <div className="text-center">
                <h1 className="text-4xl md:text-5xl font-bold mb-4" style={{ fontFamily: 'var(--font-playfair, serif)' }}>
                  Привет, <span style={{ color: 'var(--accent)' }}>{session.user.name}</span>!
                </h1>
                <p className="text-lg max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                  Найди фильм и скачай с любого трекера
                </p>
              </div>
            </div>
          )}

          {activeTab === 'friends' && (
            <div className="min-h-[50vh]">
              <h2 className="text-2xl font-bold mb-6" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>Друзья</h2>
              <div className="card p-8 text-center">
                <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="text-lg mb-4" style={{ color: 'var(--text-secondary)' }}>У тебя пока нет друзей</p>
                <Link href="/friends" className="btn-primary inline-flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Найти друзей
                </Link>
              </div>
            </div>
          )}

          {activeTab === 'ratings' && (
            <div className="min-h-[50vh]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>Мои оценки</h2>
                {ratedMovies.length > 0 && (
                  <button onClick={handleExportExcel} className="btn-secondary flex items-center gap-2 text-sm py-1.5 px-3">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Экспорт в Excel
                  </button>
                )}
              </div>

              {isLoadingRatings && (
                <div className="flex items-center justify-center py-20">
                  <svg className="animate-spin h-8 w-8" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
              )}

              {!isLoadingRatings && ratedMovies.length === 0 && (
                <div className="card p-8 text-center">
                  <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                  <p className="text-lg mb-4" style={{ color: 'var(--text-secondary)' }}>Ты ещё не оценил ни одного фильма</p>
                  <Link href="/" className="btn-primary inline-flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    Найти фильм
                  </Link>
                </div>
              )}

              {!isLoadingRatings && ratedMovies.length > 0 && (
                <div className="space-y-4">
                  {ratedMovies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((movie) => (
                    <div key={movie.tmdbId} className="card flex items-center gap-6 p-6 cursor-pointer transition-all duration-200">
                      <div className="relative w-32 h-48 flex-shrink-0 rounded overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                        <Image
                          src={getPosterUrl(movie.posterPath)}
                          alt={movie.title}
                          fill
                          className="object-cover"
                          sizes="120px"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xl font-semibold truncate" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{movie.title}</h3>
                        <p className="text-base mt-1" style={{ color: 'var(--text-secondary)' }}>{movie.year}</p>
                        <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
                          Оценено: {new Date(movie.createdAt).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </p>
                        {editingMovieId === movie.tmdbId ? (
                          <div className="mt-4 p-4 rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                            <MultiCriteriaRating
                              ratingScript={editRatings.script}
                              ratingVisual={editRatings.visual}
                              ratingSound={editRatings.sound}
                              onRate={(script, visual, sound) => setEditRatings({ script, visual, sound })}
                              size="sm"
                            />
                            <div className="flex gap-2 mt-3">
                              <button onClick={() => handleUpdateRating(movie)} className="btn-primary text-sm py-1 px-3">
                                Сохранить
                              </button>
                              <button onClick={() => setEditingMovieId(null)} className="btn-secondary text-sm py-1 px-3">
                                Отмена
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                      {editingMovieId !== movie.tmdbId && (
                        <>
                          <div className="flex-shrink-0 text-center">
                            <div className="font-bold px-5 py-2 rounded text-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid rgba(196, 168, 130, 0.2)' }}>
                              {movie.rating ? `${movie.rating}/10` : '-'}
                            </div>
                            {movie.ratingScript !== null && (
                              <div className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                                <span className="text-green-400">С: {movie.ratingScript}</span>
                                <span className="mx-1">|</span>
                                <span className="text-blue-400">В: {movie.ratingVisual}</span>
                                <span className="mx-1">|</span>
                                <span className="text-purple-400">З: {movie.ratingSound}</span>
                              </div>
                            )}
                          </div>
                          <button
                            onClick={() => { setEditingMovieId(movie.tmdbId); setEditRatings({ script: movie.ratingScript, visual: movie.ratingVisual, sound: movie.ratingSound }); }}
                            className="flex-shrink-0 text-sm px-3 py-1.5 rounded transition-colors"
                            style={{ color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-tertiary)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                          >
                            Изменить
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
              
              {ratedMovies.length > itemsPerPage && (
                <div className="flex justify-center gap-2 mt-8">
                  {Array.from({ length: Math.ceil(ratedMovies.length / itemsPerPage) }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-4 py-2 rounded transition-all ${currentPage === page ? 'btn-primary' : 'card'}`}
                      style={currentPage !== page ? { border: '1px solid var(--border)' } : {}}
                    >
                      {page}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      ) : (
        <main className="max-w-7xl mx-auto px-4 py-16 flex-1">
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="text-center mb-12">
              <h1 className="text-4xl md:text-6xl font-bold mb-4" style={{ fontFamily: 'var(--font-playfair, serif)' }}>
                <span style={{ color: 'var(--text-primary)' }}>Torrent</span>
                <span style={{ color: 'var(--accent)' }}>Film</span>
              </h1>
              <p className="text-lg md:text-xl max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                Поиск фильмов с различных торрент-трекеров. Находите фильмы, смотрите обложки, ставьте оценки и скачивайте.
              </p>
            </div>

            <SearchBar />

            <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              <div className="p-4 rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-3xl font-bold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-playfair, serif)' }}>4+</div>
                <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Трекера</div>
              </div>
              <div className="p-4 rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-playfair, serif)' }}>TMDB</div>
                <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Обложки и описания</div>
              </div>
              <div className="p-4 rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-3xl font-bold" style={{ color: 'var(--accent)', fontFamily: 'var(--font-playfair, serif)' }}>10</div>
                <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Система оценок</div>
              </div>
              <div className="p-4 rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-3xl font-bold" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-playfair, serif)' }}>RU</div>
                <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Русский язык</div>
              </div>
            </div>
          </div>
        </main>
      )}

      <footer className="border-t mt-auto" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          TorrentFilm © 2026. Поиск по торрент-трекерам: Rutracker, Rutor, Kinozal, Bitru
        </div>
      </footer>
    </div>
  );
}
