'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { getPosterUrl, getGenreName } from '@/lib/tmdb';
import type { TmdbMovie, TmdbTVShow } from '@/lib/tmdb';
import StarRating from './StarRating';
import MultiCriteriaRating from './MultiCriteriaRating';
import ExternalRatings from './ExternalRatings';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

interface MovieCardProps {
  item: TmdbMovie | TmdbTVShow;
}

export default function MovieCard({ item }: MovieCardProps) {
  const { data: session } = useSession();
  const [userRatingScript, setUserRatingScript] = useState<number | null>(null);
  const [userRatingVisual, setUserRatingVisual] = useState<number | null>(null);
  const [userRatingSound, setUserRatingSound] = useState<number | null>(null);
  const [userComment, setUserComment] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [averageRating, setAverageRating] = useState<{ average: number; averageScript: number; averageVisual: number; averageSound: number; count: number }>({ average: 0, averageScript: 0, averageVisual: 0, averageSound: 0, count: 0 });
  const [externalRatings, setExternalRatings] = useState<{ kinopoiskRating: number | null; kinopoiskVotes: number | null; imdbRating: number | null; imdbVotes: number | null } | null>(null);
  const [friendRatings, setFriendRatings] = useState<{ username: string; ratingScript: number | null; ratingVisual: number | null; ratingSound: number | null; comment: string }[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRated, setIsRated] = useState(false);
  const router = useRouter();

  const isMovie = 'title' in item;
  const title = isMovie ? item.title : item.name;
  const originalTitle = isMovie ? (item as TmdbMovie).original_title : (item as TmdbTVShow).original_name;
  const releaseDate = isMovie ? (item as TmdbMovie).release_date : (item as TmdbTVShow).first_air_date;
  const overview = item.overview;
  const posterPath = item.poster_path;
  const voteAverage = item.vote_average;
  const voteCount = item.vote_count;
  const genreIds = item.genre_ids;
  const mediaType = isMovie ? 'movie' : 'tv';

  useEffect(() => {
    fetch(`/api/rating?tmdbId=${item.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.userRating) {
          setUserRatingScript(data.userRating.ratingScript);
          setUserRatingVisual(data.userRating.ratingVisual);
          setUserRatingSound(data.userRating.ratingSound);
          setUserComment(data.userRating.comment || '');
          setCommentInput(data.userRating.comment || '');
          if (data.userRating.ratingScript !== null) setIsRated(true);
        }
        if (data.average) setAverageRating(data.average);
        if (data.externalRatings) setExternalRatings(data.externalRatings);
        if (data.friendRatings) setFriendRatings(data.friendRatings);
      })
      .catch(() => {});

    fetch(`/api/external-ratings?tmdbId=${item.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.kinopoiskRating !== null || data.imdbRating !== null) {
          setExternalRatings(data);
        }
      })
      .catch(() => {});
  }, [item.id]);

  const handleClearRating = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tmdbId: item.id, ratingScript: 0, ratingVisual: 0, ratingSound: 0 }),
      });
      const data = await res.json();
      if (data.success) {
        setUserRatingScript(null);
        setUserRatingVisual(null);
        setUserRatingSound(null);
        setUserComment('');
        setCommentInput('');
        setIsRated(false);
        setAverageRating(data.average);
      }
    } catch (error) {
      console.error('Failed to clear rating:', error);
    }
  };

  const handleRate = async (ratingScript: number | null, ratingVisual: number | null, ratingSound: number | null) => {
    console.log('[handleRate] Sending rating:', { ratingScript, ratingVisual, ratingSound });
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tmdbId: item.id,
          ratingScript,
          ratingVisual,
          ratingSound,
          mediaType,
          title,
          posterPath: posterPath || '',
          year,
          comment: commentInput,
        }),
      });
      console.log('[handleRate] Response status:', res.status);
      const data = await res.json();
      console.log('[handleRate] Response data:', data);
      if (data.success) {
        console.log('[handleRate] Setting state...');
        setUserRatingScript(ratingScript);
        setUserRatingVisual(ratingVisual);
        setUserRatingSound(ratingSound);
        setUserComment(commentInput);
        if (ratingScript !== null || ratingVisual !== null || ratingSound !== null) setIsRated(true);
        setAverageRating(data.average);
        console.log('[handleRate] State updated');
      } else {
        console.log('[handleRate] No success in response, data:', data);
      }
    } catch (error) {
      console.error('Failed to save rating:', error);
    }
  };

  const handleSaveComment = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tmdbId: item.id,
          ratingScript: userRatingScript || 0,
          ratingVisual: userRatingVisual || 0,
          ratingSound: userRatingSound || 0,
          mediaType,
          title,
          posterPath: posterPath || '',
          year,
          comment: commentInput,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setUserComment(commentInput);
      }
    } catch (error) {
      console.error('Failed to save comment:', error);
    }
  };

  const handleFindTorrents = () => {
    const searchQuery = originalTitle || title;
    const params = new URLSearchParams({
      q: searchQuery,
      movieId: String(item.id),
      poster: posterPath || '',
      title: title,
      year: year,
    });
    router.push(`/torrents?${params.toString()}`);
  };

  const year = releaseDate ? releaseDate.split('-')[0] : '';
  const genres = genreIds?.slice(0, 3).map(getGenreName).join(', ') || '';
  const hasAnyRating = userRatingScript !== null || userRatingVisual !== null || userRatingSound !== null;
  const userAverage = userRatingScript !== null 
    ? Math.round((userRatingScript + (userRatingVisual || 0) + (userRatingSound || 0)) / 3 * 10) / 10 
    : null;

  return (
    <div className="card animate-fade-in">
<div className="flex flex-col md:flex-row">
          <div className="relative w-full md:w-56 h-[360px] flex-shrink-0 p-2" style={{ borderRight: '1px solid var(--border)' }}>
            <div className="relative w-full h-full">
              <Image
                src={getPosterUrl(posterPath)}
                alt={title}
                fill
                className="object-cover rounded"
                sizes="(max-width: 768px) 100vw, 192px"
              />
            </div>
          </div>

          <div className="flex-1 flex flex-col p-2 min-h-[360px]">
            <div className="flex items-start gap-2 mb-1">
              {voteAverage > 0 && (
                <div className="rounded px-2 py-0.5" style={{ background: 'rgba(26, 26, 26, 0.9)', border: '1px solid var(--border)' }}>
                  <span className="font-bold text-base" style={{ color: 'var(--accent)' }}>{voteAverage.toFixed(1)}</span>
                </div>
              )}
              <div className="rounded px-2 py-0.5" style={{ background: 'rgba(26, 26, 26, 0.9)', border: '1px solid var(--border)' }}>
                <span className="text-xs uppercase" style={{ color: 'var(--text-secondary)' }}>{mediaType === 'movie' ? 'Фильм' : 'Сериал'}</span>
              </div>
            </div>

            <div className="flex items-start gap-2">
            <div>
              <h2 className="text-xl md:text-2xl font-bold" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{title}</h2>
              {originalTitle && originalTitle !== title && (
                <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{originalTitle}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {year && <span>{year}</span>}
            {genres && <span style={{ color: 'var(--border-light)' }}>|</span>}
            {genres && <span>{genres}</span>}
            {voteCount > 0 && (
              <>
                <span style={{ color: 'var(--border-light)' }}>|</span>
                <span>{voteCount.toLocaleString()} оценок TMDB</span>
              </>
            )}
</div>

          <div className="mt-3 flex flex-col gap-2">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <span className="text-sm block mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {session?.user ? 'Ваша оценка:' : 'Войдите, чтобы оценить:'}
                </span>
                <MultiCriteriaRating 
                  ratingScript={userRatingScript} 
                  ratingVisual={userRatingVisual} 
                  ratingSound={userRatingSound} 
                  onRate={handleRate}
                  size="lg"
                />
              </div>
<div className="self-start flex items-center justify-center p-3 rounded-lg border mt-2 -ml-5" 
                  style={{ 
                    borderColor: averageRating.count > 0 ? 'var(--accent)' : 'var(--border)',
                    boxShadow: averageRating.count > 0 ? '0 0 15px rgba(196, 168, 130, 0.3), 0 0 30px rgba(196, 168, 130, 0.1)' : 'none',
                    background: 'rgba(26, 26, 26, 0.5)'
                  }}>
                  <span className="text-3xl font-bold" style={{ color: averageRating.count > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>{averageRating.count > 0 ? averageRating.average.toFixed(1) : '0.0'}</span>
                </div>
            </div>

            {friendRatings.length > 0 && (
              <div className="flex items-center gap-2 text-sm flex-wrap">
                <span style={{ color: 'var(--text-muted)' }}>Оценки друзей:</span>
                {friendRatings.map((fr) => {
                  const avg = fr.ratingScript !== null 
                    ? Math.round((fr.ratingScript + (fr.ratingVisual || 0) + (fr.ratingSound || 0)) / 3 * 10) / 10 
                    : null;
                  return (
                    <span key={fr.username} style={{ color: 'var(--text-secondary)' }}>
                      {fr.username}: <span className="font-medium" style={{ color: 'var(--accent)' }}>{avg}/10</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

<div className="mt-auto flex justify-center">
            <button onClick={handleFindTorrents} className="btn-primary flex items-center gap-2 py-1.5">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Найти торренты
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}