import React, { useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import type { Club, NewsArticle, Player, Transfer, User } from '../types';
import { apiRequest } from '../lib/api';
import { ClubCrest, VerifiedBadge } from './ClubCrest';
import { ConfirmModal, ModalShell } from './Modals';

interface MyClubResponse {
  club: Club | null;
  players: Player[];
  announcements: NewsArticle[];
  transfers: Transfer[];
}

interface MyClubSectionProps {
  user: User | null;
  token: string | null;
  onRequireLogin: () => void;
  onNavigate: (route: string) => void;
  onSelectPlayer: (player: Player) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

type ClubTab = 'players' | 'lineup' | 'announcements' | 'transfers' | 'settings';

export const MyClubSection: React.FC<MyClubSectionProps> = ({
  user,
  token,
  onRequireLogin,
  onNavigate,
  onSelectPlayer,
  onNotify,
}) => {
  const [data, setData] = useState<MyClubResponse | null>(null);
  const [allVerifiedClubs, setAllVerifiedClubs] = useState<Club[]>([]);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [tab, setTab] = useState<ClubTab>('players');

  // Club request form state
  const [reqName, setReqName] = useState('');
  const [reqShort, setReqShort] = useState('');
  const [reqManager, setReqManager] = useState(user?.display_name || '');
  const [reqCoach, setReqCoach] = useState('');
  const [reqCity, setReqCity] = useState('سيرفر الخليج');
  const [reqStadium, setReqStadium] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqLogo, setReqLogo] = useState<string | null>(null);
  const [submittingReq, setSubmittingReq] = useState(false);

  // Manager: Add/Edit player modal
  const [playerModal, setPlayerModal] = useState<Player | 'new' | null>(null);
  const [pName, setPName] = useState('');
  const [pRoblox, setPRoblox] = useState('');
  const [pPos, setPPos] = useState('مهاجم');
  const [pJersey, setPJersey] = useState('9');
  const [pStarter, setPStarter] = useState(true);
  const [pSlot, setPSlot] = useState('');
  const [pBio, setPBio] = useState('');
  const [confirmDeletePlayer, setConfirmDeletePlayer] = useState<Player | null>(null);

  // Manager: Lineup state
  const [formation, setFormation] = useState('1-2-1');
  const [lineupDraft, setLineupDraft] = useState<
    Record<number, { position: string; is_starter: boolean; tactical_slot: string; jersey_number: number }>
  >({});

  // Manager: Announcements
  const [showAnnModal, setShowAnnModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annSummary, setAnnSummary] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [confirmDeleteAnn, setConfirmDeleteAnn] = useState<NewsArticle | null>(null);

  // Manager: Transfer request
  const [showTrModal, setShowTrModal] = useState(false);
  const [trMode, setTrMode] = useState<'in' | 'out'>('in');
  const [trPlayerId, setTrPlayerId] = useState('');
  const [trToClubId, setTrToClubId] = useState('');
  const [trType, setTrType] = useState('انتقال دائم');
  const [trFee, setTrFee] = useState('');
  const [trNotes, setTrNotes] = useState('');

  // Manager: Club settings
  const [setCoach, setSetCoach] = useState('');
  const [setCity, setSetCity] = useState('');
  const [setStadium, setSetStadium] = useState('');
  const [setDesc, setSetDesc] = useState('');
  const [setLogo, setSetLogo] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (user?.display_name && !reqManager) {
      setReqManager(user.display_name);
    }
  }, [user, reqManager]);

  const loadMyClub = useCallback(() => {
    if (!user || !token) return;
    Promise.all([
      apiRequest<MyClubResponse>('/api/my-club', {}, token),
      apiRequest<Club[]>('/api/clubs'),
      apiRequest<Player[]>('/api/players'),
    ])
      .then(([myRes, clubsList, playersList]) => {
        setData(myRes);
        setAllVerifiedClubs(clubsList);
        setAllPlayers(playersList);
        if (myRes.club) {
          setFormation(myRes.club.formation || '1-2-1');
          setSetCoach(myRes.club.coach_name || '');
          setSetCity(myRes.club.city || '');
          setSetStadium(myRes.club.stadium || '');
          setSetDesc(myRes.club.description || '');
          const draft: Record<
            number,
            { position: string; is_starter: boolean; tactical_slot: string; jersey_number: number }
          > = {};
          for (const p of myRes.players) {
            draft[p.id] = {
              position: p.position,
              is_starter: Boolean(p.is_starter),
              tactical_slot: p.tactical_slot || '',
              jersey_number: p.jersey_number,
            };
          }
          setLineupDraft(draft);
        }
      })
      .catch((err) => {
        onNotify(err instanceof Error ? err.message : 'تعذر تحميل بيانات النادي', true);
      });
  }, [user, token, onNotify]);

  useEffect(() => {
    loadMyClub();
  }, [loadMyClub]);

  const handleLogoUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onNotify('يرجى اختيار صورة بصيغة PNG أو JPEG أو WebP فقط.', true);
      return;
    }
    if (file.size > 512 * 1024) {
      onNotify('حجم شعار النادي يجب ألا يتجاوز 512 كيلوبايت.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (!user || !token) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-10 text-center space-y-4">
        <h1 className="text-2xl font-black m-0">إنشاء وإدارة النادي</h1>
        <p className="text-sm text-neutral-600 m-0 max-w-lg mx-auto">
          سجّل حسابك أو سجّل الدخول لتقديم طلب إنشاء وتوثيق نادٍ جديد في TOUCHLINE HUB أو لإدارة
          ناديك الموثق.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
        >
          تسجيل الدخول / إنشاء حساب
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-sm font-bold text-neutral-500">
        جاري تحميل بيانات النادي...
      </div>
    );
  }

  const club = data.club;

  // 1) No club yet or rejected -> show creation/verification request form
  if (!club || club.verification_status === 'rejected') {
    const submitClubRequest = async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmittingReq(true);
      try {
        const res = await apiRequest<{ message: string }>(
          '/api/clubs/request',
          {
            method: 'POST',
            body: JSON.stringify({
              name: reqName,
              short_name: reqShort,
              manager_name: reqManager,
              coach_name: reqCoach,
              city: reqCity,
              stadium: reqStadium,
              description: reqDesc,
              logo_data: reqLogo,
            }),
          },
          token
        );
        onNotify(res.message);
        loadMyClub();
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'تعذر إرسال الطلب', true);
      } finally {
        setSubmittingReq(false);
      }
    };

    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="border-b-2 border-[#0A0A0A] pb-4">
          <h1 className="text-2xl font-black m-0">طلب إنشاء وتوثيق نادٍ جديد</h1>
          <p className="text-sm text-neutral-500 m-0 mt-1">
            أدخل بيانات ناديك وارفع شعاره الرسمي. سيتم إرسال الطلب إلى المسؤول الرئيسي للمراجعة
            والتوثيق قبل نشر النادي في الدليل العام.
          </p>
        </div>

        {club?.verification_status === 'rejected' && (
          <div className="bg-neutral-100 border border-neutral-400 rounded-md p-4 text-sm space-y-1">
            <div className="font-extrabold text-red-800">
              تم رفض طلبك السابق ({club.name})
            </div>
            <div className="text-xs text-neutral-700">
              سبب الرفض: {club.rejection_reason || 'غير محدد'} — يمكنك تعديل البيانات وإرسال طلب
              جديد أدناه.
            </div>
          </div>
        )}

        <form
          onSubmit={submitClubRequest}
          className="bg-white border border-neutral-200 rounded-md p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            <label className="block text-xs font-bold mb-1">اسم النادي *</label>
            <input
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              required
              placeholder="مثال: نادي النسور العربي"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اختصار النادي (2–4 أحرف) *</label>
            <input
              value={reqShort}
              onChange={(e) => setReqShort(e.target.value)}
              required
              maxLength={4}
              placeholder="نسر"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اسم المدير *</label>
            <input
              value={reqManager}
              onChange={(e) => setReqManager(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اسم المدرب</label>
            <input
              value={reqCoach}
              onChange={(e) => setReqCoach(e.target.value)}
              placeholder="اختياري"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المدينة / السيرفر</label>
            <input
              value={reqCity}
              onChange={(e) => setReqCity(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اسم الملعب</label>
            <input
              value={reqStadium}
              onChange={(e) => setReqStadium(e.target.value)}
              placeholder="اختياري"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1.5">شعار النادي (PNG / JPEG / WebP)</label>
            <div className="flex items-center gap-4 flex-wrap">
              <ClubCrest shortName={reqShort || 'TL'} logoData={reqLogo} featured size="lg" />
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border border-neutral-300 rounded bg-neutral-50 hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>رفع صورة الشعار</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleLogoUpload(e, setReqLogo)}
                    className="hidden"
                  />
                </label>
                {reqLogo && (
                  <button
                    type="button"
                    onClick={() => setReqLogo(null)}
                    className="block text-xs text-red-700 font-bold cursor-pointer"
                  >
                    إزالة الصورة المرفوعة
                  </button>
                )}
                <div className="text-[11px] text-neutral-500">
                  الحد الأقصى 512 كيلوبايت (PNG أو JPEG أو WebP).
                </div>
              </div>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">نبذة عن النادي</label>
            <textarea
              value={reqDesc}
              onChange={(e) => setReqDesc(e.target.value)}
              rows={3}
              placeholder="اكتب تعريفاً مختصراً عن النادي وأسلوب لعبه..."
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submittingReq}
              className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
            >
              {submittingReq ? 'جاري إرسال الطلب...' : 'إرسال طلب التوثيق للمسؤول الرئيسي'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 2) Pending or Suspended status
  if (club.verification_status === 'pending' || club.verification_status === 'suspended') {
    const isPending = club.verification_status === 'pending';
    return (
      <div className="max-w-2xl mx-auto bg-white border border-neutral-200 rounded-md p-7 space-y-5">
        <div className="flex items-center gap-4 border-b border-neutral-200 pb-4">
          <ClubCrest shortName={club.short_name} logoData={club.logo_data} featured size="lg" />
          <div>
            <span
              className={`inline-block px-2.5 py-0.5 text-xs font-bold rounded mb-1.5 ${
                isPending ? 'bg-neutral-200 text-[#0A0A0A]' : 'bg-red-800 text-white'
              }`}
            >
              {isPending ? 'قيد مراجعة التوثيق' : 'النادي موقوف مؤقتاً'}
            </span>
            <h1 className="text-2xl font-black m-0">{club.name}</h1>
            <div className="text-xs text-neutral-500 mt-1">
              المدير: {club.manager_name} · {club.city}
            </div>
          </div>
        </div>

        <p className="text-sm text-neutral-700 m-0 leading-relaxed">
          {isPending
            ? 'تم استلام طلب توثيق ناديك بنجاح وهو حالياً في قائمة المراجعة لدى المسؤول الرئيسي. بمجرد الموافقة سيتم نشر صفحة النادي وتفعيل أدوات إدارة اللاعبين والتشكيلة والإعلانات.'
            : `تم إيقاف هذا النادي من قِبل المسؤول الرئيسي. ${
                club.rejection_reason ? `السبب: ${club.rejection_reason}` : ''
              }`}
        </p>
      </div>
    );
  }

  // 3) Verified Club Manager Workspace
  const openPlayerModal = (p: Player | 'new') => {
    setPlayerModal(p);
    if (p === 'new') {
      setPName('');
      setPRoblox('');
      setPPos('مهاجم');
      setPJersey('9');
      setPStarter(true);
      setPSlot('');
      setPBio('');
    } else {
      setPName(p.name);
      setPRoblox(p.roblox_username);
      setPPos(p.position);
      setPJersey(String(p.jersey_number));
      setPStarter(Boolean(p.is_starter));
      setPSlot(p.tactical_slot || '');
      setPBio(p.bio || '');
    }
  };

  const savePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = playerModal !== 'new' && playerModal !== null;
    try {
      const res = await apiRequest<{ message: string }>(
        isEdit ? `/api/my-club/players/${playerModal.id}` : '/api/my-club/players',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: pName,
            roblox_username: pRoblox,
            position: pPos,
            jersey_number: Number(pJersey),
            is_starter: pStarter,
            tactical_slot: pSlot,
            bio: pBio,
          }),
        },
        token
      );
      setPlayerModal(null);
      onNotify(res.message);
      loadMyClub();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ اللاعب', true);
    }
  };

  const saveLineup = async () => {
    const lineup = data.players.map((p) => {
      const d = lineupDraft[p.id] || {
        position: p.position,
        is_starter: Boolean(p.is_starter),
        tactical_slot: p.tactical_slot || '',
        jersey_number: p.jersey_number,
      };
      return {
        player_id: p.id,
        position: d.position,
        is_starter: d.is_starter,
        tactical_slot: d.tactical_slot,
        jersey_number: d.jersey_number,
      };
    });
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/my-club/lineup',
        {
          method: 'PUT',
          body: JSON.stringify({ formation, lineup }),
        },
        token
      );
      onNotify(res.message);
      loadMyClub();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ التشكيلة', true);
    }
  };

  const otherClubs = allVerifiedClubs.filter((c) => c.id !== club.id);
  const candidatePlayersForIn = allPlayers.filter((p) => p.current_club_id !== club.id);
  const candidatePlayersForOut = data.players;

  return (
    <div className="space-y-6">
      <div className="bg-[#0A0A0A] text-white rounded-md p-6 flex flex-wrap items-center justify-between gap-4 border border-neutral-800">
        <div className="flex items-center gap-4">
          <ClubCrest shortName={club.short_name} logoData={club.logo_data} featured size="lg" />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <VerifiedBadge inverted />
              <span className="text-xs text-neutral-300">لوحة إدارة النادي</span>
            </div>
            <h1 className="text-2xl font-black m-0">{club.name}</h1>
            <div className="text-xs text-neutral-300 mt-1">
              المدير: {club.manager_name} · الخطة الحالية: {club.formation} · اللاعبون:{' '}
              <span className="tabular-nums">{data.players.length}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(`clubs/${club.id}`)}
          className="px-4 py-2 bg-white text-[#0A0A0A] text-xs font-bold rounded hover:bg-neutral-200 cursor-pointer"
        >
          عرض الصفحة العامة للنادي
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'players' as ClubTab, label: 'اللاعبون' },
          { id: 'lineup' as ClubTab, label: 'التشكيلة والمراكز' },
          { id: 'announcements' as ClubTab, label: 'إعلانات النادي' },
          { id: 'transfers' as ClubTab, label: 'طلبات الانتقالات' },
          { id: 'settings' as ClubTab, label: 'بيانات النادي والشعار' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-bold rounded border transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* تبويب 1: اللاعبون */}
      {tab === 'players' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-extrabold m-0">قائمة لاعبي النادي ({data.players.length})</h2>
            <button
              type="button"
              onClick={() => openPlayerModal('new')}
              className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              + إضافة لاعب حقيقي
            </button>
          </div>
          <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="bg-[#0A0A0A] text-white">
                  <th className="py-3 px-4">الرقم</th>
                  <th className="py-3 px-4">اللاعب</th>
                  <th className="py-3 px-4">حساب Roblox</th>
                  <th className="py-3 px-4">المركز</th>
                  <th className="py-3 px-4">الدور</th>
                  <th className="py-3 px-4">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {data.players.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-500">
                      لا توجد بيانات حالياً — أضف لاعبي ناديك الحقيقيين من الزر أعلاه.
                    </td>
                  </tr>
                ) : (
                  data.players.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => onSelectPlayer(p)}
                      className="hover:bg-neutral-50 cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono-num font-bold">#{p.jersey_number}</td>
                      <td className="py-3 px-4 font-extrabold">{p.name}</td>
                      <td className="py-3 px-4 font-mono-num text-xs">
                        <span className="ltr-inline">@{p.roblox_username}</span>
                      </td>
                      <td className="py-3 px-4">{p.position}</td>
                      <td className="py-3 px-4 text-xs">
                        {p.is_starter ? 'أساسي' : 'احتياطي'}
                        {p.tactical_slot ? ` (${p.tactical_slot})` : ''}
                      </td>
                      <td
                        className="py-3 px-4"
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openPlayerModal(p)}
                            className="px-2.5 py-1 text-xs font-bold border border-neutral-300 rounded hover:bg-[#0A0A0A] hover:text-white cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlayer(p)}
                            className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* تبويب 2: التشكيلة والمراكز */}
      {tab === 'lineup' && (
        <div className="bg-white border border-neutral-200 rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold m-0">تعديل التشكيلة والمراكز</h2>
              <p className="text-xs text-neutral-500 m-0 mt-0.5">
                حدد الخطة التكتيكية للنادي ووزّع اللاعبين بين التشكيلة الأساسية والاحتياط ومراكزهم.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold">الخطة:</label>
              <select
                value={formation}
                onChange={(e) => setFormation(e.target.value)}
                className="px-3 py-1.5 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="1-2-1">1-2-1 (Touchline 5v5)</option>
                <option value="2-1-1">2-1-1</option>
                <option value="1-1-2">1-1-2</option>
                <option value="2-2">2-2</option>
                <option value="3-2-1">3-2-1 (7v7)</option>
                <option value="4-3-3">4-3-3 (11v11)</option>
                <option value="4-4-2">4-4-2 (11v11)</option>
              </select>
            </div>
          </div>

          {data.players.length === 0 ? (
            <div className="py-8 text-center text-sm text-neutral-500">
              لا توجد بيانات حالياً — أضف لاعبين أولاً لضبط التشكيلة والمراكز.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#0A0A0A] text-white">
                      <th className="py-2.5 px-3">اللاعب</th>
                      <th className="py-2.5 px-3">رقم القميص</th>
                      <th className="py-2.5 px-3">المركز الأساسي</th>
                      <th className="py-2.5 px-3">الدور التكتيكي</th>
                      <th className="py-2.5 px-3">التشكيلة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {data.players.map((p) => {
                      const row = lineupDraft[p.id] || {
                        position: p.position,
                        is_starter: Boolean(p.is_starter),
                        tactical_slot: p.tactical_slot || '',
                        jersey_number: p.jersey_number,
                      };
                      const updateRow = (patch: Partial<typeof row>) =>
                        setLineupDraft((prev) => ({
                          ...prev,
                          [p.id]: { ...row, ...patch },
                        }));
                      return (
                        <tr key={p.id}>
                          <td className="py-2.5 px-3 font-bold">{p.name}</td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={row.jersey_number}
                              onChange={(e) => updateRow({ jersey_number: Number(e.target.value) })}
                              className="w-16 px-2 py-1 text-xs border border-neutral-300 rounded font-mono-num"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={row.position}
                              onChange={(e) => updateRow({ position: e.target.value })}
                              className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white"
                            >
                              <option value="حارس مرمى">حارس مرمى</option>
                              <option value="مدافع">مدافع</option>
                              <option value="وسط">وسط</option>
                              <option value="مهاجم">مهاجم</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              value={row.tactical_slot}
                              onChange={(e) => updateRow({ tactical_slot: e.target.value })}
                              placeholder="مثال: جناح أيمن / صانع ألعاب"
                              className="w-full min-w-[140px] px-2.5 py-1 text-xs border border-neutral-300 rounded"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={row.is_starter ? '1' : '0'}
                              onChange={(e) => updateRow({ is_starter: e.target.value === '1' })}
                              className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white"
                            >
                              <option value="1">أساسي</option>
                              <option value="0">احتياطي</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void saveLineup()}
                  className="px-5 py-2.5 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
                >
                  حفظ التشكيلة والمراكز
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* تبويب 3: إعلانات النادي */}
      {tab === 'announcements' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-extrabold m-0">إعلانات النادي ({data.announcements.length})</h2>
            <button
              type="button"
              onClick={() => setShowAnnModal(true)}
              className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              + نشر إعلان للنادي
            </button>
          </div>
          {data.announcements.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-md p-8 text-center text-sm text-neutral-500">
              لا توجد بيانات حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.announcements.map((a) => (
                <div
                  key={a.id}
                  className="bg-white border border-neutral-200 rounded-md p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-neutral-500 font-mono-num mb-1">{a.published_at}</div>
                    <h3 className="text-base font-extrabold m-0 mb-1.5">{a.title}</h3>
                    <p className="text-xs text-neutral-600 m-0">{a.summary}</p>
                  </div>
                  <div className="flex justify-end pt-2 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAnn(a)}
                      className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                    >
                      حذف الإعلان
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* تبويب 4: طلبات انتقالات النادي */}
      {tab === 'transfers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-extrabold m-0">طلبات انتقالات النادي ({data.transfers.length})</h2>
            <button
              type="button"
              onClick={() => {
                setTrMode('in');
                if (candidatePlayersForIn[0]) setTrPlayerId(String(candidatePlayersForIn[0].id));
                if (otherClubs[0]) setTrToClubId(String(otherClubs[0].id));
                setShowTrModal(true);
              }}
              className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              + تقديم طلب انتقال لاعب
            </button>
          </div>
          <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="bg-[#0A0A0A] text-white">
                  <th className="py-3 px-4">اللاعب</th>
                  <th className="py-3 px-4">من</th>
                  <th className="py-3 px-4">إلى</th>
                  <th className="py-3 px-4">النوع</th>
                  <th className="py-3 px-4">القيمة</th>
                  <th className="py-3 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {data.transfers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-500">
                      لا توجد بيانات حالياً.
                    </td>
                  </tr>
                ) : (
                  data.transfers.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-extrabold">{t.player_name}</td>
                      <td className="py-3 px-4">{t.from_club_name || 'لاعب حر'}</td>
                      <td className="py-3 px-4 font-bold">{t.to_club_name}</td>
                      <td className="py-3 px-4">{t.transfer_type}</td>
                      <td className="py-3 px-4">{t.fee}</td>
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
      )}

      {/* تبويب 5: إعدادات النادي */}
      {tab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await apiRequest<{ message: string }>(
                '/api/my-club',
                {
                  method: 'PUT',
                  body: JSON.stringify({
                    coach_name: setCoach,
                    city: setCity,
                    stadium: setStadium,
                    description: setDesc,
                    ...(setLogo !== undefined ? { logo_data: setLogo } : {}),
                  }),
                },
                token
              );
              setSetLogo(undefined);
              onNotify(res.message);
              loadMyClub();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر تحديث البيانات', true);
            }
          }}
          className="bg-white border border-neutral-200 rounded-md p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            <label className="block text-xs font-bold mb-1">اسم المدرب</label>
            <input
              value={setCoach}
              onChange={(e) => setSetCoach(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المدينة / السيرفر</label>
            <input
              value={setCity}
              onChange={(e) => setSetCity(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">الملعب</label>
            <input
              value={setStadium}
              onChange={(e) => setSetStadium(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">نبذة عن النادي</label>
            <textarea
              value={setDesc}
              onChange={(e) => setSetDesc(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1.5">تحديث شعار النادي</label>
            <div className="flex items-center gap-4">
              <ClubCrest
                shortName={club.short_name}
                logoData={setLogo !== undefined ? setLogo : club.logo_data}
                featured
                size="lg"
              />
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border border-neutral-300 rounded bg-neutral-50 hover:bg-[#0A0A0A] hover:text-white cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>اختيار شعار جديد</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleLogoUpload(e, setSetLogo)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      )}

      {/* نافذة إضافة / تعديل لاعب */}
      {playerModal && (
        <ModalShell
          title={playerModal === 'new' ? 'إضافة لاعب حقيقي للنادي' : `تعديل اللاعب: ${playerModal.name}`}
          onClose={() => setPlayerModal(null)}
        >
          <form onSubmit={savePlayer} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">اسم اللاعب *</label>
              <input
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">حساب Roblox *</label>
              <input
                value={pRoblox}
                onChange={(e) => setPRoblox(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">المركز *</label>
              <select
                value={pPos}
                onChange={(e) => setPPos(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="حارس مرمى">حارس مرمى</option>
                <option value="مدافع">مدافع</option>
                <option value="وسط">وسط</option>
                <option value="مهاجم">مهاجم</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">رقم القميص</label>
              <input
                type="number"
                min={1}
                max={99}
                value={pJersey}
                onChange={(e) => setPJersey(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الوضع في التشكيلة</label>
              <select
                value={pStarter ? '1' : '0'}
                onChange={(e) => setPStarter(e.target.value === '1')}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="1">أساسي</option>
                <option value="0">احتياطي</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الدور التكتيكي</label>
              <input
                value={pSlot}
                onChange={(e) => setPSlot(e.target.value)}
                placeholder="مثال: رأس حربة / قلب دفاع"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">نبذة عن اللاعب (اختياري)</label>
              <textarea
                value={pBio}
                onChange={(e) => setPBio(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                {playerModal === 'new' ? 'إضافة اللاعب' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* نافذة نشر إعلان للنادي */}
      {showAnnModal && (
        <ModalShell title="نشر إعلان رسمي للنادي" onClose={() => setShowAnnModal(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  '/api/my-club/announcements',
                  {
                    method: 'POST',
                    body: JSON.stringify({ title: annTitle, summary: annSummary, content: annContent }),
                  },
                  token
                );
                setShowAnnModal(false);
                setAnnTitle('');
                setAnnSummary('');
                setAnnContent('');
                onNotify(res.message);
                loadMyClub();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر النشر', true);
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-bold mb-1">عنوان الإعلان</label>
              <input
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ملخص قصير</label>
              <input
                value={annSummary}
                onChange={(e) => setAnnSummary(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تفاصيل الإعلان</label>
              <textarea
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                rows={4}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              نشر الإعلان
            </button>
          </form>
        </ModalShell>
      )}

      {/* نافذة تقديم طلب انتقال */}
      {showTrModal && (
        <ModalShell title="تقديم طلب انتقال لاعب" onClose={() => setShowTrModal(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  '/api/my-club/transfers',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      player_id: trPlayerId,
                      to_club_id: trMode === 'in' ? club.id : trToClubId,
                      transfer_type: trType,
                      fee: trFee,
                      notes: trNotes,
                    }),
                  },
                  token
                );
                setShowTrModal(false);
                setTrFee('');
                setTrNotes('');
                onNotify(res.message);
                loadMyClub();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر إرسال الطلب', true);
              }
            }}
            className="space-y-3"
          >
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTrMode('in');
                  if (candidatePlayersForIn[0]) setTrPlayerId(String(candidatePlayersForIn[0].id));
                }}
                className={`flex-1 py-2 text-xs font-bold rounded border cursor-pointer ${
                  trMode === 'in'
                    ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                    : 'bg-white text-neutral-700 border-neutral-300'
                }`}
              >
                استقطاب لاعب إلى نادينا
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrMode('out');
                  if (candidatePlayersForOut[0]) setTrPlayerId(String(candidatePlayersForOut[0].id));
                }}
                className={`flex-1 py-2 text-xs font-bold rounded border cursor-pointer ${
                  trMode === 'out'
                    ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                    : 'bg-white text-neutral-700 border-neutral-300'
                }`}
              >
                انتقال لاعب من نادينا
              </button>
            </div>

            {((trMode === 'in' && candidatePlayersForIn.length === 0) ||
              (trMode === 'out' && (candidatePlayersForOut.length === 0 || otherClubs.length === 0))) ? (
              <div className="p-4 bg-neutral-100 rounded text-xs text-neutral-600 text-center">
                لا توجد بيانات حالياً لإتمام هذا النوع من الطلبات (تأكد من وجود لاعبين أو أندية
                موثقة أخرى).
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">اختر اللاعب</label>
                  <select
                    value={trPlayerId}
                    onChange={(e) => setTrPlayerId(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
                  >
                    {(trMode === 'in' ? candidatePlayersForIn : candidatePlayersForOut).map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({p.current_club_name || 'حر'})
                      </option>
                    ))}
                  </select>
                </div>

                {trMode === 'out' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">النادي الوجهة</label>
                    <select
                      value={trToClubId}
                      onChange={(e) => setTrToClubId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
                    >
                      {otherClubs.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">نوع العقد</label>
                    <select
                      value={trType}
                      onChange={(e) => setTrType(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
                    >
                      <option value="انتقال دائم">انتقال دائم</option>
                      <option value="إعارة">إعارة</option>
                      <option value="انتقال حر">انتقال حر</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">المقابل / الاتفاق</label>
                    <input
                      value={trFee}
                      onChange={(e) => setTrFee(e.target.value)}
                      placeholder="اختياري"
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">ملاحظات</label>
                  <textarea
                    value={trNotes}
                    onChange={(e) => setTrNotes(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
                >
                  إرسال الطلب للمسؤول الرئيسي
                </button>
              </>
            )}
          </form>
        </ModalShell>
      )}

      {confirmDeletePlayer && (
        <ConfirmModal
          title="حذف اللاعب من النادي"
          message={`هل تريد حذف اللاعب ${confirmDeletePlayer.name} من قائمة النادي؟`}
          onCancel={() => setConfirmDeletePlayer(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/my-club/players/${confirmDeletePlayer.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDeletePlayer(null);
              onNotify(res.message);
              loadMyClub();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}

      {confirmDeleteAnn && (
        <ConfirmModal
          title="حذف إعلان النادي"
          message={`هل تريد حذف "${confirmDeleteAnn.title}"؟`}
          onCancel={() => setConfirmDeleteAnn(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/my-club/announcements/${confirmDeleteAnn.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDeleteAnn(null);
              onNotify(res.message);
              loadMyClub();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}
    </div>
  );
};
