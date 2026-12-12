import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';

const DB_PATH = path.join(process.cwd(), 'touchline.db');
let db: Database | null = null;

function sanitizeParams(params: unknown[] = []): SqlValue[] {
  return params.map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'number' || typeof v === 'string' || v instanceof Uint8Array) return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return String(v);
  });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = String(stored || '').split(':');
  const salt = parts[0];
  const hash = parts[1];
  if (!salt || !hash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(storedBuf, derived);
  } catch {
    return false;
  }
}

export function saveDb(): void {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

export function queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  if (!db) throw new Error('Database not initialized');
  const stmt = db.prepare(sql);
  stmt.bind(sanitizeParams(params));
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export function execute(sql: string, params: unknown[] = []): { lastInsertRowid: number | null } {
  if (!db) throw new Error('Database not initialized');
  db.run(sql, sanitizeParams(params));
  const idRow = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  saveDb();
  return { lastInsertRowid: idRow ? Number(idRow.id) : null };
}

export function recalculateStats(): void {
  if (!db) return;
  const clubs = queryAll<{ id: number }>('SELECT id FROM clubs');
  for (const club of clubs) {
    const finishedMatches = queryAll<{
      home_club_id: number;
      away_club_id: number;
      home_score: number | null;
      away_score: number | null;
    }>(
      `SELECT home_club_id, away_club_id, home_score, away_score
       FROM matches
       WHERE status = 'منتهية' AND (home_club_id = ? OR away_club_id = ?)`,
      [club.id, club.id]
    );
    let mp = 0, w = 0, d = 0, l = 0, gf = 0, ga = 0;
    for (const m of finishedMatches) {
      if (m.home_score === null || m.away_score === null) continue;
      mp++;
      const isHome = m.home_club_id === club.id;
      const myGoals = isHome ? m.home_score : m.away_score;
      const oppGoals = isHome ? m.away_score : m.home_score;
      gf += myGoals;
      ga += oppGoals;
      if (myGoals > oppGoals) w++;
      else if (myGoals === oppGoals) d++;
      else l++;
    }
    db.run(
      `UPDATE clubs SET matches_played = ?, wins = ?, draws = ?, losses = ?, goals_for = ?, goals_against = ? WHERE id = ?`,
      [mp, w, d, l, gf, ga, club.id]
    );
  }

  const standings = queryAll<{ id: number; tournament_id: number; club_id: number }>(
    'SELECT id, tournament_id, club_id FROM tournament_standings'
  );
  for (const row of standings) {
    const tMatches = queryAll<{
      home_club_id: number;
      away_club_id: number;
      home_score: number | null;
      away_score: number | null;
    }>(
      `SELECT home_club_id, away_club_id, home_score, away_score
       FROM matches
       WHERE tournament_id = ? AND stage = 'مجموعات' AND status = 'منتهية'
         AND (home_club_id = ? OR away_club_id = ?)`,
      [row.tournament_id, row.club_id, row.club_id]
    );
    let played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0;
    for (const m of tMatches) {
      if (m.home_score === null || m.away_score === null) continue;
      played++;
      const isHome = m.home_club_id === row.club_id;
      const myGoals = isHome ? m.home_score : m.away_score;
      const oppGoals = isHome ? m.away_score : m.home_score;
      gf += myGoals;
      ga += oppGoals;
      if (myGoals > oppGoals) won++;
      else if (myGoals === oppGoals) drawn++;
      else lost++;
    }
    const points = won * 3 + drawn;
    db.run(
      `UPDATE tournament_standings SET played = ?, won = ?, drawn = ?, lost = ?, gf = ?, ga = ?, points = ? WHERE id = ?`,
      [played, won, drawn, lost, gf, ga, points, row.id]
    );
  }
  saveDb();
}

export async function initDatabase(): Promise<void> {
  const wasmPath = path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  const SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });
  const hasFile = fs.existsSync(DB_PATH);
  db = hasFile ? new SQL.Database(fs.readFileSync(DB_PATH)) : new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      roblox_username TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      club_id INTEGER NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clubs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      logo_data TEXT NULL,
      city TEXT NOT NULL,
      manager_name TEXT NOT NULL,
      coach_name TEXT NOT NULL DEFAULT '',
      stadium TEXT NOT NULL DEFAULT '',
      founded_year INTEGER NOT NULL DEFAULT 2026,
      description TEXT NOT NULL DEFAULT '',
      formation TEXT NOT NULL DEFAULT '1-2-1',
      owner_user_id INTEGER NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      rejection_reason TEXT NOT NULL DEFAULT '',
      verified_at TEXT NULL,
      created_at TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      matches_played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      goals_for INTEGER NOT NULL DEFAULT 0,
      goals_against INTEGER NOT NULL DEFAULT 0,
      trophies INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      roblox_username TEXT NOT NULL,
      position TEXT NOT NULL,
      jersey_number INTEGER NOT NULL DEFAULT 10,
      current_club_id INTEGER NULL,
      is_starter INTEGER NOT NULL DEFAULT 1,
      tactical_slot TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      previous_clubs TEXT NOT NULL DEFAULT '[]',
      appearances INTEGER NOT NULL DEFAULT 0,
      goals INTEGER NOT NULL DEFAULT 0,
      assists INTEGER NOT NULL DEFAULT 0,
      clean_sheets INTEGER NOT NULL DEFAULT 0,
      rating REAL NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (current_club_id) REFERENCES clubs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      season TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      champion_club_id INTEGER NULL,
      description TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL,
      FOREIGN KEY (champion_club_id) REFERENCES clubs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_standings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tournament_id INTEGER NOT NULL,
      group_name TEXT NOT NULL,
      club_id INTEGER NOT NULL,
      played INTEGER NOT NULL DEFAULT 0,
      won INTEGER NOT NULL DEFAULT 0,
      drawn INTEGER NOT NULL DEFAULT 0,
      lost INTEGER NOT NULL DEFAULT 0,
      gf INTEGER NOT NULL DEFAULT 0,
      ga INTEGER NOT NULL DEFAULT 0,
      points INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
      FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tournament_id INTEGER NULL,
      round_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'مجموعات',
      home_club_id INTEGER NOT NULL,
      away_club_id INTEGER NOT NULL,
      home_score INTEGER NULL,
      away_score INTEGER NULL,
      match_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'قادمة',
      venue TEXT NOT NULL DEFAULT '',
      home_lineup TEXT NOT NULL DEFAULT '{}',
      away_lineup TEXT NOT NULL DEFAULT '{}',
      stats TEXT NOT NULL DEFAULT '{}',
      events TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL,
      FOREIGN KEY (home_club_id) REFERENCES clubs(id) ON DELETE CASCADE,
      FOREIGN KEY (away_club_id) REFERENCES clubs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      from_club_id INTEGER NULL,
      to_club_id INTEGER NULL,
      transfer_type TEXT NOT NULL,
      fee TEXT NOT NULL DEFAULT '',
      transfer_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'معلق',
      requested_by_user_id INTEGER NULL,
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
      FOREIGN KEY (from_club_id) REFERENCES clubs(id) ON DELETE SET NULL,
      FOREIGN KEY (to_club_id) REFERENCES clubs(id) ON DELETE SET NULL,
      FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      content TEXT NOT NULL,
      club_id INTEGER NULL,
      author_user_id INTEGER NULL,
      author_name TEXT NOT NULL,
      published_at TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
      FOREIGN KEY (author_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  saveDb();
}
