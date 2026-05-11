import { NextResponse } from 'next/server';
import { setRating, getRating, getAverageRating, getFriendRatings, migrateDefaultRatings, deleteRating, getExternalRatings, saveExternalRatings } from '@/lib/db';
import { auth } from '@/auth';

const DEFAULT_USER_ID = 'default-user';

export async function POST(request: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id || DEFAULT_USER_ID;

    if (userId && userId !== DEFAULT_USER_ID) {
      await migrateDefaultRatings(userId);
    }

    const body = await request.json();
    const { tmdbId, ratingScript, ratingVisual, ratingSound, mediaType, title, posterPath, year, comment } = body;

    if (!tmdbId) {
      return NextResponse.json({ error: 'tmdbId is required' }, { status: 400 });
    }

    const allRatingsCleared = (ratingScript === 0 || ratingScript === null) && 
                              (ratingVisual === 0 || ratingVisual === null) && 
                              (ratingSound === 0 || ratingSound === null);

    if (allRatingsCleared) {
      await deleteRating(tmdbId, userId);
      const average = await getAverageRating(tmdbId);
      return NextResponse.json({ success: true, average, cleared: true });
    }

    if (ratingScript !== null && (ratingScript < 1 || ratingScript > 10)) {
      return NextResponse.json({ error: 'Rating must be between 1 and 10' }, { status: 400 });
    }
    if (ratingVisual !== null && (ratingVisual < 1 || ratingVisual > 10)) {
      return NextResponse.json({ error: 'Rating must be between 1 and 10' }, { status: 400 });
    }
    if (ratingSound !== null && (ratingSound < 1 || ratingSound > 10)) {
      return NextResponse.json({ error: 'Rating must be between 1 and 10' }, { status: 400 });
    }

    await setRating(
      tmdbId, 
      userId, 
      ratingScript || null, 
      ratingVisual || null, 
      ratingSound || null, 
      mediaType || 'movie', 
      title || '', 
      posterPath || '', 
      year || '', 
      comment || ''
    );
    const average = await getAverageRating(tmdbId);

    return NextResponse.json({ success: true, average });
  } catch (error) {
    console.error('Rating error:', error);
    return NextResponse.json({ error: 'Failed to save rating' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tmdbId = searchParams.get('tmdbId');

  if (!tmdbId) {
    return NextResponse.json({ error: 'tmdbId is required' }, { status: 400 });
  }

  try {
    const session = await auth();
    const userId = session?.user?.id || null;

    if (userId) {
      await migrateDefaultRatings(userId);
    }

    const average = await getAverageRating(parseInt(tmdbId));
    const externalRatings = await getExternalRatings(parseInt(tmdbId));
    
    const result: { 
      userRating: { ratingScript: number | null; ratingVisual: number | null; ratingSound: number | null; comment: string } | null; 
      average: { average: number; averageScript: number; averageVisual: number; averageSound: number; count: number };
      externalRatings: { kinopoiskRating: number | null; kinopoiskVotes: number | null; imdbRating: number | null; imdbVotes: number | null } | null;
      friendRatings: { username: string; ratingScript: number | null; ratingVisual: number | null; ratingSound: number | null; comment: string }[]
    } = {
      userRating: null,
      average,
      externalRatings,
      friendRatings: [],
    };

    if (userId) {
      result.userRating = await getRating(parseInt(tmdbId), userId);
      result.friendRatings = await getFriendRatings(userId, parseInt(tmdbId));
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Get rating error:', error);
    return NextResponse.json({ error: 'Failed to get rating' }, { status: 500 });
  }
}
