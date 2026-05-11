import axios from 'axios';
import https from 'https';

// Disable proxy globally for axios
const httpsAgent = new https.Agent({ keepAlive: true });

// Clear proxy env variables that might interfere
process.env.HTTP_PROXY = '';
process.env.HTTPS_PROXY = '';
process.env.http_proxy = '';
process.env.https_proxy = '';
process.env.NO_PROXY = '*';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export interface TmdbMovie {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
  popularity: number;
}

export interface TmdbMovieDetail extends TmdbMovie {
  genres: { id: number; name: string }[];
  runtime: number | null;
  original_language: string;
  status: string;
  tagline: string;
}

export interface TmdbSearchResult {
  page: number;
  total_results: number;
  total_pages: number;
  results: TmdbMovie[];
}

export interface TmdbTVShow {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
  popularity: number;
  media_type: string;
}

export interface TmdbMultiSearchResult {
  page: number;
  total_results: number;
  total_pages: number;
  results: (TmdbMovie | TmdbTVShow)[];
}

const GENRE_MAP: Record<number, string> = {
  28: 'Боевик',
  12: 'Приключения',
  16: 'Мультфильм',
  35: 'Комедия',
  80: 'Криминал',
  99: 'Документальный',
  18: 'Драма',
  10751: 'Семейный',
  14: 'Фэнтези',
  36: 'История',
  27: 'Ужасы',
  10402: 'Музыка',
  9648: 'Детектив',
  10749: 'Мелодрама',
  878: 'Фантастика',
  10770: 'ТВ фильм',
  53: 'Триллер',
  10752: 'Военный',
  37: 'Вестерн',
};

export function getPosterUrl(path: string | null, size: string = 'w500'): string {
  if (!path) return '/placeholder-poster.png';
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getBackdropUrl(path: string | null, size: string = 'original'): string {
  if (!path) return '/placeholder-backdrop.png';
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getGenreName(id: number): string {
  return GENRE_MAP[id] || 'Неизвестно';
}

export async function searchMovies(query: string, page: number = 1): Promise<TmdbSearchResult> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    throw new Error('TMDB_API_KEY is not set');
  }

  const response = await axios.get(`${TMDB_BASE_URL}/search/movie`, {
    params: {
      api_key: TMDB_API_KEY,
      query,
      page,
      language: 'ru-RU',
      region: 'RU',
    },
    proxy: false,
    httpsAgent,
  });

  return response.data;
}

export async function searchMulti(query: string, page: number = 1): Promise<TmdbMultiSearchResult> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    throw new Error('TMDB_API_KEY is not set');
  }

  try {
const response = await axios.get(`${TMDB_BASE_URL}/search/multi`, {
    params: {
      api_key: TMDB_API_KEY,
      query,
      page,
      language: 'ru-RU',
    },
    proxy: false,
    httpsAgent,
  });
    return response.data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      if (err.response.status === 401) {
        throw new Error('TMDB API key is invalid');
      }
      if (err.response.status === 429) {
        throw new Error('TMDB API rate limit exceeded');
      }
      throw new Error(`TMDB API error: ${err.response.status}`);
    }
    throw err;
  }
}

export async function getMovieDetail(id: number): Promise<TmdbMovieDetail> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    throw new Error('TMDB_API_KEY is not set');
  }

  const response = await axios.get(`${TMDB_BASE_URL}/movie/${id}`, {
    params: {
      api_key: TMDB_API_KEY,
      language: 'ru-RU',
    },
    proxy: false,
    httpsAgent,
  });

  return response.data;
}

export async function getPopularMovies(page: number = 1): Promise<TmdbSearchResult> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    throw new Error('TMDB_API_KEY is not set');
  }

  const response = await axios.get(`${TMDB_BASE_URL}/movie/popular`, {
    params: {
      api_key: TMDB_API_KEY,
      page,
      language: 'ru-RU',
      region: 'RU',
    },
    proxy: false,
    httpsAgent,
  });

  return response.data;
}
