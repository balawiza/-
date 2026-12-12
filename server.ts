import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import 'dotenv/config';
import {
  execute,
  hashPassword,
  initDatabase,
  queryAll,
  queryOne,
  recalculateStats,
  verifyPassword,
} from './db.ts';

interface AuthUser {
  id: number;
  username: string;
  display_name: string;
  roblox_username: string;
  email: string;
  role: 'admin' | 'moderator' | 'manager' | 'member';
  club_id: number | null;
  is_active: number;
  created_at?: string;
}

interface ClubRow {
  id: number;
  name: string;
  short_name: string;
  logo_data: string | null;
  city: string;
  manager_name: string;
  coach_name: string;
  stadium: string;
  founded_year: number;
  description: string;
  formation: string;
  owner_user_id: number | null;
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
  rejection_reason: string;
  verified_at: string | null;
  created_at: string;
  is_featured: number;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const AUTH_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');

app.use(express.json({ limit: '2mb' }));

function signToken(payload: { id: number; role: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token: string): { id: number; role: string; exp: number } | null {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    if (!header || !body || !sig) return null;
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      id: number;
      role: string;
      exp: number;
    };
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function authenticateOptional(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    const decoded = verifyToken(token);
    if (decoded && Number.isInteger(decoded.id)) {
      const user = queryOne<AuthUser>(
        'SELECT id, username, display_name, roblox_username, email, role, club_id, is_active, created_at FROM users WHERE id = ?',
        [decoded.id]
      );
      if (user && user.is_active === 1) {
        req.user = user;
      }
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  next();
}

function requireRoles(...roles: AuthUser['role'][]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'ليست لديك الصلاحية الكافية لتنفيذ هذا الإجراء.' });
      return;
    }
    next();
  };
}

function parsePositiveId(raw: unknown): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function validateLogoDataUrl(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'صيغة شعار النادي غير صالحة.' };
  }
  const match = raw.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'يُسمح برفع الشعار بصيغ PNG أو JPEG أو WebP فقط.' };
  }
  const format = match[1];
  const base64 = match[2];
  const buf = Buffer.from(base64, 'base64');
  if (buf.length === 0 || buf.length > 512 * 1024) {
    return { ok: false, error: 'حجم شعار النادي يجب ألا يتجاوز 512 كيلوبايت.' };
  }
  const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (format === 'png' && !isPng) ||
    (format === 'jpeg' && !isJpg) ||
    (format === 'webp' && !isWebp)
  ) {
    return { ok: false, error: 'محتوى ملف الشعار لا يطابق الصيغة المحددة.' };
  }
  return { ok: true, value: raw };
}

function getOwnedVerifiedClub(user: AuthUser): ClubRow | null {
  return queryOne<ClubRow>(
    "SELECT * FROM clubs WHERE owner_user_id = ? AND verification_status = 'verified' ORDER BY id DESC LIMIT 1",
    [user.id]
  );
}

app.use(authenticateOptional);

// --- 1. Authentication & First-Run Admin Claim ---
app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
  const row = queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'");
  const adminExists = (row?.c ?? 0) > 0;
  const requiresSetupPasscode = Boolean(process.env.ADMIN_SETUP_PASSCODE && process.env.ADMIN_SETUP_PASSCODE.trim());
  res.json({ adminExists, requiresSetupPasscode });
});

