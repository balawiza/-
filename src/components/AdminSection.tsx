import React, { useCallback, useEffect, useState } from 'react';
import type {
  Club,
  Match,
  MatchLineup,
  MatchStats,
  NewsArticle,
  Tournament,
  Transfer,
  User,
  UserRole,
  VerificationStatus,
} from '../types';
import { apiRequest, parseJsonSafe, ROLE_LABELS } from '../lib/api';
import { ClubCrest, VerifiedBadge } from './ClubCrest';
import { ConfirmModal, ModalShell } from './Modals';

type AdminTab = 'clubs' | 'users' | 'transfers' | 'matches' | 'tournaments' | 'news';

interface AdminSectionProps {
  user: User | null;
  token: string | null;
  onRequireLogin: () => void;
  onNavigate: (route: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const VERIFICATION_LABELS: Record<VerificationStatus, { label: string; style: string }> = {
  pending: { label: 'بانتظار المراجعة', style: 'bg-neutral-200 text-[#0A0A0A]' },
  verified: { label: 'موثق', style: 'bg-[#0A0A0A] text-white' },
  suspended: { label: 'موقوف', style: 'bg-red-800 text-white' },
  rejected: { label: 'مرفوض', style: 'bg-neutral-100 text-red-700 border border-red-300' },
};

export const AdminSection: React.FC<AdminSectionProps> = ({
  user,
  token,
  onRequireLogin,
  onNavigate,
  onNotify,
}) => {
  const isAdmin = user?.role === 'admin';
  const isStaff = Boolean(user && ['admin', 'moderator'].includes(user.role));

  const [tab, setTab] = useState<AdminTab>(isAdmin ? 'clubs' : 'transfers');

  useEffect(() => {
    if (user && user.role === 'moderator' && (tab === 'clubs' || tab === 'users')) {
      setTab('transfers');
    }
  }, [user, tab]);

  if (!user || !isStaff) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-10 text-center space-y-4">
        <h2 className="text-xl font-black m-0">لوحة الإدارة الرئيسية محمية</h2>
        <p className="text-sm text-neutral-600 m-0 max-w-md mx-auto">
          {user?.role === 'manager'
            ? 'هذه اللوحة مخصصة للمسؤول الرئيسي والمشرفين. يمكنك إدارة لاعبي وتشكيلة وإعلانات ناديك من قسم إدارة النادي.'
            : 'يجب تسجيل الدخول بحساب المسؤول الرئيسي أو المشرف للوصول إلى لوحة الإدارة.'}
        </p>
        {user?.role === 'manager' ? (
          <button
            type="button"
            onClick={() => onNavigate('my-club')}
            className="px-5 py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
          >
            الذهاب إلى إدارة ناديي
          </button>
        ) : !user ? (
          <button
            type="button"
            onClick={onRequireLogin}
            className="px-5 py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
          >
            تسجيل الدخول الآن
          </button>
        ) : null}
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; visible: boolean }[] = [
    { id: 'clubs', label: 'توثيق وإدارة الأندية', visible: isAdmin },
    { id: 'users', label: 'إدارة المستخدمين', visible: isAdmin },
    { id: 'transfers', label: 'طلبات الانتقالات', visible: isStaff },
    { id: 'tournaments', label: 'إدارة البطولات', visible: isStaff },
    { id: 'matches', label: 'المباريات والنتائج', visible: isStaff },
    { id: 'news', label: 'نشر وإدارة الأخبار', visible: isStaff },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#0A0A0A] pb-4">
        <h1 className="text-2xl font-black m-0">لوحة تحكم المسؤول الرئيسي</h1>
        <p className="text-sm text-neutral-500 m-0 mt-1">
          مرحباً {user.display_name} — الصلاحية الحالية:{' '}
          <strong className="text-[#0A0A0A]">{ROLE_LABELS[user.role]}</strong>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs
          .filter((t) => t.visible)
          .map((t) => (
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

      {tab === 'clubs' && isAdmin && <AdminClubsTab token={token} onNotify={onNotify} />}
      {tab === 'users' && isAdmin && (
        <AdminUsersTab currentUser={user} token={token} onNotify={onNotify} />
      )}
      {tab === 'transfers' && isStaff && <AdminTransfersTab token={token} onNotify={onNotify} />}
      {tab === 'tournaments' && isStaff && (
        <AdminTournamentsTab isAdmin={isAdmin} token={token} onNotify={onNotify} />
      )}
      {tab === 'matches' && isStaff && (
        <AdminMatchesTab isAdmin={isAdmin} token={token} onNotify={onNotify} />
      )}
      {tab === 'news' && isStaff && <AdminNewsTab token={token} onNotify={onNotify} />}
    </div>
  );
};

/* ==================== 1. توثيق وإدارة الأندية (المسؤول الرئيسي فقط) ==================== */
const AdminClubsTab: React.FC<{
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [clubs, setClubs] = useState<Club[] | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | VerificationStatus>('all');
  const [reasonModal, setReasonModal] = useState<{
    club: Club;
    action: 'reject' | 'suspend' | 'revoke';
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Club | null>(null);

  const load = useCallback(() => {
    apiRequest<Club[]>('/api/admin/clubs', {}, token)
      .then(setClubs)
      .catch((err) => {
        setClubs([]);
        onNotify(err instanceof Error ? err.message : 'تعذر تحميل الأندية', true);
      });
  }, [token, onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerifyAction = async (
    clubId: number,
    action: 'approve' | 'reject' | 'suspend' | 'revoke' | 'restore',
    reason = ''
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/clubs/${clubId}/verify`,
        {
          method: 'PUT',
          body: JSON.stringify({ action, reason }),
        },
        token
      );
      setReasonModal(null);
      setReasonText('');
      onNotify(res.message);
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تنفيذ الإجراء', true);
    }
  };

  const toggleFeatured = async (club: Club) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/clubs/${club.id}/featured`,
        {
          method: 'PUT',
          body: JSON.stringify({ is_featured: club.is_featured !== 1 }),
        },
        token
      );
      onNotify(res.message);
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تحديث التمييز', true);
    }
  };

  const list = clubs || [];
  const pendingList = list.filter((c) => c.verification_status === 'pending');
  const filteredList =
    filterStatus === 'all' ? list : list.filter((c) => c.verification_status === filterStatus);

  return (
    <div className="space-y-6">
      {/* طلبات التوثيق الجديدة */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-extrabold m-0">
            طلبات توثيق الأندية المعلقة ({pendingList.length})
          </h2>
        </div>
        {!clubs ? (
          <div className="bg-white border border-neutral-200 rounded-md p-6 text-center text-sm text-neutral-500">
            جاري تحميل الطلبات...
          </div>
        ) : pendingList.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-md p-5 text-sm text-neutral-500">
            لا توجد طلبات توثيق معلقة حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingList.map((c) => (
              <div
                key={c.id}
                className="bg-white border-2 border-[#0A0A0A] rounded-md p-5 space-y-4"
              >
                <div className="flex items-start gap-4">
                  <ClubCrest shortName={c.short_name} logoData={c.logo_data} featured size="lg" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-black m-0 truncate">{c.name}</h3>
                      <span className="px-2 py-0.5 text-[11px] font-bold bg-neutral-200 text-[#0A0A0A] rounded shrink-0">
                        طلب جديد
                      </span>
                    </div>
                    <div className="text-xs text-neutral-600 mt-1 space-y-0.5">
                      <div>
                        المدير المعلن: <strong>{c.manager_name}</strong> · الاختصار:{' '}
                        <strong>{c.short_name}</strong>
                      </div>
                      <div>
                        مقدم الطلب: <strong>{c.owner_display_name || c.owner_username || '-'}</strong>{' '}
                        · تاريخ الطلب: <span className="font-mono-num">{c.created_at}</span>
                      </div>
                      <div>
                        المدينة/السيرفر: {c.city}
                        {c.stadium ? ` · الملعب: ${c.stadium}` : ''}
                      </div>
                    </div>
                  </div>
                </div>
                {c.description ? (
                  <p className="text-xs text-neutral-700 bg-neutral-50 border border-neutral-200 rounded p-3 m-0">
                    {c.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleVerifyAction(c.id, 'approve')}
                    className="flex-1 py-2 px-4 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
                  >
                    قبول وتوثيق النادي
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReasonText('');
                      setReasonModal({ club: c, action: 'reject' });
                    }}
                    className="py-2 px-4 border border-red-700 text-red-700 text-xs font-bold rounded hover:bg-red-700 hover:text-white cursor-pointer"
                  >
                    رفض الطلب
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* سجل جميع الأندية */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-extrabold m-0">سجل جميع الأندية ({list.length})</h2>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'verified', label: 'موثق' },
                { id: 'pending', label: 'معلق' },
                { id: 'suspended', label: 'موقوف' },
                { id: 'rejected', label: 'مرفوض' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={`px-3 py-1 text-xs font-bold rounded border cursor-pointer ${
                  filterStatus === f.id
                    ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                    : 'bg-white text-[#0A0A0A] border-neutral-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
          <table className="w-full text-right text-sm border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] text-white">
                <th className="py-3 px-4">الشعار</th>
                <th className="py-3 px-4">النادي</th>
                <th className="py-3 px-4">المدير / المالك</th>
                <th className="py-3 px-4">اللاعبون</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-500">
                    لا توجد بيانات حالياً
                  </td>
                </tr>
              ) : (
                filteredList.map((c) => {
                  const statusMeta = VERIFICATION_LABELS[c.verification_status];
                  return (
                    <tr key={c.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-4">
                        <ClubCrest
                          shortName={c.short_name}
                          logoData={c.logo_data}
                          featured={Boolean(c.is_featured)}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-extrabold">
                          <span>{c.name}</span>
                          {c.verification_status === 'verified' && <VerifiedBadge />}
                        </div>
                        <div className="text-xs text-neutral-500">{c.city}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-bold">{c.manager_name}</div>
                        <div className="text-neutral-500">
                          الحساب: {c.owner_display_name || c.owner_username || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">{c.player_count ?? 0}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-xs font-bold rounded ${statusMeta.style}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.verification_status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleVerifyAction(c.id, 'approve')}
                                className="px-2.5 py-1 text-xs font-bold bg-[#0A0A0A] text-white rounded hover:bg-neutral-800 cursor-pointer"
                              >
                                توثيق
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReasonText('');
                                  setReasonModal({ club: c, action: 'reject' });
                                }}
                                className="px-2.5 py-1 text-xs font-bold border border-red-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                              >
                                رفض
                              </button>
                            </>
                          )}
                          {c.verification_status === 'verified' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void toggleFeatured(c)}
                                className="px-2.5 py-1 text-xs font-bold border border-neutral-300 rounded hover:bg-[#0A0A0A] hover:text-white cursor-pointer"
                              >
                                {c.is_featured ? 'إلغاء التمييز' : 'تمييز'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReasonText('');
                                  setReasonModal({ club: c, action: 'suspend' });
                                }}
                                className="px-2.5 py-1 text-xs font-bold border border-neutral-300 rounded hover:bg-neutral-800 hover:text-white cursor-pointer"
                              >
                                إيقاف
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReasonText('');
                                  setReasonModal({ club: c, action: 'revoke' });
                                }}
                                className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                              >
                                إلغاء التوثيق
                              </button>
                            </>
                          )}
                          {(c.verification_status === 'suspended' ||
                            c.verification_status === 'rejected') && (
                            <button
                              type="button"
                              onClick={() => void handleVerifyAction(c.id, 'restore')}
                              className="px-2.5 py-1 text-xs font-bold bg-[#0A0A0A] text-white rounded hover:bg-neutral-800 cursor-pointer"
                            >
                              تفعيل وتوثيق
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(c)}
                            className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {reasonModal && (
        <ModalShell
          title={
            reasonModal.action === 'reject'
              ? `رفض طلب النادي: ${reasonModal.club.name}`
              : reasonModal.action === 'suspend'
                ? `إيقاف النادي: ${reasonModal.club.name}`
                : `إلغاء توثيق النادي: ${reasonModal.club.name}`
          }
          onClose={() => setReasonModal(null)}
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerifyAction(reasonModal.club.id, reasonModal.action, reasonText);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-bold mb-1">السبب / الملاحظة (يظهر لمدير النادي)</label>
              <textarea
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                rows={3}
                placeholder="اكتب السبب الإداري..."
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="px-4 py-2 text-xs font-bold border border-neutral-300 rounded cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold bg-red-700 text-white rounded hover:bg-red-800 cursor-pointer"
              >
                تأكيد الإجراء
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="تأكيد حذف النادي"
          message={`هل أنت متأكد من حذف ${confirmDelete.name} نهائياً؟`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/admin/clubs/${confirmDelete.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDelete(null);
              onNotify(res.message);
              load();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}
    </div>
  );
};

/* ==================== 2. إدارة المستخدمين والصلاحيات ==================== */
const AdminUsersTab: React.FC<{
  currentUser: User;
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ currentUser, token, onNotify }) => {
  const [users, setUsers] = useState<User[] | null>(null);

  const load = useCallback(() => {
    apiRequest<User[]>('/api/users', {}, token)
      .then(setUsers)
      .catch(() => setUsers([]));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const updateUser = async (id: number, patch: { role?: UserRole; is_active?: boolean }) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/users/${id}/role`,
        { method: 'PUT', body: JSON.stringify(patch) },
        token
      );
      onNotify(res.message);
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تعديل المستخدم', true);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold m-0">
        إدارة جميع المستخدمين ({users ? users.length : 0})
      </h2>
      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4">اسم المستخدم</th>
              <th className="py-3 px-4">الاسم المعروض</th>
              <th className="py-3 px-4">حساب Roblox</th>
              <th className="py-3 px-4">البريد الإلكتروني</th>
              <th className="py-3 px-4">الصلاحية</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4">الإدارة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!users ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-neutral-500">
                  جاري تحميل المستخدمين...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-extrabold">{u.username}</td>
                  <td className="py-3 px-4">{u.display_name}</td>
                  <td className="py-3 px-4 font-mono-num text-xs">
                    <span className="ltr-inline">@{u.roblox_username}</span>
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs">
                    <span className="ltr-inline">{u.email}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 text-xs font-bold bg-[#0A0A0A] text-white rounded">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-xs font-bold rounded ${
                        u.is_active === 1
                          ? 'bg-neutral-200 text-[#0A0A0A]'
                          : 'bg-red-800 text-white'
                      }`}
                    >
                      {u.is_active === 1 ? 'نشط' : 'موقوف'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {u.id === currentUser.id ? (
                      <span className="text-xs text-neutral-500">الحساب الحالي</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            void updateUser(u.id, { role: e.target.value as UserRole })
                          }
                          className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white"
                        >
                          <option value="member">عضو</option>
                          <option value="manager">مدير نادٍ</option>
                          <option value="moderator">مشرف</option>
                          <option value="admin">مسؤول رئيسي</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void updateUser(u.id, { is_active: u.is_active !== 1 })}
                          className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
                            u.is_active === 1
                              ? 'border-red-300 text-red-700 hover:bg-red-700 hover:text-white'
                              : 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                          }`}
                        >
                          {u.is_active === 1 ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                        </button>
                      </div>
                    )}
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

/* ==================== 3. مراجعة طلبات الانتقالات ==================== */
const AdminTransfersTab: React.FC<{
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [transfers, setTransfers] = useState<Transfer[] | null>(null);

  const load = useCallback(() => {
    apiRequest<Transfer[]>('/api/transfers')
      .then(setTransfers)
      .catch(() => setTransfers([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleReview = async (id: number, status: 'مكتمل' | 'مرفوض') => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/transfers/${id}/review`,
        { method: 'PUT', body: JSON.stringify({ status }) },
        token
      );
      onNotify(res.message);
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر المراجعة', true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-extrabold m-0">
          مراجعة طلبات الانتقالات ({transfers ? transfers.length : 0})
        </h2>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4">اللاعب</th>
              <th className="py-3 px-4">من</th>
              <th className="py-3 px-4">إلى</th>
              <th className="py-3 px-4">النوع / القيمة</th>
              <th className="py-3 px-4">مقدم الطلب</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4">المراجعة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!transfers ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-neutral-500">
                  جاري التحميل...
                </td>
              </tr>
            ) : transfers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              transfers.map((t) => (
                <tr key={t.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-extrabold">{t.player_name}</td>
                  <td className="py-3 px-4">{t.from_club_name || 'حر'}</td>
                  <td className="py-3 px-4 font-bold">{t.to_club_name}</td>
                  <td className="py-3 px-4">
                    {t.transfer_type} ({t.fee})
                  </td>
                  <td className="py-3 px-4">{t.requested_by_name || '-'}</td>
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
                  <td className="py-3 px-4">
                    {t.status === 'معلق' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReview(t.id, 'مكتمل')}
                          className="px-2.5 py-1 text-xs font-bold bg-[#0A0A0A] text-white rounded hover:bg-neutral-800 cursor-pointer"
                        >
                          قبول
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReview(t.id, 'مرفوض')}
                          className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                        >
                          رفض
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-neutral-500">تمت المراجعة</span>
                    )}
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

/* ==================== 4. إدارة البطولات ==================== */
const AdminTournamentsTab: React.FC<{
  isAdmin: boolean;
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ isAdmin, token, onNotify }) => {
  const [tournaments, setTournaments] = useState<Tournament[] | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [editing, setEditing] = useState<Tournament | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Tournament | null>(null);
  const [editStatus, setEditStatus] = useState('جارية');
  const [editChamp, setEditChamp] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [tName, setTName] = useState('');
  const [tSeason, setTSeason] = useState('');
  const [tType, setTType] = useState('دوري ومجموعات');
  const [tStatus, setTStatus] = useState('قادمة');
  const [tDesc, setTDesc] = useState('');
  const [groupA, setGroupA] = useState<number[]>([]);
  const [groupB, setGroupB] = useState<number[]>([]);

  const load = useCallback(() => {
    Promise.all([apiRequest<Tournament[]>('/api/tournaments'), apiRequest<Club[]>('/api/clubs')])
      .then(([t, c]) => {
        setTournaments(t);
        setClubs(c);
      })
      .catch(() => setTournaments([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleClub = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-extrabold m-0">
          إدارة البطولات ({tournaments ? tournaments.length : 0})
        </h2>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
        >
          + إنشاء بطولة جديدة
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4">البطولة</th>
              <th className="py-3 px-4">الموسم</th>
              <th className="py-3 px-4">النظام</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4">البطل المتوّج</th>
              <th className="py-3 px-4">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!tournaments ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  جاري التحميل...
                </td>
              </tr>
            ) : tournaments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              tournaments.map((t) => (
                <tr key={t.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-extrabold">{t.name}</td>
                  <td className="py-3 px-4">{t.season}</td>
                  <td className="py-3 px-4">{t.type}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 text-xs font-bold bg-[#0A0A0A] text-white rounded">
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">{t.champion_name || 'لم يُحدد بعد'}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(t);
                          setEditStatus(t.status);
                          setEditChamp(t.champion_club_id ? String(t.champion_club_id) : '');
                        }}
                        className="px-2.5 py-1 text-xs font-bold border border-neutral-300 rounded hover:bg-[#0A0A0A] hover:text-white cursor-pointer"
                      >
                        تحديد البطل / الحالة
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(t)}
                          className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <ModalShell title="إنشاء بطولة جديدة" onClose={() => setShowCreate(false)}>
          <form
            onSubmit={async (e) => {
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
                setShowCreate(false);
                setTName('');
                setTSeason('');
                setTDesc('');
                setGroupA([]);
                setGroupB([]);
                onNotify(res.message);
                load();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر الإنشاء', true);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-bold mb-1">اسم البطولة</label>
              <input
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                required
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
                  <span className="text-neutral-500">لا توجد أندية موثقة بعد</span>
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
                  <span className="text-neutral-500">لا توجد أندية موثقة بعد</span>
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
              <label className="block text-xs font-bold mb-1">الوصف</label>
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

      {editing && (
        <ModalShell title={`إدارة البطولة: ${editing.name}`} onClose={() => setEditing(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  `/api/tournaments/${editing.id}`,
                  {
                    method: 'PUT',
                    body: JSON.stringify({
                      status: editStatus,
                      champion_club_id: editChamp || null,
                    }),
                  },
                  token
                );
                setEditing(null);
                onNotify(res.message);
                load();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر التحديث', true);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-bold mb-1">حالة البطولة</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="قادمة">قادمة</option>
                <option value="جارية">جارية</option>
                <option value="منتهية">منتهية</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تتويج النادي البطل</label>
              <select
                value={editChamp}
                onChange={(e) => setEditChamp(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="">بدون بطل حالياً</option>
                {clubs.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                حفظ التغييرات
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="تأكيد حذف البطولة"
          message={`هل تريد حذف بطولة ${confirmDelete.name} نهائياً؟`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/tournaments/${confirmDelete.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDelete(null);
              onNotify(res.message);
              load();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}
    </div>
  );
};

/* ==================== 5. إدارة المباريات وتسجيل النتائج ==================== */
const AdminMatchesTab: React.FC<{
  isAdmin: boolean;
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ isAdmin, token, onNotify }) => {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [recordingMatch, setRecordingMatch] = useState<Match | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Match | null>(null);

  const [mTourId, setMTourId] = useState('');
  const [mStage, setMStage] = useState('مجموعات');
  const [mHomeId, setMHomeId] = useState('');
  const [mAwayId, setMAwayId] = useState('');
  const [mRound, setMRound] = useState('');
  const [mDate, setMDate] = useState('2026-12-20T21:00');

  const [rHomeScore, setRHomeScore] = useState('0');
  const [rAwayScore, setRAwayScore] = useState('0');
  const [rPoss, setRPoss] = useState('50');
  const [rStatus, setRStatus] = useState('منتهية');
  const [rShotsHome, setRShotsHome] = useState('0');
  const [rShotsAway, setRShotsAway] = useState('0');
  const [rHomePlayers, setRHomePlayers] = useState('');
  const [rAwayPlayers, setRAwayPlayers] = useState('');
  const [rGoals, setRGoals] = useState('');

  const load = useCallback(() => {
    Promise.all([
      apiRequest<Match[]>('/api/matches'),
      apiRequest<Club[]>('/api/clubs'),
      apiRequest<Tournament[]>('/api/tournaments'),
    ])
      .then(([m, c, t]) => {
        setMatches(m);
        setClubs(c);
        setTournaments(t);
        if (c[0] && !mHomeId) setMHomeId(String(c[0].id));
        if (c[1] && !mAwayId) setMAwayId(String(c[1].id));
      })
      .catch(() => setMatches([]));
  }, [mHomeId, mAwayId]);

  useEffect(() => {
    load();
  }, [load]);

  const openRecord = (m: Match) => {
    const stats = parseJsonSafe<MatchStats>(m.stats, {});
    const hl = parseJsonSafe<MatchLineup>(m.home_lineup, { players: [] });
    const al = parseJsonSafe<MatchLineup>(m.away_lineup, { players: [] });
    setRecordingMatch(m);
    setRHomeScore(String(m.home_score ?? 0));
    setRAwayScore(String(m.away_score ?? 0));
    setRPoss(String(stats.possessionHome ?? 50));
    setRStatus('منتهية');
    setRShotsHome(String(stats.shotsHome ?? 0));
    setRShotsAway(String(stats.shotsAway ?? 0));
    setRHomePlayers((hl.players || []).join('، '));
    setRAwayPlayers((al.players || []).join('، '));
    setRGoals('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-extrabold m-0">إدارة المباريات وتسجيل النتائج</h2>
        <button
          type="button"
          onClick={() => {
            if (clubs.length < 2) {
              onNotify('يجب وجود ناديين موثقين على الأقل لجدولة مباراة.', true);
              return;
            }
            setShowAdd(true);
          }}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
        >
          + جدولة مباراة جديدة
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4">البطولة / الدور</th>
              <th className="py-3 px-4">المواجهة</th>
              <th className="py-3 px-4">النتيجة</th>
              <th className="py-3 px-4">الموعد</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!matches ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  جاري التحميل...
                </td>
              </tr>
            ) : matches.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              matches.map((m) => (
                <tr key={m.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4">
                    <div className="font-bold">{m.tournament_name || 'ودي'}</div>
                    <div className="text-xs text-neutral-500">{m.round_name}</div>
                  </td>
                  <td className="py-3 px-4 font-bold">
                    {m.home_name} × {m.away_name}
                  </td>
                  <td className="py-3 px-4 font-mono-num font-black ltr-inline">
                    {m.status === 'منتهية' ? `${m.home_score} - ${m.away_score}` : '-'}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs ltr-inline">{m.match_date}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-xs font-bold rounded ${
                        m.status === 'منتهية'
                          ? 'bg-[#0A0A0A] text-white'
                          : 'bg-neutral-200 text-neutral-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRecord(m)}
                        className="px-2.5 py-1 text-xs font-bold bg-[#0A0A0A] text-white rounded hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                      >
                        تسجيل / تعديل النتيجة
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(m)}
                          className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <ModalShell title="جدولة مباراة جديدة" onClose={() => setShowAdd(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  '/api/matches',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      tournament_id: mTourId || null,
                      stage: mStage,
                      home_club_id: mHomeId,
                      away_club_id: mAwayId,
                      round_name: mRound,
                      match_date: mDate,
                    }),
                  },
                  token
                );
                setShowAdd(false);
                setMRound('');
                onNotify(res.message);
                load();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر الجدولة', true);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-bold mb-1">البطولة</label>
              <select
                value={mTourId}
                onChange={(e) => setMTourId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="">مباراة ودية</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">المرحلة</label>
              <select
                value={mStage}
                onChange={(e) => setMStage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="مجموعات">مجموعات</option>
                <option value="ربع النهائي">ربع النهائي</option>
                <option value="نصف النهائي">نصف النهائي</option>
                <option value="النهائي">النهائي</option>
                <option value="ودي">ودي</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الفريق المستضيف</label>
              <select
                value={mHomeId}
                onChange={(e) => setMHomeId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">الفريق الضيف</label>
              <select
                value={mAwayId}
                onChange={(e) => setMAwayId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">اسم الجولة / الدور</label>
              <input
                value={mRound}
                onChange={(e) => setMRound(e.target.value)}
                required
                placeholder="الجولة الأولى"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">التاريخ والوقت</label>
              <input
                type="datetime-local"
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                حفظ المباراة
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {recordingMatch && (
        <ModalShell
          title={`تسجيل نتيجة: ${recordingMatch.home_name} × ${recordingMatch.away_name}`}
          onClose={() => setRecordingMatch(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  `/api/matches/${recordingMatch.id}/result`,
                  {
                    method: 'PUT',
                    body: JSON.stringify({
                      home_score: Number(rHomeScore),
                      away_score: Number(rAwayScore),
                      possessionHome: Number(rPoss),
                      status: rStatus,
                      shotsHome: Number(rShotsHome),
                      shotsAway: Number(rShotsAway),
                      home_players: rHomePlayers,
                      away_players: rAwayPlayers,
                      goal_summary: rGoals,
                    }),
                  },
                  token
                );
                setRecordingMatch(null);
                onNotify(res.message);
                load();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر حفظ النتيجة', true);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-bold mb-1">
                أهداف {recordingMatch.home_name}
              </label>
              <input
                type="number"
                min={0}
                value={rHomeScore}
                onChange={(e) => setRHomeScore(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                أهداف {recordingMatch.away_name}
              </label>
              <input
                type="number"
                min={0}
                value={rAwayScore}
                onChange={(e) => setRAwayScore(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">استحواذ المستضيف (%)</label>
              <input
                type="number"
                min={10}
                max={90}
                value={rPoss}
                onChange={(e) => setRPoss(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">حالة المباراة</label>
              <select
                value={rStatus}
                onChange={(e) => setRStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="منتهية">منتهية (تحديث الترتيب تلقائياً)</option>
                <option value="قادمة">قادمة</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تسديدات المستضيف</label>
              <input
                type="number"
                min={0}
                value={rShotsHome}
                onChange={(e) => setRShotsHome(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تسديدات الضيف</label>
              <input
                type="number"
                min={0}
                value={rShotsAway}
                onChange={(e) => setRShotsAway(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تشكيلة المستضيف (افصل بفاصلة)</label>
              <input
                value={rHomePlayers}
                onChange={(e) => setRHomePlayers(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تشكيلة الضيف (افصل بفاصلة)</label>
              <input
                value={rAwayPlayers}
                onChange={(e) => setRAwayPlayers(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">مسجلو الأهداف (كل هدف في سطر)</label>
              <textarea
                value={rGoals}
                onChange={(e) => setRGoals(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                اعتماد النتيجة وتحديث الترتيب
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="تأكيد حذف المباراة"
          message={`هل تريد حذف مواجهة ${confirmDelete.home_name} × ${confirmDelete.away_name}؟`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/matches/${confirmDelete.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDelete(null);
              onNotify(res.message);
              load();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}
    </div>
  );
};

/* ==================== 6. إدارة ونشر الأخبار ==================== */
const AdminNewsTab: React.FC<{
  token: string | null;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [newsList, setNewsList] = useState<NewsArticle[] | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [showPublish, setShowPublish] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<NewsArticle | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('أخبار مجتمع Touchline');
  const [clubId, setClubId] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

  const load = useCallback(() => {
    Promise.all([apiRequest<NewsArticle[]>('/api/news'), apiRequest<Club[]>('/api/clubs')])
      .then(([n, c]) => {
        setNewsList(n);
        setClubs(c);
      })
      .catch(() => setNewsList([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-extrabold m-0">
          إدارة ونشر الأخبار ({newsList ? newsList.length : 0})
        </h2>
        <button
          type="button"
          onClick={() => setShowPublish(true)}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
        >
          + نشر خبر جديد
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md overflow-x-auto">
        <table className="w-full text-right text-sm border-collapse">
          <thead>
            <tr className="bg-[#0A0A0A] text-white">
              <th className="py-3 px-4">العنوان</th>
              <th className="py-3 px-4">التصنيف</th>
              <th className="py-3 px-4">النادي المرتبط</th>
              <th className="py-3 px-4">الكاتب</th>
              <th className="py-3 px-4">التاريخ</th>
              <th className="py-3 px-4">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {!newsList ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  جاري التحميل...
                </td>
              </tr>
            ) : newsList.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-neutral-500">
                  لا توجد بيانات حالياً
                </td>
              </tr>
            ) : (
              newsList.map((n) => (
                <tr key={n.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-extrabold">{n.title}</td>
                  <td className="py-3 px-4 text-xs font-bold">{n.category}</td>
                  <td className="py-3 px-4">{n.club_name || 'عام'}</td>
                  <td className="py-3 px-4">{n.author_name}</td>
                  <td className="py-3 px-4 font-mono-num text-xs">{n.published_at}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(n)}
                      className="px-2.5 py-1 text-xs font-bold border border-neutral-300 text-red-700 rounded hover:bg-red-700 hover:text-white cursor-pointer"
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showPublish && (
        <ModalShell title="نشر خبر جديد" onClose={() => setShowPublish(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest<{ message: string }>(
                  '/api/news',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      title,
                      category,
                      club_id: clubId || null,
                      summary,
                      content,
                    }),
                  },
                  token
                );
                setShowPublish(false);
                setTitle('');
                setSummary('');
                setContent('');
                onNotify(res.message);
                load();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'تعذر النشر', true);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">عنوان الخبر</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="أخبار مجتمع Touchline">أخبار مجتمع Touchline</option>
                <option value="أخبار البطولات">أخبار البطولات</option>
                <option value="إعلانات التعاقدات">إعلانات التعاقدات</option>
                <option value="أخبار الأندية">أخبار الأندية</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ربط بنادٍ موثق (اختياري)</label>
              <select
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded bg-white"
              >
                <option value="">بدون نادٍ محدد</option>
                {clubs.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">ملخص الخبر</label>
              <input
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">نص الخبر الكامل</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={5}
                required
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-[#0A0A0A] text-white text-sm font-bold rounded hover:bg-neutral-800 cursor-pointer"
              >
                نشر الخبر الآن
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="تأكيد حذف الخبر"
          message={`هل تريد حذف "${confirmDelete.title}"؟`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            try {
              const res = await apiRequest<{ message: string }>(
                `/api/news/${confirmDelete.id}`,
                { method: 'DELETE' },
                token
              );
              setConfirmDelete(null);
              onNotify(res.message);
              load();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
            }
          }}
        />
      )}
    </div>
  );
};
