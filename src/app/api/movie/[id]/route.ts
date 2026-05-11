import { NextResponse } from 'next/server';
import { getMovieDetail } from '@/lib/tmdb';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  if (!id) {
    return NextResponse.json({ error: 'Movie ID is required' }, { status: 400 });
  }

  try {
    const movie = await getMovieDetail(parseInt(id));
    return NextResponse.json(movie);
  } catch (error) {
    console.error('TMDB detail error:', error);
    return NextResponse.json({ error: 'Failed to get movie details' }, { status: 500 });
  }
}