app.post('/api/auth/setup-admin', (req: Request, res: Response) => {
  const existingAdmin = queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'");
  if ((existingAdmin?.c ?? 0) > 0) {
    res.status(403).json({ error: 'تم إنشاء حساب المسؤول الرئيسي مسبقاً. المسار مغلق.' });
    return;
  }

  const { username, display_name, roblox_username, email, password, setup_passcode } = (req.body ||
    {}) as Record<string, unknown>;

  const configuredPasscode = (process.env.ADMIN_SETUP_PASSCODE || '').trim();
  if (configuredPasscode) {
    if (typeof setup_passcode !== 'string') {
      res.status(403).json({ error: 'رمز التفعيل غير صحيح.' });
      return;
    }
    const providedBuf = Buffer.from(setup_passcode.trim());
    const expectedBuf = Buffer.from(configuredPasscode);
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      res.status(403).json({ error: 'رمز التفعيل غير صحيح.' });
      return;
    }
  }

  if (
    typeof username !== 'string' ||
    typeof display_name !== 'string' ||
    typeof roblox_username !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !display_name.trim() ||
    !roblox_username.trim() ||
    !email.trim() ||
    !password
  ) {
    res.status(400).json({ error: 'يرجى تعبئة جميع الحقول المطلوبة.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' });
    return;
  }
  const dup = queryOne<{ id: number }>('SELECT id FROM users WHERE username = ? OR email = ?', [
    username.trim(),
    email.trim(),
  ]);
  if (dup) {
    res.status(409).json({ error: 'اسم المستخدم أو البريد الإلكتروني مستخدم مسبقاً.' });
    return;
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const info = execute(
    `INSERT INTO users (username, display_name, roblox_username, email, password_hash, role, club_id, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 'admin', NULL, 1, ?)`,
    [username.trim(), display_name.trim(), roblox_username.trim(), email.trim(), hashPassword(password), now]
  );

  const adminUser = queryOne<AuthUser>(
    'SELECT id, username, display_name, roblox_username, email, role, club_id, is_active, created_at FROM users WHERE id = ?',
    [info.lastInsertRowid]
  );
  if (!adminUser) {
    res.status(500).json({ error: 'تعذر إنشاء حساب المسؤول الرئيسي.' });
    return;
  }
  const token = signToken({ id: adminUser.id, role: adminUser.role });
  res.status(201).json({
    token,
    user: adminUser,
    message: 'تم تفعيل حساب المسؤول الرئيسي بنجاح.',
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = (req.body || {}) as { username?: string; password?: string };
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' });
    return;
  }
  const user = queryOne<AuthUser & { password_hash: string }>(
    'SELECT * FROM users WHERE username = ? OR email = ?',
    [username.trim(), username.trim()]
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
    return;
  }
  if (user.is_active !== 1) {
    res.status(403).json({ error: 'تم إيقاف هذا الحساب من قِبل الإدارة.' });
    return;
  }
  const safeUser: AuthUser = {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    roblox_username: user.roblox_username,
    email: user.email,
    role: user.role,
    club_id: user.club_id,
    is_active: user.is_active,
  };
  const token = signToken({ id: user.id, role: user.role });
  res.json({ token, user: safeUser, message: 'تم تسجيل الدخول بنجاح.' });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { username, display_name, roblox_username, email, password } = (req.body || {}) as Record<
    string,
    unknown
  >;
  if (
    typeof username !== 'string' ||
    typeof display_name !== 'string' ||
    typeof roblox_username !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !display_name.trim() ||
    !roblox_username.trim() ||
    !email.trim() ||
    !password
  ) {
    res.status(400).json({ error: 'يرجى تعبئة جميع الحقول المطلوبة.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' });
    return;
  }
  const exists = queryOne<{ id: number }>('SELECT id FROM users WHERE username = ? OR email = ?', [
    username.trim(),
    email.trim(),
  ]);
  if (exists) {
    res.status(409).json({ error: 'اسم المستخدم أو البريد الإلكتروني مستخدم مسبقاً.' });
    return;
  }
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const info = execute(
    `INSERT INTO users (username, display_name, roblox_username, email, password_hash, role, club_id, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 'member', NULL, 1, ?)`,
    [username.trim(), display_name.trim(), roblox_username.trim(), email.trim(), hashPassword(password), now]
  );
  const newUser = queryOne<AuthUser>(
    'SELECT id, username, display_name, roblox_username, email, role, club_id, is_active FROM users WHERE id = ?',
    [info.lastInsertRowid]
  );
  if (!newUser) {
    res.status(500).json({ error: 'تعذر إنشاء الحساب.' });
    return;
  }
  const token = signToken({ id: newUser.id, role: newUser.role });
  res.status(201).json({ token, user: newUser, message: 'تم إنشاء الحساب بنجاح.' });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

// --- 2. Home summary (strictly real verified records) ---
app.get('/api/home', (_req: Request, res: Response) => {
  const latestNews = queryAll(
    `SELECT n.*, c.name AS club_name, (c.verification_status = 'verified') AS club_verified
     FROM news n
     LEFT JOIN clubs c ON n.club_id = c.id
     WHERE n.club_id IS NULL OR c.verification_status = 'verified'
     ORDER BY n.published_at DESC, n.id DESC
     LIMIT 4`
  );
  const featuredClubs = queryAll(
    `SELECT c.*, (SELECT COUNT(*) FROM players p WHERE p.current_club_id = c.id) AS player_count
     FROM clubs c
     WHERE c.verification_status = 'verified'
     ORDER BY c.is_featured DESC, c.trophies DESC, c.wins DESC, c.id ASC
     LIMIT 4`
  );
  const latestTransfers = queryAll(`
    SELECT t.*, p.name AS player_name, p.roblox_username, p.position,
           fc.name AS from_club_name, fc.short_name AS from_club_short,
           tc.name AS to_club_name, tc.short_name AS to_club_short
    FROM transfers t
    JOIN players p ON t.player_id = p.id
    LEFT JOIN clubs fc ON t.from_club_id = fc.id
    LEFT JOIN clubs tc ON t.to_club_id = tc.id
    WHERE t.status = 'مكتمل'
    ORDER BY t.transfer_date DESC, t.id DESC
    LIMIT 5
  `);
  const upcomingMatches = queryAll(`
    SELECT m.*, hc.name AS home_name, hc.short_name AS home_short, hc.logo_data AS home_logo,
           ac.name AS away_name, ac.short_name AS away_short, ac.logo_data AS away_logo,
           tr.name AS tournament_name
    FROM matches m
    JOIN clubs hc ON m.home_club_id = hc.id
    JOIN clubs ac ON m.away_club_id = ac.id
    LEFT JOIN tournaments tr ON m.tournament_id = tr.id
    WHERE m.status = 'قادمة' AND hc.verification_status = 'verified' AND ac.verification_status = 'verified'
    ORDER BY m.match_date ASC
    LIMIT 4
  `);
  const recentResults = queryAll(`
    SELECT m.*, hc.name AS home_name, hc.short_name AS home_short, hc.logo_data AS home_logo,
           ac.name AS away_name, ac.short_name AS away_short, ac.logo_data AS away_logo,
           tr.name AS tournament_name
    FROM matches m
    JOIN clubs hc ON m.home_club_id = hc.id
    JOIN clubs ac ON m.away_club_id = ac.id
    LEFT JOIN tournaments tr ON m.tournament_id = tr.id
    WHERE m.status = 'منتهية' AND hc.verification_status = 'verified' AND ac.verification_status = 'verified'
    ORDER BY m.match_date DESC
    LIMIT 4
  `);
  const champions = queryAll(`
    SELECT tr.*, c.name AS champion_name, c.short_name AS champion_short, c.logo_data AS champion_logo
    FROM tournaments tr
    JOIN clubs c ON tr.champion_club_id = c.id
    WHERE tr.champion_club_id IS NOT NULL AND c.verification_status = 'verified'
    ORDER BY tr.id DESC
  `);
  const counts = {
    clubs: queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM clubs WHERE verification_status = 'verified'")?.c ?? 0,
    players:
      queryOne<{ c: number }>(
        "SELECT COUNT(*) AS c FROM players p LEFT JOIN clubs c ON p.current_club_id = c.id WHERE p.current_club_id IS NULL OR c.verification_status = 'verified'"
      )?.c ?? 0,
    matches: queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM matches')?.c ?? 0,
    tournaments: queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM tournaments')?.c ?? 0,
  };
  res.json({ latestNews, featuredClubs, latestTransfers, upcomingMatches, recentResults, champions, counts });
});

// --- 3. Verified Clubs Directory & Club Requests ---
app.get('/api/clubs', (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const featured = typeof req.query.featured === 'string' ? req.query.featured : '';
  let sql = "SELECT * FROM clubs WHERE verification_status = 'verified'";
  const params: unknown[] = [];
  if (featured === '1') {
    sql += ' AND is_featured = 1';
  }
  if (q) {
    sql += ' AND (name LIKE ? OR city LIKE ? OR manager_name LIKE ? OR coach_name LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY is_featured DESC, trophies DESC, wins DESC, id ASC';
  const clubs = queryAll<{ id: number } & Record<string, unknown>>(sql, params);
  const counts = queryAll<{ club_id: number; player_count: number }>(
    'SELECT current_club_id AS club_id, COUNT(*) AS player_count FROM players GROUP BY current_club_id'
  );
  const countMap = Object.fromEntries(counts.map((r) => [r.club_id, r.player_count]));
  res.json(clubs.map((c) => ({ ...c, player_count: countMap[c.id] || 0 })));
});

app.get('/api/clubs/:id', (req: AuthenticatedRequest, res: Response) => {
  const clubId = parsePositiveId(req.params.id);
  if (!clubId) {
    res.status(400).json({ error: 'معرف النادي غير صالح.' });
    return;
  }
  const club = queryOne<ClubRow>('SELECT * FROM clubs WHERE id = ?', [clubId]);
  if (!club) {
    res.status(404).json({ error: 'النادي غير موجود.' });
    return;
  }
  const canViewUnverified =
    req.user && (req.user.role === 'admin' || req.user.id === club.owner_user_id);
  if (club.verification_status !== 'verified' && !canViewUnverified) {
    res.status(403).json({ error: 'هذا النادي غير موثق حالياً.' });
    return;
  }
  const players = queryAll(
    `SELECT p.*, c.name AS current_club_name, c.short_name AS current_club_short,
            c.logo_data AS current_club_logo, (c.verification_status = 'verified') AS current_club_verified
     FROM players p
     LEFT JOIN clubs c ON p.current_club_id = c.id
     WHERE p.current_club_id = ?
     ORDER BY p.is_starter DESC, p.jersey_number ASC, p.id ASC`,
    [club.id]
  );
  const matches = queryAll(
    `
    SELECT m.*, hc.name AS home_name, hc.short_name AS home_short, hc.logo_data AS home_logo,
           ac.name AS away_name, ac.short_name AS away_short, ac.logo_data AS away_logo,
           tr.name AS tournament_name
    FROM matches m
    JOIN clubs hc ON m.home_club_id = hc.id
    JOIN clubs ac ON m.away_club_id = ac.id
    LEFT JOIN tournaments tr ON m.tournament_id = tr.id
    WHERE m.home_club_id = ? OR m.away_club_id = ?
    ORDER BY m.match_date DESC
  `,
    [club.id, club.id]
  );
  const transfers = queryAll(
    `
    SELECT t.*, p.name AS player_name, p.roblox_username, p.position,
           fc.name AS from_club_name, tc.name AS to_club_name
    FROM transfers t
    JOIN players p ON t.player_id = p.id
    LEFT JOIN clubs fc ON t.from_club_id = fc.id
    LEFT JOIN clubs tc ON t.to_club_id = tc.id
    WHERE t.status = 'مكتمل' AND (t.from_club_id = ? OR t.to_club_id = ?)
    ORDER BY t.transfer_date DESC
  `,
    [club.id, club.id]
  );
  const news = queryAll(
    `SELECT n.*, c.name AS club_name, (c.verification_status = 'verified') AS club_verified
     FROM news n
     LEFT JOIN clubs c ON n.club_id = c.id
     WHERE n.club_id = ?
     ORDER BY n.published_at DESC, n.id DESC`,
    [club.id]
  );
  res.json({ club, players, matches, transfers, news });
});

// Any registered user can request club creation & verification
app.post('/api/clubs/request', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;

  const existingActive = queryOne<{ id: number; verification_status: string }>(
    "SELECT id, verification_status FROM clubs WHERE owner_user_id = ? AND verification_status IN ('pending', 'verified', 'suspended')",
    [req.user.id]
  );
  if (existingActive) {
    res.status(409).json({
      error:
        existingActive.verification_status === 'pending'
          ? 'لديك طلب إنشاء نادٍ قيد المراجعة بالفعل.'
          : 'لديك نادٍ مسجل بالفعل على هذا الحساب.',
    });
    return;
  }

  const { name, short_name, manager_name, coach_name, city, stadium, description, logo_data } =
    (req.body || {}) as Record<string, unknown>;

  if (
    typeof name !== 'string' ||
    typeof short_name !== 'string' ||
    typeof manager_name !== 'string' ||
    !name.trim() ||
    !short_name.trim() ||
    !manager_name.trim()
  ) {
    res.status(400).json({ error: 'يرجى إدخال اسم النادي والاختصار واسم المدير.' });
    return;
  }

  const duplicateName = queryOne<{ id: number }>(
    "SELECT id FROM clubs WHERE LOWER(name) = LOWER(?) AND verification_status != 'rejected'",
    [name.trim()]
  );
  if (duplicateName) {
    res.status(409).json({ error: 'يوجد نادٍ مسجل بهذا الاسم بالفعل.' });
    return;
  }

  const logoCheck = validateLogoDataUrl(logo_data);
  if (!logoCheck.ok) {
    res.status(400).json({ error: logoCheck.error });
    return;
  }

  const now = new Date().toISOString().slice(0, 10);
  const info = execute(
    `INSERT INTO clubs (
       name, short_name, logo_data, city, manager_name, coach_name, stadium,
       founded_year, description, formation, owner_user_id, verification_status,
       rejection_reason, verified_at, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '1-2-1', ?, 'pending', '', NULL, ?)`,
    [
      name.trim(),
      short_name.trim().slice(0, 4),
      logoCheck.value,
      typeof city === 'string' && city.trim() ? city.trim() : 'سيرفر الخليج',
      manager_name.trim(),
      typeof coach_name === 'string' ? coach_name.trim() : '',
      typeof stadium === 'string' ? stadium.trim() : '',
      new Date().getFullYear(),
      typeof description === 'string' ? description.trim() : '',
      req.user.id,
      now,
    ]
  );

  res.status(201).json({
    club: queryOne('SELECT * FROM clubs WHERE id = ?', [info.lastInsertRowid]),
    message: 'تم إرسال طلب إنشاء وتوثيق النادي إلى المسؤول الرئيسي للمراجعة.',
  });
});

// --- 4. Club Manager Dashboard APIs (Strictly Owned & Verified Club Only!) ---
app.get('/api/my-club', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = queryOne<ClubRow>(
    'SELECT * FROM clubs WHERE owner_user_id = ? ORDER BY id DESC LIMIT 1',
    [req.user.id]
  );
  if (!club) {
    res.json({ club: null, players: [], announcements: [], transfers: [] });
    return;
  }
  const players = queryAll(
    `SELECT p.*, c.name AS current_club_name, c.short_name AS current_club_short,
            c.logo_data AS current_club_logo, (c.verification_status = 'verified') AS current_club_verified
     FROM players p
     LEFT JOIN clubs c ON p.current_club_id = c.id
     WHERE p.current_club_id = ?
     ORDER BY p.is_starter DESC, p.jersey_number ASC, p.id ASC`,
    [club.id]
  );
  const announcements = queryAll(
    'SELECT * FROM news WHERE club_id = ? ORDER BY published_at DESC, id DESC',
    [club.id]
  );
  const transfers = queryAll(
    `SELECT t.*, p.name AS player_name, p.roblox_username, p.position,
            fc.name AS from_club_name, tc.name AS to_club_name
     FROM transfers t
     JOIN players p ON t.player_id = p.id
     LEFT JOIN clubs fc ON t.from_club_id = fc.id
     LEFT JOIN clubs tc ON t.to_club_id = tc.id
     WHERE t.from_club_id = ? OR t.to_club_id = ?
     ORDER BY t.transfer_date DESC, t.id DESC`,
    [club.id, club.id]
  );
  res.json({ club, players, announcements, transfers });
});

app.put('/api/my-club', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'لا تملك نادياً موثقاً لتعديله.' });
    return;
  }
  const { name, short_name, manager_name, coach_name, stadium, city, description, logo_data } =
    (req.body || {}) as Record<string, unknown>;

  let nextLogo = club.logo_data;
  if (logo_data !== undefined) {
    const logoCheck = validateLogoDataUrl(logo_data);
    if (!logoCheck.ok) {
      res.status(400).json({ error: logoCheck.error });
      return;
    }
    nextLogo = logoCheck.value;
  }

  execute(
    `UPDATE clubs SET name=?, short_name=?, logo_data=?, manager_name=?, coach_name=?, stadium=?, city=?, description=? WHERE id=? AND owner_user_id=?`,
    [
      typeof name === 'string' && name.trim() ? name.trim() : club.name,
      typeof short_name === 'string' && short_name.trim() ? short_name.trim().slice(0, 4) : club.short_name,
      nextLogo,
      typeof manager_name === 'string' && manager_name.trim() ? manager_name.trim() : club.manager_name,
      typeof coach_name === 'string' ? coach_name.trim() : club.coach_name,
      typeof stadium === 'string' ? stadium.trim() : club.stadium,
      typeof city === 'string' && city.trim() ? city.trim() : club.city,
      typeof description === 'string' ? description.trim() : club.description,
      club.id,
      req.user.id,
    ]
  );
  res.json({
    club: queryOne('SELECT * FROM clubs WHERE id = ?', [club.id]),
    message: 'تم تحديث بيانات النادي بنجاح.',
  });
});

