'use client';

interface ExternalRatingsProps {
  kinopoiskRating: number | null;
  kinopoiskVotes: number | null;
  imdbRating: number | null;
  imdbVotes: number | null;
}

export default function ExternalRatings({ 
  kinopoiskRating, 
  kinopoiskVotes, 
  imdbRating, 
  imdbVotes 
}: ExternalRatingsProps) {
  return (
    <div className="flex gap-3 items-center">
      {imdbRating !== null && (
        <div className="flex items-center gap-1 bg-yellow-900/30 px-2 py-1 rounded">
          <span className="text-yellow-500 font-bold text-sm">{imdbRating.toFixed(1)}</span>
          <span className="text-yellow-600 text-xs">IMDb</span>
          {imdbVotes && <span className="text-yellow-700 text-xs">({imdbVotes.toLocaleString()})</span>}
        </div>
      )}
      {kinopoiskRating !== null && (
        <div className="flex items-center gap-1 bg-red-900/30 px-2 py-1 rounded">
          <span className="text-red-500 font-bold text-sm">{kinopoiskRating.toFixed(1)}</span>
          <span className="text-red-600 text-xs">KP</span>
          {kinopoiskVotes && <span className="text-red-700 text-xs">({kinopoiskVotes.toLocaleString()})</span>}
        </div>
      )}
    </div>
  );
}