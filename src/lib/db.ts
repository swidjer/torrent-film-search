import initSqlJs, { type Database } from 'sql.js';
import fs from 'fs';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'app.sqlite');
const WASM_PATH = path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

let db: Database | null = null;

export async function getDb(): Promise<Database> {
  if (db) return db;

  const wasmBinary = fs.readFileSync(WASM_PATH);
  const SQL = await initSqlJs({ wasmBinary: wasmBinary.buffer as ArrayBuffer });

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar TEXT,
      bio TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, friend_id)
    )
  `);

   db.run(`
     CREATE TABLE IF NOT EXISTS ratings (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       tmdb_id INTEGER NOT NULL,
       user_id TEXT NOT NULL,
       rating INTEGER,
       rating_script INTEGER CHECK(rating_script >= 1 AND rating_script <= 10),
       rating_visual INTEGER CHECK(rating_visual >= 1 AND rating_visual <= 10),
       rating_sound INTEGER CHECK(rating_sound >= 1 AND rating_sound <= 10),
       media_type TEXT NOT NULL DEFAULT 'movie',
       title TEXT NOT NULL DEFAULT '',
       poster_path TEXT NOT NULL DEFAULT '',
       year TEXT NOT NULL DEFAULT '',
       created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
       updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
       UNIQUE(tmdb_id, user_id),
       FOREIGN KEY (user_id) REFERENCES users(id)
     )
   `);

  db.run(`
    CREATE TABLE IF NOT EXISTS watchlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tmdb_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(tmdb_id, user_id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS search_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tmdb_id INTEGER NOT NULL,
      user_id TEXT,
      title TEXT NOT NULL,
      poster_path TEXT,
      searched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    db.run(`ALTER TABLE users ADD COLUMN status_emoji TEXT`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE users ADD COLUMN torrserver_url TEXT`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE users ADD COLUMN torrserver_login TEXT`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE users ADD COLUMN torrserver_password TEXT`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE ratings ADD COLUMN comment TEXT DEFAULT ''`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE ratings ADD COLUMN rating_script INTEGER`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE ratings ADD COLUMN rating_visual INTEGER`);
  } catch {
    // column already exists
  }

  try {
    db.run(`ALTER TABLE ratings ADD COLUMN rating_sound INTEGER`);
  } catch {
    // column already exists
  }

  try {
    db.run(`INSERT OR IGNORE INTO users (id, username, email) VALUES (?, ?, ?)`, ['default-user', 'default', 'default@localhost']);
  } catch {
    // default user already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS external_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tmdb_id INTEGER NOT NULL UNIQUE,
      kinopoisk_rating REAL,
      kinopoisk_votes INTEGER,
      imdb_rating REAL,
      imdb_votes INTEGER,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS watch_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tmdb_id INTEGER,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      poster_path TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      media_type TEXT NOT NULL DEFAULT 'movie',
      torrent_title TEXT NOT NULL DEFAULT '',
      watched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  saveDb();
  return db;
}

export function saveDb(): void {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

export async function createUser(id: string, username: string, email: string, passwordHash: string): Promise<void> {
  const database = await getDb();
  database.run(
    `INSERT INTO users (id, username, email, password_hash) VALUES (?, ?, ?, ?)`,
    [id, username, email, passwordHash]
  );
  saveDb();
}

export async function getUserByEmail(email: string): Promise<{ id: string; username: string; email: string; password_hash: string; avatar: string | null; bio: string | null } | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT id, username, email, password_hash, avatar, bio FROM users WHERE email = ?`,
    [email]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    const row = result[0].values[0];
    return {
      id: row[0] as string,
      username: row[1] as string,
      email: row[2] as string,
      password_hash: row[3] as string,
      avatar: (row[4] as string) || null,
      bio: (row[5] as string) || null,
    };
  }
  return null;
}

export async function getUserByUsername(username: string): Promise<{ id: string; username: string; email: string; avatar: string | null; bio: string | null } | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT id, username, email, avatar, bio FROM users WHERE username = ?`,
    [username]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    const row = result[0].values[0];
    return {
      id: row[0] as string,
      username: row[1] as string,
      email: row[2] as string,
      avatar: (row[3] as string) || null,
      bio: (row[4] as string) || null,
    };
  }
  return null;
}

