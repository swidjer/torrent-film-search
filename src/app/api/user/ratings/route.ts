import { NextResponse } from 'next/server';
import { getDb, migrateDefaultRatings } from '@/lib/db';

const TMDB_API_KEY = process.env.TMDB_API_KEY;

async function fetchTmdbMovie(tmdbId: number, mediaType: string) {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${mediaType === 'tv' ? 'tv' : 'movie'}/${tmdbId}?api_key=${TMDB_API_KEY}&language=ru-RU`
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  try {
    await migrateDefaultRatings(userId);

    const db = await getDb();
    const result = db.exec(
      `SELECT tmdb_id, rating_script, rating_visual, rating_sound, media_type, title, poster_path, year, created_at
       FROM ratings
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    const ratings: {
      tmdbId: number;
      title: string;
      posterPath: string | null;
      ratingScript: number | null;
      ratingVisual: number | null;
      ratingSound: number | null;
      rating: number | null;
      year: string;
      mediaType: string;
      createdAt: string;
    }[] = [];

    if (result.length > 0) {
      for (const row of result[0].values) {
        const ratingScript = row[1] as number | null;
        const ratingVisual = row[2] as number | null;
        const ratingSound = row[3] as number | null;
        const rating = ratingScript !== null 
          ? Math.round((ratingScript + (ratingVisual || 0) + (ratingSound || 0)) / 3) 
          : null;

        let title = row[5] as string || '';
        let posterPath = row[6] as string || null;
        let year = row[7] as string || '';
        const mediaType = (row[4] as string) || 'movie';

        if (!title || !posterPath) {
          const movie = await fetchTmdbMovie(row[0] as number, mediaType);
          if (movie) {
            title = movie.title || movie.name || title || `ID: ${row[0]}`;
            posterPath = movie.poster_path || posterPath;
            const releaseDate = movie.release_date || movie.first_air_date;
            if (releaseDate) {
              year = releaseDate.split('-')[0];
            }
          }
        }

        if (!title) title = `ID: ${row[0]}`;

        ratings.push({
          tmdbId: row[0] as number,
          ratingScript,
          ratingVisual,
          ratingSound,
          rating,
          mediaType,
          title,
          posterPath,
          year,
          createdAt: row[8] as string,
        });
      }
    }

    return NextResponse.json({ ratings });
  } catch (error) {
    console.error('Get user ratings error:', error);
    return NextResponse.json({ error: 'Failed to get ratings' }, { status: 500 });
  }
}