app.put('/api/my-club/lineup', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'لا تملك نادياً موثقاً لتعديل تشكيلته.' });
    return;
  }
  const { formation, lineup } = (req.body || {}) as {
    formation?: string;
    lineup?: Array<{
      player_id: number;
      position: string;
      is_starter: boolean;
      tactical_slot: string;
      jersey_number?: number;
    }>;
  };
  if (typeof formation === 'string' && formation.trim()) {
    execute('UPDATE clubs SET formation = ? WHERE id = ? AND owner_user_id = ?', [
      formation.trim(),
      club.id,
      req.user.id,
    ]);
  }
  if (Array.isArray(lineup)) {
    for (const item of lineup) {
      const pid = parsePositiveId(item.player_id);
      if (!pid) continue;
      // Strict ownership check: only update players currently belonging to this manager's verified club
      execute(
        `UPDATE players SET position = ?, is_starter = ?, tactical_slot = ?, jersey_number = COALESCE(?, jersey_number)
         WHERE id = ? AND current_club_id = ?`,
        [
          typeof item.position === 'string' && item.position.trim() ? item.position.trim() : 'وسط',
          item.is_starter ? 1 : 0,
          typeof item.tactical_slot === 'string' ? item.tactical_slot.trim() : '',
          item.jersey_number !== undefined ? Number(item.jersey_number) : null,
          pid,
          club.id,
        ]
      );
    }
  }
  res.json({ message: 'تم حفظ التشكيلة والمراكز بنجاح.' });
});