export async function getUserById(id: string): Promise<{ id: string; username: string; email: string; avatar: string | null; bio: string | null; status_emoji: string | null; torrserver_url: string | null; torrserver_login: string | null; torrserver_password: string | null; created_at: string } | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT id, username, email, avatar, bio, status_emoji, torrserver_url, torrserver_login, torrserver_password, created_at FROM users WHERE id = ?`,
    [id]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    const row = result[0].values[0];
    return {
      id: row[0] as string,
      username: row[1] as string,
      email: row[2] as string,
      avatar: (row[3] as string) || null,
      bio: (row[4] as string) || null,
      status_emoji: (row[5] as string) || null,
      torrserver_url: (row[6] as string) || null,
      torrserver_login: (row[7] as string) || null,
      torrserver_password: (row[8] as string) || null,
      created_at: row[9] as string,
    };
  }
  return null;
}

export async function searchUsers(query: string): Promise<{ id: string; username: string; avatar: string | null; status_emoji: string | null }[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT id, username, avatar, status_emoji FROM users WHERE username LIKE ? LIMIT 20`,
    [`%${query}%`]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => ({
      id: row[0] as string,
      username: row[1] as string,
      avatar: (row[2] as string) || null,
      status_emoji: (row[3] as string) || null,
    }));
  }
  return [];
}

export async function updateProfile(userId: string, updates: { avatar?: string | null; bio?: string | null; status_emoji?: string | null; torrserver_url?: string | null; torrserver_login?: string | null; torrserver_password?: string | null }): Promise<void> {
  const database = await getDb();
  const fields: string[] = [];
  const values: (string | null)[] = [];

  if ('avatar' in updates) {
    fields.push('avatar = ?');
    values.push(updates.avatar ?? null);
  }
  if ('bio' in updates) {
    fields.push('bio = ?');
    values.push(updates.bio ?? null);
  }
  if ('status_emoji' in updates) {
    fields.push('status_emoji = ?');
    values.push(updates.status_emoji ?? null);
  }
  if ('torrserver_url' in updates) {
    fields.push('torrserver_url = ?');
    values.push(updates.torrserver_url ?? null);
  }
  if ('torrserver_login' in updates) {
    fields.push('torrserver_login = ?');
    values.push(updates.torrserver_login ?? null);
  }
  if ('torrserver_password' in updates) {
    fields.push('torrserver_password = ?');
    values.push(updates.torrserver_password ?? null);
  }

  if (fields.length === 0) return;

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(userId);

  database.run(
    `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
  saveDb();
}

export async function sendFriendRequest(userId: string, friendId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `INSERT OR IGNORE INTO friendships (user_id, friend_id, status) VALUES (?, ?, 'pending')`,
    [userId, friendId]
  );
  saveDb();
}

export async function acceptFriendRequest(userId: string, friendId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `UPDATE friendships SET status = 'accepted' WHERE user_id = ? AND friend_id = ?`,
    [friendId, userId]
  );
  saveDb();
}

export async function rejectFriendRequest(userId: string, friendId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `DELETE FROM friendships WHERE user_id = ? AND friend_id = ?`,
    [friendId, userId]
  );
  saveDb();
}

export async function removeFriend(userId: string, friendId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
    [userId, friendId, friendId, userId]
  );
  saveDb();
}

export async function getFriends(userId: string): Promise<{ id: string; username: string; avatar: string | null; status: string }[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT u.id, u.username, u.avatar, f.status
     FROM friendships f
     JOIN users u ON (f.friend_id = u.id OR f.user_id = u.id)
     WHERE (f.user_id = ? OR f.friend_id = ?) AND u.id != ? AND f.status = 'accepted'`,
    [userId, userId, userId]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => ({
      id: row[0] as string,
      username: row[1] as string,
      avatar: (row[2] as string) || null,
      status: row[3] as string,
    }));
  }
  return [];
}

