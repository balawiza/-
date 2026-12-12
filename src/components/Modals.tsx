import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Match, MatchEvent, MatchLineup, MatchStats, NewsArticle, Player, User } from '../types';
import { apiRequest, parseJsonSafe } from '../lib/api';
import { ClubCrest, VerifiedBadge } from './ClubCrest';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] bg-white border border-neutral-900 rounded-md shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="bg-[#0A0A0A] text-white px-5 py-3.5 flex items-center justify-between gap-4">
          <h3 className="text-base font-extrabold m-0 truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded border border-neutral-700 flex items-center justify-center hover:bg-white hover:text-black transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

interface AuthModalProps {
  initialMode: 'login' | 'register' | 'setup-admin';
  onClose: () => void;
  onAuthSuccess: (token: string, user: User, message: string) => void;
  onError: (msg: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode,
  onClose,
  onAuthSuccess,
  onError,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'setup-admin'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [adminExists, setAdminExists] = useState<boolean>(true);
  const [requiresSetupPasscode, setRequiresSetupPasscode] = useState<boolean>(false);

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regUsername, setRegUsername] = useState('');
  const [regDisplay, setRegDisplay] = useState('');
  const [regRoblox, setRegRoblox] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');

  useEffect(() => {
    apiRequest<{ adminExists: boolean; requiresSetupPasscode: boolean }>('/api/auth/bootstrap-status')
      .then((res) => {
        setAdminExists(res.adminExists);
        setRequiresSetupPasscode(res.requiresSetupPasscode);
        if (res.adminExists && mode === 'setup-admin') {
          setMode('login');
        }
      })
      .catch(() => {});
  }, [mode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User; message: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ username: loginUsername, password: loginPassword }),
        }
      );
      onAuthSuccess(res.token, res.user, res.message);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'setup-admin' ? '/api/auth/setup-admin' : '/api/auth/register';
      const res = await apiRequest<{ token: string; user: User; message: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          username: regUsername,
          display_name: regDisplay,
          roblox_username: regRoblox,
          email: regEmail,
          password: regPassword,
          ...(mode === 'setup-admin' && requiresSetupPasscode ? { setup_passcode: setupPasscode } : {}),
        }),
      });
      onAuthSuccess(res.token, res.user, res.message);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذر إتمام التسجيل.');
    } finally {
      setLoading(false);
    }
  };

  const modalTitle =
    mode === 'setup-admin'
      ? 'إعداد حساب المسؤول الرئيسي للمنصة'
      : mode === 'login'
        ? 'تسجيل الدخول إلى TOUCHLINE HUB'
        : 'إنشاء حساب جديد في TOUCHLINE HUB';

  return (
    <ModalShell title={modalTitle} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2 mb-5 border-b border-neutral-200 pb-3">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`px-4 py-1.5 text-xs sm:text-sm font-bold rounded border transition-colors cursor-pointer ${
            mode === 'login'
              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
              : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
          }`}
        >
          تسجيل الدخول
        </button>
        <button
          type="button"
          onClick={() => setMode('register')}
          className={`px-4 py-1.5 text-xs sm:text-sm font-bold rounded border transition-colors cursor-pointer ${
            mode === 'register'
              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
              : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
          }`}
        >
          حساب جديد
        </button>
        {!adminExists && (
          <button
            type="button"
            onClick={() => setMode('setup-admin')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-bold rounded border transition-colors cursor-pointer ${
              mode === 'setup-admin'
                ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                : 'bg-neutral-100 text-[#0A0A0A] border-neutral-400 hover:border-neutral-900'
            }`}
          >
            تفعيل المسؤول الرئيسي
          </button>
        )}
      </div>

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              اسم المستخدم أو البريد الإلكتروني
            </label>
            <input
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              required
              placeholder="أدخل اسم المستخدم أو البريد الإلكتروني"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">كلمة المرور</label>
            <input
              type="password"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
              placeholder="••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode === 'setup-admin' && (
            <div className="sm:col-span-2 bg-neutral-100 border border-neutral-300 rounded p-3 text-xs text-neutral-800">
              لم يتم إعداد حساب المسؤول الرئيسي بعد. أنشئ الآن حساب المسؤول الرئيسي الوحيد لإدارة
              الموافقات وتوثيق الأندية والمستخدمين. يُغلق هذا الخيار تلقائياً بعد الإنشاء.
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">اسم المستخدم للدخول</label>
            <input
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={regUsername}
              onChange={(e) => setRegUsername(e.target.value)}
              required
              placeholder="ahmed_tl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">الاسم المعروض</label>
            <input
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={regDisplay}
              onChange={(e) => setRegDisplay(e.target.value)}
              required
              placeholder="الاسم الكامل"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">حساب Roblox</label>
            <input
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={regRoblox}
              onChange={(e) => setRegRoblox(e.target.value)}
              required
              placeholder="Roblox_Username"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              required
              placeholder="name@example.com"
            />
          </div>
          <div className={mode === 'setup-admin' && requiresSetupPasscode ? '' : 'sm:col-span-2'}>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              كلمة المرور (6 أحرف فأكثر)
            </label>
            <input
              type="password"
              minLength={6}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              required
            />
          </div>
          {mode === 'setup-admin' && requiresSetupPasscode && (
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">رمز التفعيل</label>
              <input
                type="password"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-neutral-900"
                value={setupPasscode}
                onChange={(e) => setSetupPasscode(e.target.value)}
                required
              />
            </div>
          )}
          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              {loading
                ? 'جاري الحفظ...'
                : mode === 'setup-admin'
                  ? 'تفعيل حساب المسؤول الرئيسي'
                  : 'تسجيل الحساب'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
};

