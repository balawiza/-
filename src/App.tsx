import React, { useCallback, useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Match, NewsArticle, Player, User } from './types';
import { apiRequest, ROLE_LABELS } from './lib/api';
import {
  AuthModal,
  MatchCenterModal,
  NewsReaderModal,
  PlayerCardModal,
} from './components/Modals';
import {
  ClubDetailSection,
  ClubsSection,
  HomeSection,
  MatchesSection,
  NewsSection,
  PlayersSection,
  TournamentsSection,
  TransfersSection,
} from './components/Sections';
import { MyClubSection } from './components/MyClubSection';
import { AdminSection } from './components/AdminSection';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

interface ToastItem {
  id: number;
  message: string;
  isError: boolean;
}

export default function App() {
  const [route, setRoute] = useState<string>(() => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    return hash || 'home';
  });
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [adminExists, setAdminExists] = useState<boolean>(true);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'setup-admin' | null>(
    null
  );
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [selectedNews, setSelectedNews] = useState<NewsArticle | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, isError = false) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshBootstrapStatus = useCallback(() => {
    apiRequest<{ adminExists: boolean }>('/api/auth/bootstrap-status')
      .then((res) => setAdminExists(res.adminExists))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const navigate = useCallback((nextRoute: string) => {
    const clean = nextRoute.replace(/^\/+/, '') || 'home';
    window.location.hash = clean === 'home' ? '#/' : `#/${clean}`;
    setRoute(clean);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '');
      setRoute(hash || 'home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const canAccessAdmin = Boolean(user && ['admin', 'moderator'].includes(user.role));

  const navItems = [
    { id: 'home', label: 'الرئيسية', visible: true },
    { id: 'clubs', label: 'الأندية', visible: true },
    { id: 'players', label: 'اللاعبون', visible: true },
    { id: 'transfers', label: 'الانتقالات', visible: true },
    { id: 'tournaments', label: 'البطولات', visible: true },
    { id: 'matches', label: 'المباريات', visible: true },
    { id: 'news', label: 'الأخبار', visible: true },
    {
      id: 'my-club',
      label: user?.role === 'manager' ? 'إدارة ناديي' : 'إنشاء نادٍ',
      visible: true,
    },
    { id: 'admin', label: 'لوحة الإدارة', visible: canAccessAdmin },
  ];

  const activeSection = route.split('/')[0] || 'home';
  const clubDetailId = route.startsWith('clubs/') ? route.split('/')[1] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-[#0A0A0A]">
      {/* الشريط العلوي الرسمي — 3 مناطق منظمة */}
      <header className="sticky top-0 z-40 bg-[#0A0A0A] text-white border-b border-neutral-800 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-5 h-16 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden w-9 h-9 rounded border border-neutral-700 flex items-center justify-center hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <img
                src="/icon.svg"
                alt="TOUCHLINE HUB"
                className="w-8 h-8 rounded border border-neutral-700 shrink-0"
              />
              <span className="font-black text-sm sm:text-base tracking-wide">TOUCHLINE HUB</span>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white text-[#0A0A0A]'
                        : 'text-neutral-300 hover:text-white hover:bg-neutral-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton
              variant="header"
              onInstalled={() => notify('تم تثبيت تطبيق TOUCHLINE HUB بنجاح.')}
            />
            {user ? (
              <>
                <span className="hidden sm:inline text-xs font-bold text-neutral-300 whitespace-nowrap">
                  {user.display_name} · {ROLE_LABELS[user.role]}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setToken(null);
                    setUser(null);
                    notify('تم تسجيل الخروج.');
                    if (activeSection === 'admin' || activeSection === 'my-club') navigate('home');
                  }}
                  className="px-3 py-1.5 text-xs font-bold border border-neutral-600 text-white rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  خروج
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('login')}
                  className="px-3 sm:px-3.5 py-1.5 text-xs font-bold bg-white text-[#0A0A0A] rounded hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('register')}
                  className="hidden sm:inline-block px-3 py-1.5 text-xs font-bold border border-neutral-600 text-white rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  حساب جديد
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* قائمة الجوال الجانبية */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="fixed top-0 right-0 w-72 max-w-[85vw] h-full bg-[#0A0A0A] text-white p-5 border-l border-neutral-800 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <strong className="text-sm font-black">القائمة الرئيسية</strong>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-8 h-8 rounded border border-neutral-700 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق القائمة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-1.5 flex-1 overflow-y-auto">
              {navItems
                .filter((item) => item.visible)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`text-right px-3 py-2.5 rounded text-sm font-bold transition-colors cursor-pointer ${
                      activeSection === item.id
                        ? 'bg-white text-[#0A0A0A]'
                        : 'text-neutral-200 hover:bg-neutral-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            </nav>
            <div className="pt-3 border-t border-neutral-800 space-y-2">
              <PWAInstallButton
                variant="drawer"
                onInstalled={() => {
                  setMobileMenuOpen(false);
                  notify('تم تثبيت تطبيق TOUCHLINE HUB بنجاح.');
                }}
              />
            </div>
          </aside>
        </div>
      )}

      {/* المحتوى الرئيسي */}
      <main className="flex-1 py-6 sm:py-7 pb-14">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-5 space-y-6">
          {!adminExists && !user && (
            <div className="bg-white border-2 border-[#0A0A0A] rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-bold text-[#0A0A0A]">
                لم يتم تفعيل حساب المسؤول الرئيسي للمنصة بعد. فعّل حساب المسؤول الرئيسي للبدء
                بمراجعة طلبات توثيق الأندية وإدارة المنصة.
              </div>
              <button
                type="button"
                onClick={() => setAuthModalMode('setup-admin')}
                className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                إعداد المسؤول الرئيسي
              </button>
            </div>
          )}

          {activeSection === 'home' && (
            <HomeSection
              onNavigate={navigate}
              onSelectMatch={setSelectedMatch}
              onSelectNews={setSelectedNews}
            />
          )}
          {activeSection === 'clubs' && !clubDetailId && <ClubsSection onNavigate={navigate} />}
          {activeSection === 'clubs' && clubDetailId && (
            <ClubDetailSection
              clubId={clubDetailId}
              onNavigate={navigate}
              onSelectMatch={setSelectedMatch}
              onSelectNews={setSelectedNews}
              onSelectPlayer={setSelectedPlayer}
            />
          )}
          {activeSection === 'players' && (
            <PlayersSection onNavigate={navigate} onSelectPlayer={setSelectedPlayer} />
          )}
          {activeSection === 'transfers' && <TransfersSection onNavigate={navigate} />}
          {activeSection === 'tournaments' && (
            <TournamentsSection
              user={user}
              token={token}
              onNavigate={navigate}
              onSelectMatch={setSelectedMatch}
              onNotify={notify}
            />
          )}
          {activeSection === 'matches' && <MatchesSection onSelectMatch={setSelectedMatch} />}
          {activeSection === 'news' && <NewsSection onSelectNews={setSelectedNews} />}
          {activeSection === 'my-club' && (
            <MyClubSection
              user={user}
              token={token}
              onRequireLogin={() => setAuthModalMode('register')}
              onNavigate={navigate}
              onSelectPlayer={setSelectedPlayer}
              onNotify={notify}
            />
          )}
          {activeSection === 'admin' && (
            <AdminSection
              user={user}
              token={token}
              onRequireLogin={() => setAuthModalMode('login')}
              onNavigate={navigate}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      {/* التذييل الكلاسيكي */}
      <footer className="bg-[#0A0A0A] text-white border-t border-neutral-800 pt-9">
        <div className="max-w-7xl mx-auto px-5 grid grid-cols-1 md:grid-cols-3 gap-8 pb-8">
          <div>
            <div className="text-lg font-black mb-2">TOUCHLINE HUB</div>
            <p className="text-xs sm:text-sm text-neutral-300 m-0 leading-relaxed">
              المنصة العربية الرسمية لمجتمع لعبة Roblox Touchline لكرة القدم — نظام أندية موثقة،
              سجلات لاعبين حقيقية، انتقالات معتمدة، وبطولات رسمية.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-extrabold mb-3 m-0">الأقسام السريعة</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-300 list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('clubs')}
                  className="hover:text-white cursor-pointer"
                >
                  دليل الأندية الموثقة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('players')}
                  className="hover:text-white cursor-pointer"
                >
                  سجل اللاعبين
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('transfers')}
                  className="hover:text-white cursor-pointer"
                >
                  سوق الانتقالات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('my-club')}
                  className="hover:text-white cursor-pointer"
                >
                  إنشاء وإدارة النادي
                </button>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-extrabold mb-3 m-0">المنافسات والإدارة</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-300 list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('tournaments')}
                  className="hover:text-white cursor-pointer"
                >
                  البطولات والترتيب
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('matches')}
                  className="hover:text-white cursor-pointer"
                >
                  مركز المباريات
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('news')}
                  className="hover:text-white cursor-pointer"
                >
                  أخبار المجتمع والأندية
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="hover:text-white cursor-pointer"
                >
                  لوحة المسؤول الرئيسي
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-neutral-900 py-3.5 text-center text-xs text-neutral-500">
          © 2026 TOUCHLINE HUB — جميع الحقوق محفوظة لمجتمع Roblox Touchline العربي.
        </div>
      </footer>

      {/* النوافذ المنبثقة */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthSuccess={(newToken, newUser, message) => {
            setToken(newToken);
            setUser(newUser);
            refreshBootstrapStatus();
            notify(message);
          }}
          onError={(msg) => notify(msg, true)}
        />
      )}

      {selectedMatch && (
        <MatchCenterModal match={selectedMatch} onClose={() => setSelectedMatch(null)} />
      )}

      {selectedPlayer && (
        <PlayerCardModal
          player={selectedPlayer}
          onNavigateClub={(cid) => navigate(`clubs/${cid}`)}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      {selectedNews && (
        <NewsReaderModal article={selectedNews} onClose={() => setSelectedNews(null)} />
      )}

      {/* إشعارات النظام */}
      <div className="fixed bottom-5 left-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded text-xs font-bold shadow-lg border ${
              t.isError
                ? 'bg-red-900 text-white border-red-700'
                : 'bg-[#0A0A0A] text-white border-neutral-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      <OfflineIndicator />
    </div>
  );
}