export async function getPendingRequests(userId: string): Promise<{ id: string; username: string; avatar: string | null }[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT u.id, u.username, u.avatar
     FROM friendships f
     JOIN users u ON f.user_id = u.id
     WHERE f.friend_id = ? AND f.status = 'pending'`,
    [userId]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => ({
      id: row[0] as string,
      username: row[1] as string,
      avatar: (row[2] as string) || null,
    }));
  }
  return [];
}

export async function getFriendshipStatus(userId: string, otherId: string): Promise<string | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT status FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
    [userId, otherId, otherId, userId]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    return result[0].values[0][0] as string;
  }
  return null;
}

export async function setRating(tmdbId: number, userId: string, ratingScript: number | null, ratingVisual: number | null, ratingSound: number | null, mediaType = 'movie', title = '', posterPath = '', year = '', comment = ''): Promise<void> {
  const database = await getDb();
   const hasAnyRating = ratingScript !== null || ratingVisual !== null || ratingSound !== null;
   const rating = hasAnyRating ? Math.round(((ratingScript || 0) + (ratingVisual || 0) + (ratingSound || 0)) / 3) : null;
   database.run(
     `INSERT INTO ratings (tmdb_id, user_id, rating, rating_script, rating_visual, rating_sound, media_type, title, poster_path, year, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(tmdb_id, user_id) DO UPDATE SET rating = ?, rating_script = ?, rating_visual = ?, rating_sound = ?, media_type = ?, title = ?, poster_path = ?, year = ?, comment = ?, updated_at = CURRENT_TIMESTAMP`,
     [tmdbId, userId, rating, ratingScript, ratingVisual, ratingSound, mediaType, title, posterPath, year, comment, rating, ratingScript, ratingVisual, ratingSound, mediaType, title, posterPath, year, comment]
   );
  saveDb();
}

export async function getRating(tmdbId: number, userId: string): Promise<{ ratingScript: number | null; ratingVisual: number | null; ratingSound: number | null; comment: string } | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT rating_script, rating_visual, rating_sound, comment FROM ratings WHERE tmdb_id = ? AND user_id = ?`,
    [tmdbId, userId]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    return {
      ratingScript: result[0].values[0][0] as number | null,
      ratingVisual: result[0].values[0][1] as number | null,
      ratingSound: result[0].values[0][2] as number | null,
      comment: (result[0].values[0][3] as string) || '',
    };
  }
  return null;
}

export async function getAverageRating(tmdbId: number): Promise<{ average: number; averageScript: number; averageVisual: number; averageSound: number; count: number }> {
  const database = await getDb();
  const result = database.exec(
    `SELECT 
       AVG(COALESCE(rating_script, 0) + COALESCE(rating_visual, 0) + COALESCE(rating_sound, 0)) / NULLIF(CAST((CASE WHEN rating_script IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN rating_visual IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN rating_sound IS NOT NULL THEN 1 ELSE 0 END) AS REAL), 0) as avg_rating,
       AVG(COALESCE(rating_script, 0)) as avg_script,
       AVG(COALESCE(rating_visual, 0)) as avg_visual,
       AVG(COALESCE(rating_sound, 0)) as avg_sound,
       COUNT(*) as count 
     FROM ratings WHERE tmdb_id = ?`,
    [tmdbId]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    const avg = result[0].values[0][0] as number | null;
    return {
      average: avg !== null ? Math.round(avg * 10) / 10 : 0,
      averageScript: result[0].values[0][1] ? Math.round((result[0].values[0][1] as number) * 10) / 10 : 0,
      averageVisual: result[0].values[0][2] ? Math.round((result[0].values[0][2] as number) * 10) / 10 : 0,
      averageSound: result[0].values[0][3] ? Math.round((result[0].values[0][3] as number) * 10) / 10 : 0,
      count: result[0].values[0][4] as number,
    };
  }
  return { average: 0, averageScript: 0, averageVisual: 0, averageSound: 0, count: 0 };
}