app.post('/api/my-club/players', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'يجب أن يكون ناديك موثقاً لإضافة اللاعبين.' });
    return;
  }
  const { name, roblox_username, position, jersey_number, is_starter, tactical_slot, bio } =
    (req.body || {}) as Record<string, unknown>;
  if (
    typeof name !== 'string' ||
    typeof roblox_username !== 'string' ||
    typeof position !== 'string' ||
    !name.trim() ||
    !roblox_username.trim() ||
    !position.trim()
  ) {
    res.status(400).json({ error: 'يرجى إدخال اسم اللاعب وحساب Roblox والمركز.' });
    return;
  }
  const now = new Date().toISOString().slice(0, 10);
  const info = execute(
    `INSERT INTO players (name, roblox_username, position, jersey_number, current_club_id, is_starter, tactical_slot, bio, previous_clubs, appearances, goals, assists, clean_sheets, rating, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 0, 0, 0, NULL, ?)`,
    [
      name.trim(),
      roblox_username.trim(),
      position.trim(),
      Number(jersey_number) || 10,
      club.id,
      is_starter === false || is_starter === 0 ? 0 : 1,
      typeof tactical_slot === 'string' ? tactical_slot.trim() : '',
      typeof bio === 'string' ? bio.trim() : '',
      now,
    ]
  );
  res.status(201).json({
    player: queryOne('SELECT * FROM players WHERE id = ?', [info.lastInsertRowid]),
    message: 'تمت إضافة اللاعب إلى قائمة النادي بنجاح.',
  });
});

app.put('/api/my-club/players/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'لا تملك نادياً موثقاً.' });
    return;
  }
  const pid = parsePositiveId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'معرف اللاعب غير صالح.' });
    return;
  }
  const existing = queryOne<{
    id: number;
    name: string;
    roblox_username: string;
    position: string;
    jersey_number: number;
    current_club_id: number | null;
    is_starter: number;
    tactical_slot: string;
    bio: string;
  }>('SELECT * FROM players WHERE id = ?', [pid]);
  if (!existing || existing.current_club_id !== club.id) {
    res.status(403).json({ error: 'لا يمكنك تعديل لاعب لا ينتمي إلى ناديك.' });
    return;
  }
  const { name, roblox_username, position, jersey_number, is_starter, tactical_slot, bio } =
    (req.body || {}) as Record<string, unknown>;
  execute(
    `UPDATE players SET name=?, roblox_username=?, position=?, jersey_number=?, is_starter=?, tactical_slot=?, bio=? WHERE id=? AND current_club_id=?`,
    [
      typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      typeof roblox_username === 'string' && roblox_username.trim()
        ? roblox_username.trim()
        : existing.roblox_username,
      typeof position === 'string' && position.trim() ? position.trim() : existing.position,
      jersey_number !== undefined ? Number(jersey_number) : existing.jersey_number,
      is_starter !== undefined ? (is_starter ? 1 : 0) : existing.is_starter,
      typeof tactical_slot === 'string' ? tactical_slot.trim() : existing.tactical_slot,
      typeof bio === 'string' ? bio.trim() : existing.bio,
      existing.id,
      club.id,
    ]
  );
  res.json({
    player: queryOne('SELECT * FROM players WHERE id = ?', [existing.id]),
    message: 'تم تحديث بيانات اللاعب بنجاح.',
  });
});

app.delete('/api/my-club/players/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'لا تملك نادياً موثقاً.' });
    return;
  }
  const pid = parsePositiveId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'معرف اللاعب غير صالح.' });
    return;
  }
  const existing = queryOne<{ id: number; current_club_id: number | null }>(
    'SELECT id, current_club_id FROM players WHERE id = ?',
    [pid]
  );
  if (!existing || existing.current_club_id !== club.id) {
    res.status(403).json({ error: 'لا يمكنك حذف لاعب لا ينتمي إلى ناديك.' });
    return;
  }
  execute('DELETE FROM players WHERE id = ? AND current_club_id = ?', [pid, club.id]);
  res.json({ message: 'تم حذف اللاعب من قائمة النادي.' });
});

app.post('/api/my-club/announcements', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'يجب أن يكون ناديك موثقاً لنشر إعلانات النادي.' });
    return;
  }
  const { title, summary, content } = (req.body || {}) as Record<string, unknown>;
  if (
    typeof title !== 'string' ||
    typeof summary !== 'string' ||
    typeof content !== 'string' ||
    !title.trim() ||
    !summary.trim() ||
    !content.trim()
  ) {
    res.status(400).json({ error: 'يرجى إدخال عنوان الإعلان والملخص والتفاصيل.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const info = execute(
    `INSERT INTO news (title, category, summary, content, club_id, author_user_id, author_name, published_at, is_featured)
     VALUES (?, 'أخبار الأندية', ?, ?, ?, ?, ?, ?, 0)`,
    [title.trim(), summary.trim(), content.trim(), club.id, req.user.id, req.user.display_name, today]
  );
  res.status(201).json({
    announcement: queryOne('SELECT * FROM news WHERE id = ?', [info.lastInsertRowid]),
    message: 'تم نشر إعلان النادي بنجاح.',
  });
});

app.delete('/api/my-club/announcements/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'لا تملك نادياً موثقاً.' });
    return;
  }
  const nid = parsePositiveId(req.params.id);
  if (!nid) {
    res.status(400).json({ error: 'معرف الإعلان غير صالح.' });
    return;
  }
  const existing = queryOne<{ id: number; club_id: number | null }>('SELECT id, club_id FROM news WHERE id = ?', [nid]);
  if (!existing || existing.club_id !== club.id) {
    res.status(403).json({ error: 'لا يمكنك حذف إعلان لا يخص ناديك.' });
    return;
  }
  execute('DELETE FROM news WHERE id = ? AND club_id = ?', [nid, club.id]);
  res.json({ message: 'تم حذف إعلان النادي.' });
});

app.post('/api/my-club/transfers', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return;
  const club = getOwnedVerifiedClub(req.user);
  if (!club) {
    res.status(403).json({ error: 'يجب أن يكون ناديك موثقاً لتقديم طلبات الانتقال.' });
    return;
  }
  const { player_id, to_club_id, transfer_type, fee, notes } = (req.body || {}) as Record<
    string,
    unknown
  >;
  const pid = parsePositiveId(player_id);
  if (!pid || typeof transfer_type !== 'string' || !transfer_type.trim()) {
    res.status(400).json({ error: 'يرجى تحديد اللاعب ونوع الانتقال.' });
    return;
  }
  const player = queryOne<{ id: number; current_club_id: number | null }>(
    'SELECT id, current_club_id FROM players WHERE id = ?',
    [pid]
  );
  if (!player) {
    res.status(404).json({ error: 'اللاعب غير موجود.' });
    return;
  }
  const targetClubId = to_club_id ? parsePositiveId(to_club_id) : club.id;
  if (!targetClubId) {
    res.status(400).json({ error: 'النادي الوجهة غير صالح.' });
    return;
  }
  const destClub = queryOne<{ id: number; verification_status: string }>(
    "SELECT id, verification_status FROM clubs WHERE id = ? AND verification_status = 'verified'",
    [targetClubId]
  );
  if (!destClub) {
    res.status(400).json({ error: 'النادي الوجهة يجب أن يكون موثقاً.' });
    return;
  }
  // Ownership check: either player is being signed TO this manager's club, or player currently belongs to this manager's club
  if (targetClubId !== club.id && player.current_club_id !== club.id) {
    res.status(403).json({ error: 'يمكنك تقديم طلبات الانتقال للاعبي ناديك أو لضم لاعبين إلى ناديك فقط.' });
    return;
  }
  if (player.current_club_id === targetClubId) {
    res.status(400).json({ error: 'اللاعب مسجل بالفعل في هذا النادي.' });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const feeText =
    typeof fee === 'string' && fee.trim()
      ? fee.trim()
      : transfer_type === 'انتقال حر'
        ? 'انتقال حر'
        : 'اتفاق ودي';

  const info = execute(
    `INSERT INTO transfers (player_id, from_club_id, to_club_id, transfer_type, fee, transfer_date, status, requested_by_user_id, notes)
     VALUES (?, ?, ?, ?, ?, ?, 'معلق', ?, ?)`,
    [
      player.id,
      player.current_club_id,
      targetClubId,
      transfer_type.trim(),
      feeText,
      today,
      req.user.id,
      typeof notes === 'string' ? notes.trim() : '',
    ]
  );
  res.status(201).json({
    transfer: queryOne('SELECT * FROM transfers WHERE id = ?', [info.lastInsertRowid]),
    message: 'تم إرسال طلب الانتقال لمراجعة المسؤول الرئيسي.',
  });
});

