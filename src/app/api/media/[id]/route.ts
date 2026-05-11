import { NextResponse } from 'next/server';
import { getMovieDetail } from '@/lib/tmdb';
import axios from 'axios';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const TMDB_API_KEY = process.env.TMDB_API_KEY || '';

  try {
    const movie = await getMovieDetail(parseInt(id));
    return NextResponse.json({ ...movie, media_type: 'movie' });
  } catch {
    try {
      const res = await axios.get(`https://api.themoviedb.org/3/tv/${id}`, {
        params: {
          api_key: TMDB_API_KEY,
          language: 'ru-RU',
        },
      });
      return NextResponse.json({ ...res.data, media_type: 'tv' });
    } catch {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
  }
}