export async function getFriendRatings(userId: string, tmdbId: number): Promise<{ username: string; ratingScript: number | null; ratingVisual: number | null; ratingSound: number | null; comment: string }[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT u.username, r.rating_script, r.rating_visual, r.rating_sound, r.comment
     FROM ratings r
     JOIN users u ON r.user_id = u.id
     JOIN friendships f ON (f.user_id = ? AND f.friend_id = r.user_id) OR (f.friend_id = ? AND f.user_id = r.user_id)
     WHERE r.tmdb_id = ? AND f.status = 'accepted'`,
    [userId, userId, tmdbId]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => ({
      username: row[0] as string,
      ratingScript: row[1] as number | null,
      ratingVisual: row[2] as number | null,
      ratingSound: row[3] as number | null,
      comment: (row[4] as string) || '',
    }));
  }
  return [];
}

export async function deleteRating(tmdbId: number, userId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `DELETE FROM ratings WHERE tmdb_id = ? AND user_id = ?`,
    [tmdbId, userId]
  );
  saveDb();
}

export async function deleteAllRatings(): Promise<void> {
  const database = await getDb();
  database.run(`DELETE FROM ratings`);
  saveDb();
}

export async function addToWatchlist(tmdbId: number, userId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `INSERT OR IGNORE INTO watchlist (tmdb_id, user_id) VALUES (?, ?)`,
    [tmdbId, userId]
  );
  saveDb();
}

export async function removeFromWatchlist(tmdbId: number, userId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `DELETE FROM watchlist WHERE tmdb_id = ? AND user_id = ?`,
    [tmdbId, userId]
  );
  saveDb();
}

export async function getWatchlist(userId: string): Promise<number[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT tmdb_id FROM watchlist WHERE user_id = ?`,
    [userId]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => row[0] as number);
  }
  return [];
}

export async function isInWatchlist(tmdbId: number, userId: string): Promise<boolean> {
  const database = await getDb();
  const result = database.exec(
    `SELECT 1 FROM watchlist WHERE tmdb_id = ? AND user_id = ?`,
    [tmdbId, userId]
  );
  return result.length > 0 && result[0].values.length > 0;
}

export async function migrateDefaultRatings(userId: string): Promise<void> {
  const database = await getDb();
  database.run(
    `UPDATE OR IGNORE ratings SET user_id = ? WHERE user_id = 'default'`,
    [userId]
  );
  saveDb();
}

export async function addToWatchHistory(userId: string, tmdbId: number | null, title: string, posterPath: string, year: string, mediaType: string, torrentTitle: string): Promise<void> {
  const database = await getDb();
  database.run(
    `INSERT INTO watch_history (tmdb_id, user_id, title, poster_path, year, media_type, torrent_title) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [tmdbId, userId, title, posterPath, year, mediaType, torrentTitle]
  );
  saveDb();
}

export async function getWatchHistory(userId: string): Promise<{ tmdbId: number | null; title: string; posterPath: string; year: string; mediaType: string; torrentTitle: string; watchedAt: string }[]> {
  const database = await getDb();
  const result = database.exec(
    `SELECT tmdb_id, title, poster_path, year, media_type, torrent_title, watched_at FROM watch_history WHERE user_id = ? ORDER BY watched_at DESC LIMIT 50`,
    [userId]
  );
  if (result.length > 0) {
    return result[0].values.map((row) => ({
      tmdbId: (row[0] as number) || null,
      title: row[1] as string,
      posterPath: row[2] as string,
      year: row[3] as string,
      mediaType: row[4] as string,
      torrentTitle: row[5] as string,
      watchedAt: row[6] as string,
    }));
  }
  return [];
}

export async function saveExternalRatings(tmdbId: number, kinopoiskRating: number | null, kinopoiskVotes: number | null, imdbRating: number | null, imdbVotes: number | null): Promise<void> {
  const database = await getDb();
  database.run(
    `INSERT INTO external_ratings (tmdb_id, kinopoisk_rating, kinopoisk_votes, imdb_rating, imdb_votes) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(tmdb_id) DO UPDATE SET kinopoisk_rating = ?, kinopoisk_votes = ?, imdb_rating = ?, imdb_votes = ?, updated_at = CURRENT_TIMESTAMP`,
    [tmdbId, kinopoiskRating, kinopoiskVotes, imdbRating, imdbVotes, kinopoiskRating, kinopoiskVotes, imdbRating, imdbVotes]
  );
  saveDb();
}

export async function getExternalRatings(tmdbId: number): Promise<{ kinopoiskRating: number | null; kinopoiskVotes: number | null; imdbRating: number | null; imdbVotes: number | null } | null> {
  const database = await getDb();
  const result = database.exec(
    `SELECT kinopoisk_rating, kinopoisk_votes, imdb_rating, imdb_votes FROM external_ratings WHERE tmdb_id = ?`,
    [tmdbId]
  );
  if (result.length > 0 && result[0].values.length > 0) {
    return {
      kinopoiskRating: result[0].values[0][0] as number | null,
      kinopoiskVotes: result[0].values[0][1] as number | null,
      imdbRating: result[0].values[0][2] as number | null,
      imdbVotes: result[0].values[0][3] as number | null,
    };
  }
  return null;
}