// --- 5. Players Public Directory & Profiles ---
app.get('/api/players', (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const position = typeof req.query.position === 'string' ? req.query.position : '';
  const club_id = typeof req.query.club_id === 'string' ? req.query.club_id : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : '';

  let sql = `
    SELECT p.*, c.name AS current_club_name, c.short_name AS current_club_short,
           c.logo_data AS current_club_logo, (c.verification_status = 'verified') AS current_club_verified
    FROM players p
    LEFT JOIN clubs c ON p.current_club_id = c.id
    WHERE (p.current_club_id IS NULL OR c.verification_status = 'verified')
  `;
  const params: unknown[] = [];
  if (q) {
    sql += ' AND (p.name LIKE ? OR p.roblox_username LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (position && position !== 'الكل') {
    sql += ' AND p.position = ?';
    params.push(position);
  }
  if (club_id && club_id !== 'الكل') {
    const cid = parsePositiveId(club_id);
    if (cid) {
      sql += ' AND p.current_club_id = ?';
      params.push(cid);
    }
  }
  const sortMap: Record<string, string> = {
    goals: 'p.goals DESC, p.assists DESC, p.id DESC',
    assists: 'p.assists DESC, p.goals DESC, p.id DESC',
    appearances: 'p.appearances DESC, p.id DESC',
    rating: 'COALESCE(p.rating, 0) DESC, p.goals DESC, p.id DESC',
  };
  sql += ` ORDER BY ${sortMap[sort] || 'p.id DESC'}`;
  res.json(queryAll(sql, params));
});

app.get('/api/players/:id', (req: Request, res: Response) => {
  const pid = parsePositiveId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'معرف اللاعب غير صالح.' });
    return;
  }
  const player = queryOne(
    `SELECT p.*, c.name AS current_club_name, c.short_name AS current_club_short,
            c.logo_data AS current_club_logo, (c.verification_status = 'verified') AS current_club_verified
     FROM players p
     LEFT JOIN clubs c ON p.current_club_id = c.id
     WHERE p.id = ? AND (p.current_club_id IS NULL OR c.verification_status = 'verified')`,
    [pid]
  );
  if (!player) {
    res.status(404).json({ error: 'اللاعب غير موجود.' });
    return;
  }
  const transfers = queryAll(
    `SELECT t.*, fc.name AS from_club_name, tc.name AS to_club_name
     FROM transfers t
     LEFT JOIN clubs fc ON t.from_club_id = fc.id
     LEFT JOIN clubs tc ON t.to_club_id = tc.id
     WHERE t.player_id = ? AND t.status = 'مكتمل'
     ORDER BY t.transfer_date DESC, t.id DESC`,
    [pid]
  );
  res.json({ player, transfers });
});

// --- 6. Transfers ---
function applyTransferToPlayer(
  player: { id: number; current_club_id: number | null; previous_clubs: string },
  toClubId: number
): void {
  let prev: string[] = [];
  try {
    prev = JSON.parse(player.previous_clubs || '[]') as string[];
  } catch {
    prev = [];
  }
  if (player.current_club_id) {
    const oldClub = queryOne<{ name: string }>('SELECT name FROM clubs WHERE id = ?', [player.current_club_id]);
    if (oldClub && !prev.includes(oldClub.name)) prev.push(oldClub.name);
  }
  execute('UPDATE players SET current_club_id = ?, previous_clubs = ? WHERE id = ?', [
    toClubId,
    JSON.stringify(prev),
    player.id,
  ]);
}

