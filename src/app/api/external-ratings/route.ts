import { NextResponse } from 'next/server';
import axios from 'axios';
import { saveExternalRatings } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tmdbId = searchParams.get('tmdbId');
  const imdbId = searchParams.get('imdbId');

  if (!tmdbId) {
    return NextResponse.json({ error: 'tmdbId is required' }, { status: 400 });
  }

  try {
    const TMDB_API_KEY = process.env.TMDB_API_KEY;
    let imdbRating: number | null = null;
    let imdbVotes: number | null = null;
    let kinopoiskRating: number | null = null;
    let kinopoiskVotes: number | null = null;

    if (TMDB_API_KEY) {
      try {
        const response = await axios.get(`https://api.themoviedb.org/3/movie/${tmdbId}/external_ids`, {
          params: { api_key: TMDB_API_KEY }
        });
        
        const imdbIdFromTMDB = imdbId || response.data.imdb_id?.replace('tt', '');
        
        if (imdbIdFromTMDB) {
          try {
            const omdbResponse = await axios.get(`https://www.omdbapi.com/`, {
              params: {
                i: `tt${imdbIdFromTMDB}`,
                apikey: process.env.OMDB_API_KEY || ''
              }
            });
            
            if (omdbResponse.data?.imdbRating && omdbResponse.data.imdbRating !== 'N/A') {
              imdbRating = parseFloat(omdbResponse.data.imdbRating);
              imdbVotes = parseInt(omdbResponse.data.imdbVotes?.replace(/,/g, '') || '0') || null;
            }
          } catch (omdbError) {
            console.error('OMDB API error:', omdbError);
          }
        }
      } catch (tmdbError) {
        console.error('TMDB external IDs error:', tmdbError);
      }
    }

    if (imdbId) {
      try {
        const omdbResponse = await axios.get(`https://www.omdbapi.com/`, {
          params: {
            i: `tt${imdbId}`,
            apikey: process.env.OMDB_API_KEY || ''
          }
        });
        
        if (omdbResponse.data?.imdbRating && omdbResponse.data.imdbRating !== 'N/A') {
          imdbRating = parseFloat(omdbResponse.data.imdbRating);
          imdbVotes = parseInt(omdbResponse.data.imdbVotes?.replace(/,/g, '') || '0') || null;
        }
      } catch (omdbError) {
        console.error('OMDB API error:', omdbError);
      }
    }

    try {
      const TMDB_API_KEY = process.env.TMDB_API_KEY;
      if (TMDB_API_KEY) {
        // Get movie details to search by name
        const movieResponse = await axios.get(`https://api.themovied.org/3/movie/${tmdbId}`, {
          params: { api_key: TMDB_API_KEY, language: 'ru-RU' }
        });
        
        const movieTitle = movieResponse.data?.title || movieResponse.data?.original_title;
        if (movieTitle) {
          // Search on Kinopoisk
          const searchResponse = await axios.get('https://api.kinopoisk.dev/v1.4/movie/search', {
            headers: { 'X-API-KEY': process.env.KINOPOISK_API_KEY || '' },
            params: { query: movieTitle, limit: 1 },
            timeout: 5000
          });
          
          if (searchResponse.data?.docs?.[0]) {
            kinopoiskRating = searchResponse.data.docs[0].rating.kp;
            kinopoiskVotes = searchResponse.data.docs[0].votes?.kp || null;
          }
        }
      }
    } catch (kpError) {
      console.log('Kinopoisk API error:', kpError);
    }

    await saveExternalRatings(parseInt(tmdbId), kinopoiskRating, kinopoiskVotes, imdbRating, imdbVotes);

    return NextResponse.json({
      kinopoiskRating,
      kinopoiskVotes,
      imdbRating,
      imdbVotes
    });
  } catch (error) {
    console.error('External ratings error:', error);
    return NextResponse.json({ error: 'Failed to fetch external ratings' }, { status: 500 });
  }
}