export const MatchCenterModal: React.FC<{ match: Match; onClose: () => void }> = ({
  match,
  onClose,
}) => {
  const homeLineup = parseJsonSafe<MatchLineup>(match.home_lineup, { formation: '1-2-1', players: [] });
  const awayLineup = parseJsonSafe<MatchLineup>(match.away_lineup, { formation: '1-2-1', players: [] });
  const stats = parseJsonSafe<MatchStats>(match.stats, {});
  const events = parseJsonSafe<MatchEvent[]>(match.events, []);
  const hasStats = stats.possessionHome !== undefined;

  const statRows = [
    { label: 'الاستحواذ', h: stats.possessionHome ?? 0, a: stats.possessionAway ?? 0, suffix: '%' },
    { label: 'التسديدات', h: stats.shotsHome ?? 0, a: stats.shotsAway ?? 0, suffix: '' },
    { label: 'التسديدات على المرمى', h: stats.onTargetHome ?? 0, a: stats.onTargetAway ?? 0, suffix: '' },
    { label: 'الركنيات', h: stats.cornersHome ?? 0, a: stats.cornersAway ?? 0, suffix: '' },
  ];

  return (
    <ModalShell title={`مركز المباراة: ${match.home_name} × ${match.away_name}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="bg-[#0A0A0A] text-white p-5 rounded text-center border border-neutral-800">
          <div className="text-xs text-neutral-300 mb-3">
            {match.tournament_name || 'مباراة رسمية'} · {match.round_name}
            {match.venue ? ` · ${match.venue}` : ''}
          </div>
          <div className="grid grid-cols-3 items-center gap-3">
            <div className="flex flex-col items-center gap-2">
              <ClubCrest shortName={match.home_short} logoData={match.home_logo} featured />
              <span className="text-sm font-extrabold">{match.home_name}</span>
            </div>
            <div className="bg-white text-[#0A0A0A] py-2 px-4 rounded font-mono-num text-2xl font-black ltr-inline">
              {match.status === 'منتهية' ? `${match.home_score ?? 0} - ${match.away_score ?? 0}` : 'قادمة'}
            </div>
            <div className="flex flex-col items-center gap-2">
              <ClubCrest shortName={match.away_short} logoData={match.away_logo} featured={false} />
              <span className="text-sm font-extrabold">{match.away_name}</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-neutral-400 font-mono-num ltr-inline">{match.match_date}</div>
        </div>

        <div>
          <h4 className="text-sm font-extrabold pb-2 mb-3 border-b border-neutral-200">التشكيلات الرسمية</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-neutral-200 rounded p-3.5 bg-neutral-50">
              <div className="font-extrabold text-sm">{match.home_name}</div>
              <div className="text-xs text-neutral-500 mb-2">
                الخطة: {homeLineup.formation || 'غير محددة'}
              </div>
              <ul className="space-y-1 text-xs text-neutral-800 pr-4 list-disc">
                {homeLineup.players && homeLineup.players.length > 0 ? (
                  homeLineup.players.map((p, idx) => <li key={idx}>{p}</li>)
                ) : (
                  <li className="text-neutral-500">لم تعلن التشكيلة بعد</li>
                )}
              </ul>
            </div>
            <div className="border border-neutral-200 rounded p-3.5 bg-neutral-50">
              <div className="font-extrabold text-sm">{match.away_name}</div>
              <div className="text-xs text-neutral-500 mb-2">
                الخطة: {awayLineup.formation || 'غير محددة'}
              </div>
              <ul className="space-y-1 text-xs text-neutral-800 pr-4 list-disc">
                {awayLineup.players && awayLineup.players.length > 0 ? (
                  awayLineup.players.map((p, idx) => <li key={idx}>{p}</li>)
                ) : (
                  <li className="text-neutral-500">لم تعلن التشكيلة بعد</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {match.status === 'منتهية' && hasStats && (
          <div>
            <h4 className="text-sm font-extrabold pb-2 mb-3 border-b border-neutral-200">
              إحصائيات المباراة
            </h4>
            <div className="border border-neutral-200 rounded p-4 space-y-3">
              {statRows.map((row) => {
                const total = Number(row.h) + Number(row.a) || 1;
                const hPct = Math.round((Number(row.h) / total) * 100);
                const aPct = 100 - hPct;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs font-bold mb-1 tabular-nums">
                      <span>
                        {row.h}
                        {row.suffix}
                      </span>
                      <span className="text-neutral-600">{row.label}</span>
                      <span>
                        {row.a}
                        {row.suffix}
                      </span>
                    </div>
                    <div className="h-2 bg-neutral-200 rounded overflow-hidden flex">
                      <div className="bg-[#0A0A0A] h-full" style={{ width: `${hPct}%` }} />
                      <div className="bg-neutral-500 h-full" style={{ width: `${aPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {match.status === 'منتهية' && events.length > 0 && (
          <div>
            <h4 className="text-sm font-extrabold pb-2 mb-3 border-b border-neutral-200">
              ملخص الأهداف والأحداث
            </h4>
            <div className="border border-neutral-200 rounded divide-y divide-neutral-100">
              {events.map((ev, idx) => (
                <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span>
                    <strong className="font-mono-num">{ev.minute}</strong> — {ev.player}{' '}
                    {ev.assist ? `(تمريرة: ${ev.assist})` : ''}
                  </span>
                  <span className="font-bold text-neutral-600">{ev.type || 'هدف'}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const PlayerCardModal: React.FC<{
  player: Player;
  onNavigateClub?: (clubId: number) => void;
  onClose: () => void;
}> = ({ player, onNavigateClub, onClose }) => {
  const prev = parseJsonSafe<string[]>(player.previous_clubs, []);
  return (
    <ModalShell title={`الملف الشخصي للاعب: ${player.name}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-neutral-200">
          <div>
            <h2 className="text-xl font-black m-0">
              {player.name}{' '}
              <span className="text-neutral-500 font-mono-num">#{player.jersey_number}</span>
            </h2>
            <div className="text-xs text-neutral-600 mt-1">
              حساب Roblox:{' '}
              <strong className="ltr-inline font-mono-num">@{player.roblox_username}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-[#0A0A0A] text-white text-xs font-bold rounded">
              {player.position}
            </span>
            <span className="px-2.5 py-1 border border-neutral-300 text-xs font-bold rounded">
              {player.is_starter ? 'أساسي' : 'احتياطي'}
            </span>
          </div>
        </div>

        <div className="border border-neutral-200 rounded p-4 space-y-2.5 text-sm bg-neutral-50">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <strong>النادي الحالي:</strong>
              {player.current_club_id && player.current_club_name ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onNavigateClub && player.current_club_id) {
                      onClose();
                      onNavigateClub(player.current_club_id);
                    }
                  }}
                  className="font-bold underline hover:text-neutral-600 cursor-pointer flex items-center gap-1.5"
                >
                  <span>{player.current_club_name}</span>
                  {player.current_club_verified ? <VerifiedBadge /> : null}
                </button>
              ) : (
                <span>لاعب حر</span>
              )}
            </div>
            {player.tactical_slot ? (
              <span className="text-xs text-neutral-600">
                الدور التكتيكي: <strong>{player.tactical_slot}</strong>
              </span>
            ) : null}
          </div>

          {player.bio ? (
            <div>
              <strong>نبذة اللاعب:</strong>{' '}
              <span className="text-neutral-700">{player.bio}</span>
            </div>
          ) : null}

          <div>
            <strong>الأندية السابقة:</strong>{' '}
            {prev.length > 0 ? prev.join(' ← ') : 'لا توجد انتقالات سابقة مسجلة'}
          </div>
        </div>

        {player.appearances > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              { label: 'المباريات', value: player.appearances },
              { label: 'الأهداف', value: player.goals },
              { label: 'التمريرات الحاسمة', value: player.assists },
              { label: 'التقييم العام', value: player.rating ?? '-' },
            ].map((stat) => (
              <div key={stat.label} className="border border-neutral-200 rounded p-3 bg-white">
                <strong className="block text-xl font-black tabular-nums">{stat.value}</strong>
                <span className="text-xs text-neutral-500">{stat.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="border border-neutral-200 rounded p-4 text-center text-xs text-neutral-500">
            لا توجد إحصائيات مباريات مسجلة لهذا اللاعب حالياً.
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const NewsReaderModal: React.FC<{ article: NewsArticle; onClose: () => void }> = ({
  article,
  onClose,
}) => {
  return (
    <ModalShell title={article.category} onClose={onClose}>
      <article className="space-y-4">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>
            نشر بواسطة: <strong className="text-neutral-900">{article.author_name}</strong>
            {article.club_name ? ` · ${article.club_name}` : ''}
          </span>
          <span className="font-mono-num">{article.published_at}</span>
        </div>
        <h2 className="text-xl font-black leading-snug m-0">{article.title}</h2>
        <div className="p-3.5 bg-neutral-100 border border-neutral-200 rounded text-sm font-bold text-neutral-800">
          {article.summary}
        </div>
        <div className="whitespace-pre-line text-sm leading-relaxed text-neutral-800">
          {article.content}
        </div>
      </article>
    </ModalShell>
  );
};

export const ConfirmModal: React.FC<{
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ title, message, confirmLabel = 'تأكيد', onConfirm, onCancel }) => {
  return (
    <ModalShell title={title} onClose={onCancel} maxWidth="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-neutral-700 m-0">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-bold border border-neutral-300 rounded hover:bg-neutral-100 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold bg-red-700 text-white rounded hover:bg-red-800 cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