app.get('/api/transfers', (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const club_id = typeof req.query.club_id === 'string' ? req.query.club_id : '';
  const direction = typeof req.query.direction === 'string' ? req.query.direction : '';
  const q = typeof req.query.q === 'string' ? req.query.q : '';

  let sql = `
    SELECT t.*, p.name AS player_name, p.roblox_username, p.position,
           fc.name AS from_club_name, fc.short_name AS from_club_short,
           tc.name AS to_club_name, tc.short_name AS to_club_short,
           u.display_name AS requested_by_name
    FROM transfers t
    JOIN players p ON t.player_id = p.id
    LEFT JOIN clubs fc ON t.from_club_id = fc.id
    LEFT JOIN clubs tc ON t.to_club_id = tc.id
    LEFT JOIN users u ON t.requested_by_user_id = u.id
    WHERE 1=1
  `;
  const params: unknown[] = [];
  if (status && status !== 'الكل') {
    sql += ' AND t.status = ?';
    params.push(status);
  }
  if (type && type !== 'الكل') {
    sql += ' AND t.transfer_type = ?';
    params.push(type);
  }
  if (club_id && club_id !== 'الكل') {
    const cid = parsePositiveId(club_id);
    if (cid) {
      if (direction === 'in') {
        sql += ' AND t.to_club_id = ?';
        params.push(cid);
      } else if (direction === 'out') {
        sql += ' AND t.from_club_id = ?';
        params.push(cid);
      } else {
        sql += ' AND (t.from_club_id = ? OR t.to_club_id = ?)';
        params.push(cid, cid);
      }
    }
  }
  if (q) {
    sql += ' AND (p.name LIKE ? OR p.roblox_username LIKE ? OR fc.name LIKE ? OR tc.name LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY t.transfer_date DESC, t.id DESC';
  res.json(queryAll(sql, params));
});

app.put('/api/transfers/:id/review', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const transferId = parsePositiveId(req.params.id);
  if (!transferId) {
    res.status(400).json({ error: 'معرف الطلب غير صالح.' });
    return;
  }
  const { status } = (req.body || {}) as { status?: string };
  if (status !== 'مكتمل' && status !== 'مرفوض') {
    res.status(400).json({ error: 'حالة المراجعة يجب أن تكون مكتمل أو مرفوض.' });
    return;
  }
  const transfer = queryOne<{ id: number; status: string; player_id: number; to_club_id: number | null }>(
    'SELECT * FROM transfers WHERE id = ?',
    [transferId]
  );
  if (!transfer) {
    res.status(404).json({ error: 'طلب الانتقال غير موجود.' });
    return;
  }
  if (transfer.status !== 'معلق') {
    res.status(400).json({ error: 'تمت مراجعة هذا الطلب مسبقاً.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  execute('UPDATE transfers SET status = ?, transfer_date = ? WHERE id = ?', [status, today, transfer.id]);
  if (status === 'مكتمل' && transfer.to_club_id) {
    const player = queryOne<{ id: number; current_club_id: number | null; previous_clubs: string }>(
      'SELECT * FROM players WHERE id = ?',
      [transfer.player_id]
    );
    if (player) applyTransferToPlayer(player, transfer.to_club_id);
  }
  res.json({
    message: status === 'مكتمل' ? 'تمت الموافقة على الانتقال وتحديث سجل اللاعب.' : 'تم رفض طلب الانتقال.',
  });
});

// --- 7. Tournaments (Created & Managed by Admin / Moderator using Verified Clubs) ---
app.get('/api/tournaments', (_req: Request, res: Response) => {
  const tournaments = queryAll<{ id: number } & Record<string, unknown>>(`
    SELECT tr.*, c.name AS champion_name, c.short_name AS champion_short, c.logo_data AS champion_logo
    FROM tournaments tr
    LEFT JOIN clubs c ON tr.champion_club_id = c.id
    ORDER BY tr.id DESC
  `);
  const result = tournaments.map((tr) => {
    const standings = queryAll(
      `
      SELECT ts.*, c.name AS club_name, c.short_name AS club_short, c.logo_data AS club_logo
      FROM tournament_standings ts
      JOIN clubs c ON ts.club_id = c.id
      WHERE ts.tournament_id = ?
      ORDER BY ts.group_name ASC, ts.points DESC, (ts.gf - ts.ga) DESC, ts.gf DESC
    `,
      [tr.id]
    );
    const matches = queryAll(
      `
      SELECT m.*, hc.name AS home_name, hc.short_name AS home_short, hc.logo_data AS home_logo,
             ac.name AS away_name, ac.short_name AS away_short, ac.logo_data AS away_logo,
             ? AS tournament_name
      FROM matches m
      JOIN clubs hc ON m.home_club_id = hc.id
      JOIN clubs ac ON m.away_club_id = ac.id
      WHERE m.tournament_id = ?
      ORDER BY m.match_date ASC, m.id ASC
    `,
      [tr.name, tr.id]
    );
    return { ...tr, standings, matches };
  });
  res.json(result);
});

app.post('/api/tournaments', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const { name, season, type, status, description, start_date, group_a_clubs, group_b_clubs } = (req.body ||
    {}) as Record<string, unknown>;
  if (
    typeof name !== 'string' ||
    typeof season !== 'string' ||
    typeof type !== 'string' ||
    !name.trim() ||
    !season.trim() ||
    !type.trim()
  ) {
    res.status(400).json({ error: 'يرجى إدخال اسم البطولة والموسم والنظام.' });
    return;
  }
  const info = execute(
    `INSERT INTO tournaments (name, season, type, status, champion_club_id, description, start_date)
     VALUES (?, ?, ?, ?, NULL, ?, ?)`,
    [
      name.trim(),
      season.trim(),
      type.trim(),
      typeof status === 'string' && status.trim() ? status.trim() : 'قادمة',
      typeof description === 'string' ? description.trim() : '',
      typeof start_date === 'string' && start_date.trim()
        ? start_date.trim()
        : new Date().toISOString().slice(0, 10),
    ]
  );
  const tid = info.lastInsertRowid;
  if (tid && Array.isArray(group_a_clubs)) {
    for (const rawCid of group_a_clubs) {
      const cid = parsePositiveId(rawCid);
      if (cid) {
        execute('INSERT INTO tournament_standings (tournament_id, group_name, club_id) VALUES (?, ?, ?)', [
          tid,
          'المجموعة أ',
          cid,
        ]);
      }
    }
  }
  if (tid && Array.isArray(group_b_clubs)) {
    for (const rawCid of group_b_clubs) {
      const cid = parsePositiveId(rawCid);
      if (cid) {
        execute('INSERT INTO tournament_standings (tournament_id, group_name, club_id) VALUES (?, ?, ?)', [
          tid,
          'المجموعة ب',
          cid,
        ]);
      }
    }
  }
  res.status(201).json({
    tournament: queryOne('SELECT * FROM tournaments WHERE id = ?', [tid]),
    message: 'تم إنشاء البطولة بنجاح.',
  });
});

app.put('/api/tournaments/:id', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const tid = parsePositiveId(req.params.id);
  if (!tid) {
    res.status(400).json({ error: 'معرف البطولة غير صالح.' });
    return;
  }
  const existing = queryOne<{
    id: number;
    name: string;
    season: string;
    status: string;
    champion_club_id: number | null;
  }>('SELECT * FROM tournaments WHERE id = ?', [tid]);
  if (!existing) {
    res.status(404).json({ error: 'البطولة غير موجودة.' });
    return;
  }
  const { status, champion_club_id, name, season } = (req.body || {}) as Record<string, unknown>;
  const nextChampion =
    champion_club_id !== undefined
      ? champion_club_id
        ? parsePositiveId(champion_club_id)
        : null
      : existing.champion_club_id;
  execute('UPDATE tournaments SET name=?, season=?, status=?, champion_club_id=? WHERE id=?', [
    (typeof name === 'string' && name.trim() ? name : existing.name).trim(),
    (typeof season === 'string' && season.trim() ? season : existing.season).trim(),
    typeof status === 'string' && status.trim() ? status.trim() : existing.status,
    nextChampion,
    existing.id,
  ]);
  if (nextChampion && nextChampion !== existing.champion_club_id) {
    execute('UPDATE clubs SET trophies = trophies + 1 WHERE id = ?', [nextChampion]);
  }
  res.json({ message: 'تم تحديث بيانات البطولة بنجاح.' });
});

app.delete('/api/tournaments/:id', requireRoles('admin'), (req: Request, res: Response) => {
  const tid = parsePositiveId(req.params.id);
  if (!tid) {
    res.status(400).json({ error: 'معرف البطولة غير صالح.' });
    return;
  }
  const existing = queryOne('SELECT id FROM tournaments WHERE id = ?', [tid]);
  if (!existing) {
    res.status(404).json({ error: 'البطولة غير موجودة.' });
    return;
  }
  execute('DELETE FROM tournaments WHERE id = ?', [tid]);
  recalculateStats();
  res.json({ message: 'تم حذف البطولة بنجاح.' });
});

// --- 8. Match Center ---
app.get('/api/matches', (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const tournament_id = typeof req.query.tournament_id === 'string' ? req.query.tournament_id : '';
  const q = typeof req.query.q === 'string' ? req.query.q : '';

  let sql = `
    SELECT m.*, hc.name AS home_name, hc.short_name AS home_short, hc.logo_data AS home_logo,
           ac.name AS away_name, ac.short_name AS away_short, ac.logo_data AS away_logo,
           tr.name AS tournament_name
    FROM matches m
    JOIN clubs hc ON m.home_club_id = hc.id
    JOIN clubs ac ON m.away_club_id = ac.id
    LEFT JOIN tournaments tr ON m.tournament_id = tr.id
    WHERE hc.verification_status = 'verified' AND ac.verification_status = 'verified'
  `;
  const params: unknown[] = [];
  if (status && status !== 'الكل') {
    sql += ' AND m.status = ?';
    params.push(status);
  }
  if (tournament_id && tournament_id !== 'الكل') {
    const tid = parsePositiveId(tournament_id);
    if (tid) {
      sql += ' AND m.tournament_id = ?';
      params.push(tid);
    }
  }
  if (q) {
    sql += ' AND (hc.name LIKE ? OR ac.name LIKE ? OR m.round_name LIKE ? OR tr.name LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY CASE WHEN m.status = "قادمة" THEN 0 ELSE 1 END, m.match_date DESC, m.id DESC';
  res.json(queryAll(sql, params));
});

app.post('/api/matches', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const { tournament_id, round_name, stage, home_club_id, away_club_id, match_date, venue, status, home_score, away_score } =
    (req.body || {}) as Record<string, unknown>;
  const homeCid = parsePositiveId(home_club_id);
  const awayCid = parsePositiveId(away_club_id);
  if (!homeCid || !awayCid || typeof round_name !== 'string' || typeof match_date !== 'string' || !round_name.trim() || !match_date.trim()) {
    res.status(400).json({ error: 'يرجى تحديد الفريقين والدور وموعد المباراة.' });
    return;
  }
  if (homeCid === awayCid) {
    res.status(400).json({ error: 'لا يمكن اختيار نفس النادي كطرفين في المباراة.' });
    return;
  }
  const homeClub = queryOne<{ stadium: string; formation: string }>(
    "SELECT stadium, formation FROM clubs WHERE id = ? AND verification_status = 'verified'",
    [homeCid]
  );
  const awayClub = queryOne<{ stadium: string; formation: string }>(
    "SELECT stadium, formation FROM clubs WHERE id = ? AND verification_status = 'verified'",
    [awayCid]
  );
  if (!homeClub || !awayClub) {
    res.status(400).json({ error: 'يجب أن يكون كلا الناديين موثقين.' });
    return;
  }
  const homePlayers = queryAll<{ name: string }>(
    'SELECT name FROM players WHERE current_club_id = ? AND is_starter = 1 ORDER BY jersey_number ASC',
    [homeCid]
  ).map((p) => p.name);
  const awayPlayers = queryAll<{ name: string }>(
    'SELECT name FROM players WHERE current_club_id = ? AND is_starter = 1 ORDER BY jersey_number ASC',
    [awayCid]
  ).map((p) => p.name);
  const hasScores =
    home_score !== undefined && home_score !== '' && away_score !== undefined && away_score !== '';
  const matchStatus =
    typeof status === 'string' && status.trim() ? status.trim() : hasScores ? 'منتهية' : 'قادمة';

  const info = execute(
    `INSERT INTO matches (tournament_id, round_name, stage, home_club_id, away_club_id, home_score, away_score, match_date, status, venue, home_lineup, away_lineup, stats, events)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tournament_id ? parsePositiveId(tournament_id) : null,
      round_name.trim(),
      typeof stage === 'string' && stage.trim() ? stage.trim() : 'مجموعات',
      homeCid,
      awayCid,
      matchStatus === 'منتهية' ? Number(home_score || 0) : null,
      matchStatus === 'منتهية' ? Number(away_score || 0) : null,
      match_date.replace('T', ' '),
      matchStatus,
      (typeof venue === 'string' && venue.trim() ? venue : homeClub.stadium || 'الملعب الرئيسي').trim(),
      JSON.stringify({ formation: homeClub.formation || '1-2-1', players: homePlayers }),
      JSON.stringify({ formation: awayClub.formation || '1-2-1', players: awayPlayers }),
      JSON.stringify({}),
      JSON.stringify([]),
    ]
  );
  recalculateStats();
  res.status(201).json({
    match: queryOne('SELECT * FROM matches WHERE id = ?', [info.lastInsertRowid]),
    message: 'تمت إضافة المباراة بنجاح.',
  });
});

app.put('/api/matches/:id/result', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const matchId = parsePositiveId(req.params.id);
  if (!matchId) {
    res.status(400).json({ error: 'معرف المباراة غير صالح.' });
    return;
  }
  const match = queryOne<{ id: number; home_lineup: string; away_lineup: string; events: string }>(
    'SELECT * FROM matches WHERE id = ?',
    [matchId]
  );
  if (!match) {
    res.status(404).json({ error: 'المباراة غير موجودة.' });
    return;
  }
  const {
    home_score,
    away_score,
    status,
    possessionHome,
    shotsHome,
    shotsAway,
    onTargetHome,
    onTargetAway,
    cornersHome,
    cornersAway,
    home_players,
    away_players,
    goal_summary,
  } = (req.body || {}) as Record<string, unknown>;

  const nextStatus = typeof status === 'string' && status.trim() ? status.trim() : 'منتهية';
  const possH = possessionHome !== undefined && possessionHome !== '' ? Math.min(90, Math.max(10, Number(possessionHome))) : null;
  const statsObj =
    possH !== null
      ? {
          possessionHome: possH,
          possessionAway: 100 - possH,
          shotsHome: shotsHome !== undefined && shotsHome !== '' ? Number(shotsHome) : 0,
          shotsAway: shotsAway !== undefined && shotsAway !== '' ? Number(shotsAway) : 0,
          onTargetHome: onTargetHome !== undefined && onTargetHome !== '' ? Number(onTargetHome) : 0,
          onTargetAway: onTargetAway !== undefined && onTargetAway !== '' ? Number(onTargetAway) : 0,
          cornersHome: cornersHome !== undefined && cornersHome !== '' ? Number(cornersHome) : 0,
          cornersAway: cornersAway !== undefined && cornersAway !== '' ? Number(cornersAway) : 0,
        }
      : {};

  let hLineup: { formation?: string; players?: string[] } = {};
  let aLineup: { formation?: string; players?: string[] } = {};
  try {
    hLineup = JSON.parse(match.home_lineup || '{}') as { formation?: string; players?: string[] };
  } catch {
    hLineup = {};
  }
  try {
    aLineup = JSON.parse(match.away_lineup || '{}') as { formation?: string; players?: string[] };
  } catch {
    aLineup = {};
  }

  if (typeof home_players === 'string' && home_players.trim()) {
    hLineup = {
      formation: hLineup.formation || '1-2-1',
      players: home_players
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }
  if (typeof away_players === 'string' && away_players.trim()) {
    aLineup = {
      formation: aLineup.formation || '1-2-1',
      players: away_players
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }

  let eventsArr: unknown[] = [];
  try {
    eventsArr = JSON.parse(match.events || '[]') as unknown[];
  } catch {
    eventsArr = [];
  }
  if (typeof goal_summary === 'string' && goal_summary.trim()) {
    eventsArr = goal_summary
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ minute: 'حدث', team: 'home', player: line, assist: '', type: 'هدف' }));
  }

  execute(
    `UPDATE matches SET home_score=?, away_score=?, status=?, stats=?, home_lineup=?, away_lineup=?, events=? WHERE id=?`,
    [
      nextStatus === 'منتهية' ? Number(home_score ?? 0) : null,
      nextStatus === 'منتهية' ? Number(away_score ?? 0) : null,
      nextStatus,
      JSON.stringify(statsObj),
      JSON.stringify(hLineup),
      JSON.stringify(aLineup),
      JSON.stringify(eventsArr),
      match.id,
    ]
  );
  recalculateStats();
  res.json({ message: 'تم حفظ نتيجة المباراة وتحديث الترتيب والإحصائيات تلقائياً.' });
});

app.delete('/api/matches/:id', requireRoles('admin'), (req: Request, res: Response) => {
  const matchId = parsePositiveId(req.params.id);
  if (!matchId) {
    res.status(400).json({ error: 'معرف المباراة غير صالح.' });
    return;
  }
  const existing = queryOne('SELECT id FROM matches WHERE id = ?', [matchId]);
  if (!existing) {
    res.status(404).json({ error: 'المباراة غير موجودة.' });
    return;
  }
  execute('DELETE FROM matches WHERE id = ?', [matchId]);
  recalculateStats();
  res.json({ message: 'تم حذف المباراة.' });
});

// --- 9. News ---
app.get('/api/news', (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  let sql = `
    SELECT n.*, c.name AS club_name, (c.verification_status = 'verified') AS club_verified
    FROM news n
    LEFT JOIN clubs c ON n.club_id = c.id
    WHERE (n.club_id IS NULL OR c.verification_status = 'verified')
  `;
  const params: unknown[] = [];
  if (category && category !== 'الكل') {
    sql += ' AND n.category = ?';
    params.push(category);
  }
  if (q) {
    sql += ' AND (n.title LIKE ? OR n.summary LIKE ? OR n.content LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY n.published_at DESC, n.id DESC';
  res.json(queryAll(sql, params));
});

app.post('/api/news', requireRoles('admin', 'moderator'), (req: AuthenticatedRequest, res: Response) => {
  const { title, category, summary, content, club_id, is_featured } = (req.body || {}) as Record<string, unknown>;
  if (
    typeof title !== 'string' ||
    typeof category !== 'string' ||
    typeof summary !== 'string' ||
    typeof content !== 'string' ||
    !title.trim() ||
    !category.trim() ||
    !summary.trim() ||
    !content.trim()
  ) {
    res.status(400).json({ error: 'يرجى تعبئة العنوان والتصنيف والملخص والمحتوى.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const info = execute(
    `INSERT INTO news (title, category, summary, content, club_id, author_user_id, author_name, published_at, is_featured)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      title.trim(),
      category.trim(),
      summary.trim(),
      content.trim(),
      club_id ? parsePositiveId(club_id) : null,
      req.user?.id ?? null,
      req.user?.display_name || 'الإدارة',
      today,
      is_featured ? 1 : 0,
    ]
  );
  res.status(201).json({
    news: queryOne('SELECT * FROM news WHERE id = ?', [info.lastInsertRowid]),
    message: 'تم نشر الخبر بنجاح.',
  });
});

