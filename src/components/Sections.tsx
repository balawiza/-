import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  Club,
  HomeData,
  Match,
  NewsArticle,
  Player,
  Tournament,
  TournamentStanding,
  Transfer,
  User,
} from '../types';
import { apiRequest, parseJsonSafe } from '../lib/api';
import { ClubCrest, VerifiedBadge } from './ClubCrest';
import { MatchCard } from './MatchCard';
import { ModalShell } from './Modals';

interface CommonNavProps {
  onNavigate: (route: string) => void;
  onSelectMatch: (match: Match) => void;
  onSelectNews: (article: NewsArticle) => void;
}

const EmptyStateBox: React.FC<{ message?: string }> = ({ message = 'لا توجد بيانات حالياً' }) => (
  <div className="bg-white border border-neutral-200 rounded-md p-6 text-center text-sm text-neutral-500">
    {message}
  </div>
);

/* ==================== 1. الرئيسية ==================== */
export const HomeSection: React.FC<CommonNavProps> = ({
  onNavigate,
  onSelectMatch,
  onSelectNews,
}) => {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<HomeData>('/api/home')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل البيانات'));
  }, []);

  if (error) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-6">
        <h3 className="font-extrabold text-base mb-1">تعذر تحميل الصفحة</h3>
        <p className="text-sm text-neutral-600 m-0">{error}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-12 text-center text-sm font-bold text-neutral-500">
        جاري تحميل البيانات...
      </div>
    );
  }

  return (
    <div className="space-y-9">
      <section className="bg-[#0A0A0A] text-white rounded-md p-7 sm:p-9 border border-neutral-800 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-7 items-center">
        <div>
          <div className="text-xs font-bold text-neutral-400 mb-2">
            المنصة الرسمية لمجتمع Roblox Touchline العربي
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight m-0 mb-3 text-balance">
            TOUCHLINE HUB
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 m-0 mb-6 max-w-xl leading-relaxed">
            منصة مجتمع Roblox Touchline الحقيقية لإنشاء وتوثيق الأندية، تسجيل اللاعبين وإدارة
            التشكيلات، متابعة سوق الانتقالات المعتمد، البطولات، ومركز المباريات.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('my-club')}
              className="px-4 py-2 bg-white text-[#0A0A0A] text-sm font-bold rounded hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              طلب إنشاء نادٍ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('clubs')}
              className="px-4 py-2 border border-neutral-600 text-white text-sm font-bold rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              دليل الأندية الموثقة
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tournaments')}
              className="px-4 py-2 border border-neutral-600 text-white text-sm font-bold rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              البطولات
            </button>
            <button
              type="button"
              onClick={() => onNavigate('matches')}
              className="px-4 py-2 border border-neutral-600 text-white text-sm font-bold rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              مركز المباريات
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { count: data.counts.clubs, label: 'نادٍ موثق' },
            { count: data.counts.players, label: 'لاعب مسجل' },
            { count: data.counts.tournaments, label: 'بطولة رسمية' },
            { count: data.counts.matches, label: 'مباراة مسجلة' },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#171717] border border-neutral-800 p-4 rounded">
              <strong className="block text-2xl font-black tabular-nums">{stat.count}</strong>
              <span className="text-xs text-neutral-300">{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between border-b border-neutral-300 pb-2.5 mb-4">
          <h2 className="text-lg font-extrabold m-0">آخر أخبار Touchline</h2>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white hover:border-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap"
          >
            جميع الأخبار
          </button>
        </div>
        {data.latestNews.length === 0 ? (
          <EmptyStateBox />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.latestNews.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNews(n)}
                className="text-right bg-white border border-neutral-200 rounded-md p-5 hover:border-neutral-900 transition-colors cursor-pointer flex flex-col gap-2"
              >
                <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#0A0A0A]">{n.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{n.published_at}</span>
                  {n.club_name && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-neutral-700">{n.club_name}</span>
                      {n.club_verified ? <VerifiedBadge /> : null}
                    </>
                  )}
                </div>
                <h3 className="text-base font-extrabold m-0 leading-snug">{n.title}</h3>
                <p className="text-xs sm:text-sm text-neutral-600 m-0 leading-relaxed">{n.summary}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between border-b border-neutral-300 pb-2.5 mb-4">
          <h2 className="text-lg font-extrabold m-0">الأندية الموثقة</h2>
          <button
            type="button"
            onClick={() => onNavigate('clubs')}
            className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white hover:border-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap"
          >
            جميع الأندية
          </button>
        </div>
        {data.featuredClubs.length === 0 ? (
          <EmptyStateBox />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.featuredClubs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onNavigate(`clubs/${c.id}`)}
                className="text-right bg-white border border-neutral-200 rounded-md p-4 hover:border-neutral-900 transition-colors cursor-pointer flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <ClubCrest
                    shortName={c.short_name}
                    logoData={c.logo_data}
                    featured={Boolean(c.is_featured)}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h3 className="text-sm font-extrabold m-0 truncate">{c.name}</h3>
                      <VerifiedBadge />
                    </div>
                    <div className="text-xs text-neutral-500 truncate mt-0.5">{c.city}</div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1 py-2.5 border-y border-neutral-200 text-center tabular-nums">
                  <div>
                    <strong className="block text-sm">{c.matches_played}</strong>
                    <span className="text-[11px] text-neutral-500">لعب</span>
                  </div>
                  <div>
                    <strong className="block text-sm">{c.wins}</strong>
                    <span className="text-[11px] text-neutral-500">فوز</span>
                  </div>
                  <div>
                    <strong className="block text-sm">{c.player_count ?? 0}</strong>
                    <span className="text-[11px] text-neutral-500">لاعب</span>
                  </div>
                  <div>
                    <strong className="block text-sm">{c.trophies}</strong>
                    <span className="text-[11px] text-neutral-500">بطولات</span>
                  </div>
                </div>
                <div className="text-xs text-neutral-700 truncate">
                  المدير: <strong>{c.manager_name}</strong>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <div className="flex items-center justify-between border-b border-neutral-300 pb-2.5 mb-4">
            <h2 className="text-lg font-extrabold m-0">المباريات القادمة</h2>
            <button
              type="button"
              onClick={() => onNavigate('matches')}
              className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              مركز المباريات
            </button>
          </div>
          <div className="space-y-3">
            {data.upcomingMatches.length > 0 ? (
              data.upcomingMatches.map((m) => (
                <MatchCard key={m.id} match={m} onSelect={onSelectMatch} />
              ))
            ) : (
              <EmptyStateBox />
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between border-b border-neutral-300 pb-2.5 mb-4">
            <h2 className="text-lg font-extrabold m-0">نتائج البطولات</h2>
            <button
              type="button"
              onClick={() => onNavigate('tournaments')}
              className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              التفاصيل والترتيب
            </button>
          </div>
          <div className="space-y-3">
            {data.recentResults.length > 0 ? (
              data.recentResults.map((m) => (
                <MatchCard key={m.id} match={m} onSelect={onSelectMatch} />
              ))
            ) : (
              <EmptyStateBox />
            )}
          </div>
        </section>
      </div>

      <section>
        <div className="flex items-center justify-between border-b border-neutral-300 pb-2.5 mb-4">
          <h2 className="text-lg font-extrabold m-0">آخر الانتقالات الموثقة</h2>
          <button
            type="button"
            onClick={() => onNavigate('transfers')}
            className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            سوق الانتقالات
          </button>
        </div>
        {data.latestTransfers.length === 0 ? (
          <EmptyStateBox />
        ) : (
          <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="bg-[#0A0A0A] text-white">
                  <th className="py-3 px-4 font-bold whitespace-nowrap">اللاعب</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">حساب Roblox</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">من نادٍ</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">إلى نادٍ</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">النوع</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">القيمة</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {data.latestTransfers.map((t) => (
                  <tr key={t.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-4 font-extrabold">{t.player_name}</td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      <span className="ltr-inline">@{t.roblox_username}</span>
                    </td>
                    <td className="py-3 px-4 text-neutral-600">{t.from_club_name || 'لاعب حر'}</td>
                    <td className="py-3 px-4 font-bold">{t.to_club_name || '-'}</td>
                    <td className="py-3 px-4 text-xs font-bold text-neutral-700">{t.transfer_type}</td>
                    <td className="py-3 px-4 tabular-nums">{t.fee}</td>
                    <td className="py-3 px-4 font-mono-num text-xs text-neutral-500">
                      {t.transfer_date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

/* ==================== 2. الأندية ==================== */
export const ClubsSection: React.FC<{ onNavigate: (route: string) => void }> = ({ onNavigate }) => {
  const [clubs, setClubs] = useState<Club[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'featured'>('all');

  useEffect(() => {
    apiRequest<Club[]>('/api/clubs').then(setClubs).catch(() => setClubs([]));
  }, []);

  const filtered = useMemo(() => {
    if (!clubs) return [];
    const q = query.trim().toLowerCase();
    return clubs.filter((c) => {
      const matchFeat = filter === 'featured' ? c.is_featured === 1 : true;
      const matchQ =
        !q ||
        [c.name, c.city, c.manager_name, c.coach_name].some((v) =>
          String(v || '').toLowerCase().includes(q)
        );
      return matchFeat && matchQ;
    });
  }, [clubs, query, filter]);

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black m-0">دليل أندية Touchline الموثقة</h1>
          <p className="text-sm text-neutral-500 m-0 mt-1">
            تظهر هنا الأندية التي تمت مراجعتها وتوثيقها رسمياً من قِبل المسؤول الرئيسي فقط.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('my-club')}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          + طلب إنشاء نادٍ جديد
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex flex-wrap gap-2.5 items-center">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث باسم النادي، المدينة، المدير، أو المدرب..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-[#0A0A0A]"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | 'featured')}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white focus:outline-none focus:border-[#0A0A0A]"
        >
          <option value="all">جميع الأندية الموثقة</option>
          <option value="featured">الأندية المميزة فقط</option>
        </select>
      </div>

      {!clubs ? (
        <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-sm text-neutral-500">
          جاري تحميل الأندية...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyStateBox />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="bg-white border border-neutral-200 rounded-md p-5 flex flex-col justify-between gap-4 hover:border-[#0A0A0A] transition-colors"
            >
              <div>
                <div className="flex items-center gap-3.5 mb-3">
                  <ClubCrest
                    shortName={c.short_name}
                    logoData={c.logo_data}
                    featured={Boolean(c.is_featured)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold m-0 truncate">{c.name}</h3>
                      <VerifiedBadge />
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {c.city} · الخطة <span className="font-mono-num">{c.formation || '1-2-1'}</span>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-neutral-700 space-y-1 mb-3">
                  <div>
                    المدير: <strong>{c.manager_name}</strong>
                  </div>
                  {c.coach_name ? (
                    <div>
                      المدرب: <strong>{c.coach_name}</strong>
                    </div>
                  ) : null}
                  {c.stadium ? (
                    <div>
                      الملعب: <strong>{c.stadium}</strong>
                    </div>
                  ) : null}
                  <div>
                    قائمة اللاعبين:{' '}
                    <strong className="tabular-nums">{c.player_count ?? 0} لاعبين</strong>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1 py-2.5 border-y border-neutral-200 text-center tabular-nums">
                  <div>
                    <strong className="block text-sm">{c.matches_played}</strong>
                    <span className="text-[11px] text-neutral-500">لعب</span>
                  </div>
                  <div>
                    <strong className="block text-sm">{c.wins}</strong>
                    <span className="text-[11px] text-neutral-500">فوز</span>
                  </div>
                  <div>
                    <strong className="block text-sm ltr-inline">
                      {c.goals_for}:{c.goals_against}
                    </strong>
                    <span className="text-[11px] text-neutral-500">له:عليه</span>
                  </div>
                  <div>
                    <strong className="block text-sm">{c.trophies}</strong>
                    <span className="text-[11px] text-neutral-500">بطولات</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(`clubs/${c.id}`)}
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                فتح صفحة النادي المستقلة
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== صفحة النادي المستقلة ==================== */
interface ClubDetailResponse {
  club: Club;
  players: Player[];
  matches: Match[];
  transfers: Transfer[];
  news: NewsArticle[];
}

export const ClubDetailSection: React.FC<{
  clubId: string;
  onNavigate: (route: string) => void;
  onSelectMatch: (match: Match) => void;
  onSelectNews: (article: NewsArticle) => void;
  onSelectPlayer: (player: Player) => void;
}> = ({ clubId, onNavigate, onSelectMatch, onSelectNews, onSelectPlayer }) => {
  const [data, setData] = useState<ClubDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    apiRequest<ClubDetailResponse>(`/api/clubs/${clubId}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'النادي غير موجود'));
  }, [clubId]);

  if (error) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate('clubs')}
          className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white cursor-pointer"
        >
          ← العودة إلى قائمة الأندية
        </button>
        <div className="bg-white border border-neutral-200 rounded-md p-6 text-sm">{error}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-12 text-center text-sm text-neutral-500">
        جاري تحميل ملف النادي...
      </div>
    );
  }

  const { club, players, matches, transfers, news } = data;
  const starters = players.filter((p) => p.is_starter === 1);
  const reserves = players.filter((p) => p.is_starter !== 1);

  return (
    <div className="space-y-7">
      <div>
        <button
          type="button"
          onClick={() => onNavigate('clubs')}
          className="px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white rounded hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer"
        >
          ← العودة إلى قائمة الأندية
        </button>
      </div>

      <section className="bg-[#0A0A0A] text-white rounded-md p-6 sm:p-7 flex flex-wrap items-center justify-between gap-6 border border-neutral-800">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-right">
          <ClubCrest
            shortName={club.short_name}
            logoData={club.logo_data}
            featured={Boolean(club.is_featured)}
            size="lg"
          />
          <div>
            <div className="flex items-center justify-center sm:justify-start gap-2 mb-1.5">
              {club.verification_status === 'verified' && <VerifiedBadge inverted />}
              <span className="text-xs text-neutral-300 font-mono-num">
                خطة اللعب: {club.formation || '1-2-1'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black m-0 mb-1.5">{club.name}</h1>
            {club.description ? (
              <p className="text-sm text-neutral-300 m-0 mb-3 max-w-2xl">{club.description}</p>
            ) : null}
            <div className="flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-neutral-300">
              <span>
                المدير: <strong className="text-white">{club.manager_name}</strong>
              </span>
              {club.coach_name ? (
                <span>
                  المدرب: <strong className="text-white">{club.coach_name}</strong>
                </span>
              ) : null}
              {club.stadium ? (
                <span>
                  الملعب: <strong className="text-white">{club.stadium}</strong>
                </span>
              ) : null}
              <span>
                المقر: <strong className="text-white">{club.city}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 w-full lg:w-auto tabular-nums">
          {[
            { v: club.matches_played, l: 'المباريات' },
            { v: club.wins, l: 'الفوز' },
            { v: club.draws, l: 'التعادل' },
            { v: club.losses, l: 'الخسارة' },
            { v: club.trophies, l: 'البطولات' },
          ].map((k) => (
            <div key={k.l} className="bg-[#171717] border border-neutral-800 rounded p-3 text-center">
              <strong className="block text-xl font-black">{k.v}</strong>
              <span className="text-[11px] text-neutral-300">{k.l}</span>
            </div>
          ))}
        </div>
      </section>

      {/* التشكيلة الأساسية المعتمدة */}
      <section>
        <div className="flex items-center justify-between border-b border-neutral-300 pb-2 mb-3">
          <h2 className="text-lg font-extrabold m-0">التشكيلة الأساسية المعتمدة</h2>
          <span className="text-xs font-bold text-neutral-600 font-mono-num">
            الخطة: {club.formation || '1-2-1'}
          </span>
        </div>
        {starters.length === 0 ? (
          <EmptyStateBox />
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {starters.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlayer(p)}
                  className="text-right bg-white border border-neutral-200 rounded-md p-3.5 hover:border-[#0A0A0A] transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-500">
                      {p.position}
                      {p.tactical_slot ? ` · ${p.tactical_slot}` : ''}
                    </div>
                    <div className="text-sm font-extrabold truncate mt-0.5">{p.name}</div>
                    <div className="text-[11px] text-neutral-500 font-mono-num ltr-inline">
                      @{p.roblox_username}
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded bg-[#0A0A0A] text-white font-mono-num font-black text-xs grid place-items-center shrink-0">
                    #{p.jersey_number}
                  </span>
                </button>
              ))}
            </div>
            {reserves.length > 0 && (
              <div className="text-xs text-neutral-600 bg-white border border-neutral-200 rounded px-4 py-2.5 flex flex-wrap items-center gap-2">
                <strong className="text-[#0A0A0A]">الاحتياط:</strong>
                {reserves.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectPlayer(r)}
                    className="px-2 py-0.5 border border-neutral-300 rounded hover:border-[#0A0A0A] cursor-pointer"
                  >
                    {r.name} (#{r.jersey_number} · {r.position})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-extrabold border-b border-neutral-300 pb-2 mb-3">
          قائمة لاعبي النادي ({players.length})
        </h2>
        <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
          <table className="w-full text-right text-sm border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] text-white">
                <th className="py-3 px-4 font-bold">الرقم</th>
                <th className="py-3 px-4 font-bold">اللاعب</th>
                <th className="py-3 px-4 font-bold">حساب Roblox</th>
                <th className="py-3 px-4 font-bold">المركز</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold">المباريات</th>
                <th className="py-3 px-4 font-bold">الأهداف</th>
                <th className="py-3 px-4 font-bold">التمريرات الحاسمة</th>
                <th className="py-3 px-4 font-bold">التقييم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 tabular-nums">
              {players.length > 0 ? (
                players.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPlayer(p)}
                    className="hover:bg-neutral-100 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-num font-bold">#{p.jersey_number}</td>
                    <td className="py-3 px-4 font-extrabold">{p.name}</td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      <span className="ltr-inline">@{p.roblox_username}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold">
                      {p.position}
                      {p.tactical_slot ? ` (${p.tactical_slot})` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs">{p.is_starter ? 'أساسي' : 'احتياطي'}</td>
                    <td className="py-3 px-4">{p.appearances}</td>
                    <td className="py-3 px-4 font-extrabold">{p.goals}</td>
                    <td className="py-3 px-4">{p.assists}</td>
                    <td className="py-3 px-4 font-mono-num font-bold">{p.rating ?? '-'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-neutral-500">
                    لا توجد بيانات حالياً
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-lg font-extrabold border-b border-neutral-300 pb-2 mb-3">
            مباريات النادي
          </h2>
          <div className="space-y-3">
            {matches.length > 0 ? (
              matches.map((m) => <MatchCard key={m.id} match={m} onSelect={onSelectMatch} />)
            ) : (
              <EmptyStateBox />
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-extrabold border-b border-neutral-300 pb-2 mb-3">
            سجل انتقالات النادي
          </h2>
          <div className="space-y-3">
            {transfers.length > 0 ? (
              transfers.map((t) => {
                const isArrival = t.to_club_id === club.id;
                return (
                  <div key={t.id} className="bg-white border border-neutral-200 rounded-md p-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span
                        className={`px-2 py-0.5 font-bold rounded ${
                          isArrival
                            ? 'bg-[#0A0A0A] text-white'
                            : 'bg-neutral-200 text-neutral-800'
                        }`}
                      >
                        {isArrival ? 'وافد جديد' : 'مغادر'}
                      </span>
                      <span className="font-mono-num text-neutral-500">{t.transfer_date}</span>
                    </div>
                    <div className="text-sm">
                      <strong>{t.player_name}</strong>{' '}
                      <span className="text-xs text-neutral-500 ltr-inline font-mono-num">
                        (@{t.roblox_username})
                      </span>
                    </div>
                    <div className="text-xs text-neutral-600 mt-1">
                      من {t.from_club_name || 'حر'} ← إلى {t.to_club_name} ({t.transfer_type})
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyStateBox />
            )}
          </div>
        </section>
      </div>

      <section>
        <h2 className="text-lg font-extrabold border-b border-neutral-300 pb-2 mb-3">
          إعلانات وأخبار النادي
        </h2>
        {news.length === 0 ? (
          <EmptyStateBox />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {news.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNews(n)}
                className="text-right bg-white border border-neutral-200 rounded-md p-4 hover:border-[#0A0A0A] transition-colors cursor-pointer"
              >
                <div className="text-xs text-neutral-500">
                  {n.published_at} · {n.category}
                </div>
                <h3 className="text-base font-extrabold my-1.5">{n.title}</h3>
                <p className="text-xs text-neutral-600 m-0">{n.summary}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

/* ==================== 3. اللاعبون ==================== */
export const PlayersSection: React.FC<{
  onNavigate: (route: string) => void;
  onSelectPlayer: (player: Player) => void;
}> = ({ onNavigate, onSelectPlayer }) => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('الكل');
  const [clubId, setClubId] = useState('الكل');
  const [sort, setSort] = useState('rating');

  useEffect(() => {
    apiRequest<Club[]>('/api/clubs').then(setClubs).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ q: q.trim(), position: pos, club_id: clubId, sort });
    apiRequest<Player[]>(`/api/players?${params.toString()}`)
      .then(setPlayers)
      .catch(() => setPlayers([]));
  }, [q, pos, clubId, sort]);

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black m-0">سجل اللاعبين</h1>
          <p className="text-sm text-neutral-500 m-0 mt-1">
            يُضاف اللاعبون الحقيقيون من قِبل مديري الأندية الموثقة؛ اضغط على أي لاعب لفتح ملفه
            الشخصي.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('my-club')}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          إدارة لاعبي ناديك
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex flex-wrap gap-2.5 items-center">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث باسم اللاعب أو حساب Roblox..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-[#0A0A0A]"
        />
        <select
          value={pos}
          onChange={(e) => setPos(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="الكل">جميع المراكز</option>
          <option value="حارس مرمى">حارس مرمى</option>
          <option value="مدافع">مدافع</option>
          <option value="وسط">وسط</option>
          <option value="مهاجم">مهاجم</option>
        </select>
        <select
          value={clubId}
          onChange={(e) => setClubId(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="الكل">جميع الأندية</option>
          {clubs.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="rating">الترتيب: الأعلى تقييماً</option>
          <option value="goals">الأكثر تسجيلاً للأهداف</option>
          <option value="assists">الأكثر صناعةً</option>
          <option value="appearances">الأكثر مشاركةً</option>
        </select>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4 font-bold whitespace-nowrap">اللاعب</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">حساب Roblox</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">المركز</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">النادي الحالي</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">الأندية السابقة</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">المباريات</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">الأهداف</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">التمريرات الحاسمة</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">التقييم</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 tabular-nums">
            {!players ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-neutral-500">
                  جاري تحميل اللاعبين...
                </td>
              </tr>
            ) : players.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              players.map((p) => {
                const prev = parseJsonSafe<string[]>(p.previous_clubs, []);
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPlayer(p)}
                    className="hover:bg-neutral-100 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <strong>{p.name}</strong>{' '}
                      <span className="text-xs text-neutral-500 font-mono-num">
                        #{p.jersey_number}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      <span className="ltr-inline">@{p.roblox_username}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold">{p.position}</td>
                    <td className="py-3 px-4">
                      {p.current_club_id && p.current_club_name ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate(`clubs/${p.current_club_id}`);
                          }}
                          className="inline-flex items-center gap-1.5 font-bold underline hover:text-neutral-600 cursor-pointer"
                        >
                          <span>{p.current_club_name}</span>
                          {p.current_club_verified ? <VerifiedBadge /> : null}
                        </button>
                      ) : (
                        'لاعب حر'
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-600">
                      {prev.length > 0 ? prev.join('، ') : 'لا يوجد'}
                    </td>
                    <td className="py-3 px-4">{p.appearances}</td>
                    <td className="py-3 px-4 font-extrabold">{p.goals}</td>
                    <td className="py-3 px-4">{p.assists}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 bg-[#0A0A0A] text-white text-xs font-mono-num font-bold rounded">
                        {p.rating ?? '-'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== 4. الانتقالات ==================== */
export const TransfersSection: React.FC<{
  onNavigate: (route: string) => void;
}> = ({ onNavigate }) => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [transfers, setTransfers] = useState<Transfer[] | null>(null);

  const [statusTab, setStatusTab] = useState('مكتمل');
  const [q, setQ] = useState('');
  const [clubId, setClubId] = useState('الكل');
  const [direction, setDirection] = useState('all');
  const [type, setType] = useState('الكل');

  useEffect(() => {
    apiRequest<Club[]>('/api/clubs').then(setClubs).catch(() => {});
  }, []);

  const loadTransfers = useCallback(() => {
    const params = new URLSearchParams({
      status: statusTab,
      club_id: clubId,
      direction,
      type,
      q: q.trim(),
    });
    apiRequest<Transfer[]>(`/api/transfers?${params.toString()}`)
      .then(setTransfers)
      .catch(() => setTransfers([]));
  }, [statusTab, clubId, direction, type, q]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black m-0">سوق الانتقالات والتعاقدات</h1>
          <p className="text-sm text-neutral-500 m-0 mt-1">
            متابعة انتقالات اللاعبين، التعاقدات الجديدة، والطلبات المرفوعة من مديري الأندية الموثقة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('my-club')}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          تقديم طلب انتقال (لمديري الأندية)
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'مكتمل', label: 'التعاقدات الجديدة والمكتملة' },
          { key: 'الكل', label: 'سجل الانتقالات الكامل' },
          { key: 'معلق', label: 'الطلبات قيد المراجعة' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusTab(tab.key)}
            className={`px-4 py-2 text-xs font-bold rounded border transition-colors cursor-pointer whitespace-nowrap ${
              statusTab === tab.key
                ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex flex-wrap gap-2.5 items-center">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث باسم اللاعب أو النادي..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-[#0A0A0A]"
        />
        <select
          value={clubId}
          onChange={(e) => setClubId(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="الكل">كل الأندية</option>
          {clubs.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="all">الوافدون والمغادرون</option>
          <option value="in">الوافدون إلى النادي فقط</option>
          <option value="out">المغادرون من النادي فقط</option>
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="الكل">كل أنواع العقود</option>
          <option value="انتقال دائم">انتقال دائم</option>
          <option value="إعارة">إعارة</option>
          <option value="انتقال حر">انتقال حر</option>
        </select>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4 font-bold">اللاعب</th>
              <th className="py-3 px-4 font-bold">المركز</th>
              <th className="py-3 px-4 font-bold">النادي المغادر</th>
              <th className="py-3 px-4 font-bold">النادي الوافد</th>
              <th className="py-3 px-4 font-bold">نوع الانتقال</th>
              <th className="py-3 px-4 font-bold">القيمة</th>
              <th className="py-3 px-4 font-bold">التاريخ</th>
              <th className="py-3 px-4 font-bold">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!transfers ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-neutral-500">
                  جاري تحميل سجل الانتقالات...
                </td>
              </tr>
            ) : transfers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              transfers.map((t) => (
                <tr key={t.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4">
                    <div className="font-extrabold">{t.player_name}</div>
                    <div className="text-xs text-neutral-500 font-mono-num ltr-inline">
                      @{t.roblox_username}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-bold">{t.position}</td>
                  <td className="py-3 px-4 text-neutral-600">{t.from_club_name || 'لاعب حر'}</td>
                  <td className="py-3 px-4 font-bold">{t.to_club_name || '-'}</td>
                  <td className="py-3 px-4">{t.transfer_type}</td>
                  <td className="py-3 px-4 tabular-nums">{t.fee}</td>
                  <td className="py-3 px-4 font-mono-num text-xs text-neutral-500">
                    {t.transfer_date}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-xs font-bold rounded ${
                        t.status === 'مكتمل'
                          ? 'bg-[#0A0A0A] text-white'
                          : 'bg-neutral-200 text-neutral-800'
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== 5. البطولات ==================== */
export const TournamentsSection: React.FC<{
  user: User | null;
  token: string | null;
  onNavigate: (route: string) => void;
  onSelectMatch: (match: Match) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ user, token, onNavigate, onSelectMatch, onNotify }) => {
  const [tournaments, setTournaments] = useState<Tournament[] | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [tName, setTName] = useState('');
  const [tSeason, setTSeason] = useState('');
  const [tType, setTType] = useState('دوري ومجموعات');
  const [tStatus, setTStatus] = useState('قادمة');
  const [tDesc, setTDesc] = useState('');
  const [groupA, setGroupA] = useState<number[]>([]);
  const [groupB, setGroupB] = useState<number[]>([]);

  const canCreate = Boolean(user && ['admin', 'moderator'].includes(user.role));

  const loadData = useCallback(() => {
    Promise.all([apiRequest<Tournament[]>('/api/tournaments'), apiRequest<Club[]>('/api/clubs')])
      .then(([tr, cl]) => {
        setTournaments(tr);
        setClubs(cl);
      })
      .catch(() => setTournaments([]));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/tournaments',
        {
          method: 'POST',
          body: JSON.stringify({
            name: tName,
            season: tSeason,
            type: tType,
            status: tStatus,
            description: tDesc,
            group_a_clubs: groupA,
            group_b_clubs: groupB,
          }),
        },
        token
      );
      setShowCreateModal(false);
      setTName('');
      setTSeason('');
      setTDesc('');
      setGroupA([]);
      setGroupB([]);
      onNotify(res.message);
      loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر إنشاء البطولة', true);
    }
  };

  const toggleClub = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const championsList = (tournaments || []).filter((t) => t.champion_club_id);

  return (
    <div className="space-y-7">
      <div className="border-b-2 border-[#0A0A0A] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black m-0">البطولات والمنافسات</h1>
          <p className="text-sm text-neutral-500 m-0 mt-1">
            المجموعات والترتيب، جدول المباريات، النتائج، الأدوار الإقصائية، وسجل الأبطال.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
          >
            + إنشاء بطولة جديدة
          </button>
        )}
      </div>

      <section>
        <h2 className="text-lg font-extrabold border-b border-neutral-300 pb-2 mb-3">سجل الأبطال</h2>
        {championsList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {championsList.map((t) => (
              <div
                key={t.id}
                className="bg-white border border-[#0A0A0A] rounded-md p-4 flex items-center gap-3.5"
              >
                <ClubCrest
                  shortName={t.champion_short || 'بطل'}
                  logoData={t.champion_logo}
                  featured
                />
                <div>
                  <div className="text-xs font-bold text-neutral-500">بطل {t.season}</div>
                  <h3 className="text-base font-extrabold m-0 my-0.5">{t.champion_name}</h3>
                  <div className="text-xs text-neutral-600">{t.name}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyStateBox />
        )}
      </section>

      {!tournaments ? (
        <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-sm text-neutral-500">
          جاري تحميل البطولات...
        </div>
      ) : tournaments.length === 0 ? (
        <EmptyStateBox />
      ) : (
        <div className="space-y-6">
          {tournaments.map((tr) => {
            const groups: Record<string, TournamentStanding[]> = {};
            for (const row of tr.standings) {
              if (!groups[row.group_name]) groups[row.group_name] = [];
              groups[row.group_name].push(row);
            }
            const knockoutMatches = tr.matches.filter((m) => m.stage !== 'مجموعات');
            const groupMatches = tr.matches.filter((m) => m.stage === 'مجموعات');

            return (
              <section
                key={tr.id}
                className="bg-white border border-neutral-200 rounded-md p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0A0A0A] pb-3.5">
                  <div>
                    <div className="text-xs font-bold text-neutral-600 mb-1">
                      <span className="text-[#0A0A0A]">{tr.status}</span> · {tr.type}
                    </div>
                    <h2 className="text-xl font-black m-0">
                      {tr.name} — {tr.season}
                    </h2>
                    {tr.description ? (
                      <p className="text-sm text-neutral-600 m-0 mt-1">{tr.description}</p>
                    ) : null}
                  </div>
                  <div className="text-xs text-neutral-500">
                    تاريخ الانطلاق:{' '}
                    <strong className="font-mono-num text-[#0A0A0A]">{tr.start_date}</strong>
                  </div>
                </div>

                {Object.keys(groups).length > 0 && (
                  <div>
                    <h3 className="text-base font-extrabold mb-3">المجموعات والترتيب</h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {Object.entries(groups).map(([gName, rows]) => (
                        <div key={gName} className="border border-neutral-200 rounded overflow-x-auto">
                          <div className="bg-[#171717] text-white px-4 py-2 text-xs font-extrabold">
                            {gName}
                          </div>
                          <table className="w-full text-right text-xs sm:text-sm border-collapse">
                            <thead>
                              <tr className="bg-[#0A0A0A] text-white">
                                <th className="py-2.5 px-3">#</th>
                                <th className="py-2.5 px-3">النادي</th>
                                <th className="py-2.5 px-3">لعب</th>
                                <th className="py-2.5 px-3">ف</th>
                                <th className="py-2.5 px-3">ت</th>
                                <th className="py-2.5 px-3">خ</th>
                                <th className="py-2.5 px-3">+/-</th>
                                <th className="py-2.5 px-3">نقاط</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 tabular-nums">
                              {rows.map((r, idx) => {
                                const diff = r.gf - r.ga;
                                return (
                                  <tr key={r.id} className="hover:bg-neutral-50">
                                    <td className="py-2.5 px-3 font-bold">{idx + 1}</td>
                                    <td className="py-2.5 px-3">
                                      <button
                                        type="button"
                                        onClick={() => onNavigate(`clubs/${r.club_id}`)}
                                        className="flex items-center gap-2 font-bold hover:underline cursor-pointer"
                                      >
                                        <ClubCrest
                                          shortName={r.club_short}
                                          logoData={r.club_logo}
                                          featured
                                          size="sm"
                                        />
                                        <span>{r.club_name}</span>
                                      </button>
                                    </td>
                                    <td className="py-2.5 px-3">{r.played}</td>
                                    <td className="py-2.5 px-3">{r.won}</td>
                                    <td className="py-2.5 px-3">{r.drawn}</td>
                                    <td className="py-2.5 px-3">{r.lost}</td>
                                    <td className="py-2.5 px-3 font-mono-num ltr-inline">
                                      {diff > 0 ? `+${diff}` : diff}
                                    </td>
                                    <td className="py-2.5 px-3 font-black">{r.points}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {knockoutMatches.length > 0 && (
                  <div>
                    <h3 className="text-base font-extrabold mb-3">الأدوار الإقصائية</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {knockoutMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMatch(m)}
                          className="text-right border border-neutral-300 rounded overflow-hidden bg-white hover:border-[#0A0A0A] transition-colors cursor-pointer"
                        >
                          <div className="bg-[#171717] text-white px-3 py-1.5 text-xs font-bold flex justify-between">
                            <span>
                              {m.stage} — {m.round_name}
                            </span>
                            <span>{m.status}</span>
                          </div>
                          <div className="px-3 py-2.5 border-b border-neutral-200 flex justify-between text-sm font-bold tabular-nums">
                            <span>{m.home_name}</span>
                            <span>{m.status === 'منتهية' ? m.home_score : '-'}</span>
                          </div>
                          <div className="px-3 py-2.5 flex justify-between text-sm font-bold tabular-nums">
                            <span>{m.away_name}</span>
                            <span>{m.status === 'منتهية' ? m.away_score : '-'}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {groupMatches.length > 0 && (
                  <div>
                    <h3 className="text-base font-extrabold mb-3">جدول ونتائج مباريات المجموعات</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {groupMatches.map((m) => (
                        <MatchCard key={m.id} match={m} onSelect={onSelectMatch} />
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <ModalShell title="إنشاء بطولة جديدة" onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">اسم البطولة</label>
              <input
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                required
                placeholder="دوري Touchline الرسمي"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الموسم</label>
              <input
                value={tSeason}
                onChange={(e) => setTSeason(e.target.value)}
                required
                placeholder="2026 - 2027"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">نظام البطولة</label>
              <select
                value={tType}
                onChange={(e) => setTType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="دوري ومجموعات">دوري ومجموعات</option>
                <option value="كأس إقصائي">كأس إقصائي</option>
                <option value="بطولة مجمعة">بطولة مجمعة</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الحالة</label>
              <select
                value={tStatus}
                onChange={(e) => setTStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="قادمة">قادمة</option>
                <option value="جارية">جارية</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">فرق المجموعة أ</label>
              <div className="border border-neutral-300 rounded p-2 max-h-28 overflow-y-auto space-y-1 text-xs">
                {clubs.length === 0 ? (
                  <span className="text-neutral-500">لا توجد بيانات حالياً</span>
                ) : (
                  clubs.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={groupA.includes(c.id)}
                        onChange={() => toggleClub(groupA, setGroupA, c.id)}
                      />
                      <span>{c.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">فرق المجموعة ب</label>
              <div className="border border-neutral-300 rounded p-2 max-h-28 overflow-y-auto space-y-1 text-xs">
                {clubs.length === 0 ? (
                  <span className="text-neutral-500">لا توجد بيانات حالياً</span>
                ) : (
                  clubs.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={groupB.includes(c.id)}
                        onChange={() => toggleClub(groupB, setGroupB, c.id)}
                      />
                      <span>{c.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">وصف البطولة</label>
              <textarea
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                إنشاء البطولة
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
};

/* ==================== 6. مركز المباريات ==================== */
export const MatchesSection: React.FC<{ onSelectMatch: (match: Match) => void }> = ({
  onSelectMatch,
}) => {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [statusTab, setStatusTab] = useState('الكل');
  const [q, setQ] = useState('');
  const [tid, setTid] = useState('الكل');

  useEffect(() => {
    apiRequest<Tournament[]>('/api/tournaments').then(setTournaments).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ status: statusTab, tournament_id: tid, q: q.trim() });
    apiRequest<Match[]>(`/api/matches?${params.toString()}`)
      .then(setMatches)
      .catch(() => setMatches([]));
  }, [statusTab, tid, q]);

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4">
        <h1 className="text-2xl font-black m-0">مركز المباريات</h1>
        <p className="text-sm text-neutral-500 m-0 mt-1">
          اضغط على أي مباراة لعرض التشكيلات الأساسية وإحصائيات اللقاء والأحداث التفصيلية.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'الكل', label: 'جميع المباريات' },
          { key: 'قادمة', label: 'المباريات القادمة' },
          { key: 'منتهية', label: 'النتائج' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusTab(tab.key)}
            className={`px-4 py-2 text-xs font-bold rounded border transition-colors cursor-pointer whitespace-nowrap ${
              statusTab === tab.key
                ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex flex-wrap gap-2.5 items-center">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث باسم النادي أو الدور..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-[#0A0A0A]"
        />
        <select
          value={tid}
          onChange={(e) => setTid(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
        >
          <option value="الكل">جميع البطولات</option>
          {tournaments.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {!matches ? (
        <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-sm text-neutral-500">
          جاري تحميل المباريات...
        </div>
      ) : matches.length === 0 ? (
        <EmptyStateBox />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <MatchCard key={m.id} match={m} onSelect={onSelectMatch} />
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== 7. الأخبار ==================== */
export const NewsSection: React.FC<{ onSelectNews: (article: NewsArticle) => void }> = ({
  onSelectNews,
}) => {
  const [news, setNews] = useState<NewsArticle[] | null>(null);
  const [cat, setCat] = useState('الكل');
  const [q, setQ] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ category: cat, q: q.trim() });
    apiRequest<NewsArticle[]>(`/api/news?${params.toString()}`)
      .then(setNews)
      .catch(() => setNews([]));
  }, [cat, q]);

  const categories = [
    'الكل',
    'أخبار الأندية',
    'إعلانات التعاقدات',
    'أخبار البطولات',
    'أخبار مجتمع Touchline',
  ];

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4">
        <h1 className="text-2xl font-black m-0">مركز الأخبار والإعلانات</h1>
        <p className="text-sm text-neutral-500 m-0 mt-1">
          إعلانات الأندية الموثقة، أخبار البطولات، وتقارير مجتمع Touchline.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-4 py-2 text-xs font-bold rounded border transition-colors cursor-pointer whitespace-nowrap ${
              cat === c
                ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-3.5">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث في عناوين الأخبار والمحتوى..."
          className="w-full px-3 py-2 text-sm border border-neutral-300 rounded focus:outline-none focus:border-[#0A0A0A]"
        />
      </div>

      {!news ? (
        <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-sm text-neutral-500">
          جاري تحميل الأخبار...
        </div>
      ) : news.length === 0 ? (
        <EmptyStateBox />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {news.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelectNews(n)}
              className="text-right bg-white border border-neutral-200 rounded-md p-5 hover:border-[#0A0A0A] transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-bold text-[#0A0A0A]">{n.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{n.published_at}</span>
                  {n.club_name && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-neutral-700">{n.club_name}</span>
                      {n.club_verified ? <VerifiedBadge /> : null}
                    </>
                  )}
                </div>
                <h3 className="text-base font-extrabold m-0 mb-2">{n.title}</h3>
                <p className="text-sm text-neutral-600 m-0 leading-relaxed">{n.summary}</p>
              </div>
              <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-100">
                <span>بقلم: {n.author_name}</span>
                <strong className="text-[#0A0A0A]">اقرأ التقرير ←</strong>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