app.delete('/api/news/:id', requireRoles('admin', 'moderator'), (req: Request, res: Response) => {
  const newsId = parsePositiveId(req.params.id);
  if (!newsId) {
    res.status(400).json({ error: 'معرف الخبر غير صالح.' });
    return;
  }
  const existing = queryOne('SELECT id FROM news WHERE id = ?', [newsId]);
  if (!existing) {
    res.status(404).json({ error: 'الخبر غير موجود.' });
    return;
  }
  execute('DELETE FROM news WHERE id = ?', [newsId]);
  res.json({ message: 'تم حذف الخبر.' });
});

// --- 10. Main Admin Verification & User Governance (Admin Only) ---
app.get('/api/admin/clubs', requireRoles('admin'), (_req: Request, res: Response) => {
  const clubs = queryAll(`
    SELECT c.*, u.username AS owner_username, u.display_name AS owner_display_name,
           (SELECT COUNT(*) FROM players p WHERE p.current_club_id = c.id) AS player_count
    FROM clubs c
    LEFT JOIN users u ON c.owner_user_id = u.id
    ORDER BY CASE c.verification_status
               WHEN 'pending' THEN 0
               WHEN 'verified' THEN 1
               WHEN 'suspended' THEN 2
               ELSE 3
             END, c.id DESC
  `);
  res.json(clubs);
});

app.put('/api/admin/clubs/:id/verify', requireRoles('admin'), (req: Request, res: Response) => {
  const clubId = parsePositiveId(req.params.id);
  if (!clubId) {
    res.status(400).json({ error: 'معرف النادي غير صالح.' });
    return;
  }
  const club = queryOne<ClubRow>('SELECT * FROM clubs WHERE id = ?', [clubId]);
  if (!club) {
    res.status(404).json({ error: 'النادي غير موجود.' });
    return;
  }
  const { action, reason } = (req.body || {}) as { action?: string; reason?: string };
  if (!action || !['approve', 'reject', 'suspend', 'revoke', 'restore'].includes(action)) {
    res.status(400).json({ error: 'إجراء المراجعة غير صالح.' });
    return;
  }

  const now = new Date().toISOString().slice(0, 10);
  if (action === 'approve' || action === 'restore') {
    execute(
      `UPDATE clubs SET verification_status = 'verified', rejection_reason = '', verified_at = COALESCE(verified_at, ?) WHERE id = ?`,
      [now, club.id]
    );
    if (club.owner_user_id) {
      execute(
        `UPDATE users SET club_id = ?, role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'manager' END WHERE id = ?`,
        [club.id, club.owner_user_id]
      );
    }
    res.json({ message: 'تم توثيق النادي وتفعيل صلاحيات مدير النادي بنجاح.' });
    return;
  }

  if (action === 'reject') {
    execute(
      `UPDATE clubs SET verification_status = 'rejected', rejection_reason = ? WHERE id = ?`,
      [typeof reason === 'string' && reason.trim() ? reason.trim() : 'لم يستوفِ الطلب شروط التوثيق.', club.id]
    );
    if (club.owner_user_id) {
      execute(
        `UPDATE users SET club_id = NULL, role = CASE WHEN role = 'manager' THEN 'member' ELSE role END WHERE id = ?`,
        [club.owner_user_id]
      );
    }
    res.json({ message: 'تم رفض طلب توثيق النادي.' });
    return;
  }

  if (action === 'suspend') {
    execute(
      `UPDATE clubs SET verification_status = 'suspended', rejection_reason = ? WHERE id = ?`,
      [typeof reason === 'string' && reason.trim() ? reason.trim() : 'تم إيقاف النادي من قِبل المسؤول الرئيسي.', club.id]
    );
    res.json({ message: 'تم إيقاف النادي مؤقتاً وإخفاؤه من الدليل العام.' });
    return;
  }

  // revoke verification -> back to pending
  execute(
    `UPDATE clubs SET verification_status = 'pending', verified_at = NULL, rejection_reason = ? WHERE id = ?`,
    [typeof reason === 'string' ? reason.trim() : '', club.id]
  );
  if (club.owner_user_id) {
    execute(
      `UPDATE users SET club_id = NULL, role = CASE WHEN role = 'manager' THEN 'member' ELSE role END WHERE id = ?`,
      [club.owner_user_id]
    );
  }
  res.json({ message: 'تم إلغاء توثيق النادي.' });
});

app.put('/api/admin/clubs/:id/featured', requireRoles('admin'), (req: Request, res: Response) => {
  const clubId = parsePositiveId(req.params.id);
  if (!clubId) {
    res.status(400).json({ error: 'معرف النادي غير صالح.' });
    return;
  }
  const { is_featured } = (req.body || {}) as { is_featured?: boolean };
  execute('UPDATE clubs SET is_featured = ? WHERE id = ?', [is_featured ? 1 : 0, clubId]);
  res.json({ message: is_featured ? 'تم تمييز النادي في الرئيسية.' : 'تمت إزالة التمييز عن النادي.' });
});

app.delete('/api/admin/clubs/:id', requireRoles('admin'), (req: Request, res: Response) => {
  const clubId = parsePositiveId(req.params.id);
  if (!clubId) {
    res.status(400).json({ error: 'معرف النادي غير صالح.' });
    return;
  }
  const club = queryOne<ClubRow>('SELECT * FROM clubs WHERE id = ?', [clubId]);
  if (!club) {
    res.status(404).json({ error: 'النادي غير موجود.' });
    return;
  }
  if (club.owner_user_id) {
    execute(
      `UPDATE users SET club_id = NULL, role = CASE WHEN role = 'manager' THEN 'member' ELSE role END WHERE id = ?`,
      [club.owner_user_id]
    );
  }
  execute('DELETE FROM clubs WHERE id = ?', [clubId]);
  recalculateStats();
  res.json({ message: 'تم حذف النادي نهائياً.' });
});

app.get('/api/users', requireRoles('admin'), (_req: Request, res: Response) => {
  res.json(
    queryAll(
      'SELECT id, username, display_name, roblox_username, email, role, club_id, is_active, created_at FROM users ORDER BY id ASC'
    )
  );
});

app.put('/api/users/:id/role', requireRoles('admin'), (req: AuthenticatedRequest, res: Response) => {
  const userId = parsePositiveId(req.params.id);
  if (!userId) {
    res.status(400).json({ error: 'معرف المستخدم غير صالح.' });
    return;
  }
  const { role, is_active } = (req.body || {}) as { role?: string; is_active?: boolean | number };
  if (req.user && userId === req.user.id) {
    res.status(400).json({ error: 'لا يمكنك تعديل صلاحية أو حالة حسابك الشخصي أثناء الجلسة.' });
    return;
  }
  const targetUser = queryOne<AuthUser>('SELECT * FROM users WHERE id = ?', [userId]);
  if (!targetUser) {
    res.status(404).json({ error: 'المستخدم غير موجود.' });
    return;
  }
  const nextRole =
    role && ['admin', 'moderator', 'manager', 'member'].includes(role) ? role : targetUser.role;
  const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : targetUser.is_active;

  execute('UPDATE users SET role = ?, is_active = ? WHERE id = ?', [nextRole, nextActive, userId]);
  res.json({ message: 'تم تحديث بيانات المستخدم بنجاح.' });
});

async function startServer(): Promise<void> {
  await initDatabase();

  const distDir = path.join(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(distDir, 'index.html'));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TOUCHLINE HUB running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
