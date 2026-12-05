import { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Fish, Plus, Settings } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import type { BootstrapData, Member, ThemeMode, Transaction, TransactionType } from './types';
import {
  ApiError,
  api,
  clearStoredSession,
  getStoredMemberId,
  getStoredToken,
  setStoredMemberId,
  setStoredSession,
} from './lib/api';
import { getCurrentMonthStr } from './lib/format';
import { LoginScreen } from './components/LoginScreen';
import { LedgerView } from './components/LedgerView';
import { StatsView } from './components/StatsView';
import { WishesView } from './components/WishesView';
import { SettingsView } from './components/SettingsView';
import { QuickAddSheet } from './components/QuickAddSheet';
import { SealMascot } from './components/SealMascot';

type TabKey = 'ledger' | 'stats' | 'wishes' | 'settings';

const THEME_STORAGE_KEY = 'seal_ledger_theme';

export function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [activeMemberId, setActiveMemberId] = useState<string>(() => getStoredMemberId());
  const [currentMonth, setCurrentMonth] = useState<string>(() => getCurrentMonthStr());
  const [tab, setTab] = useState<TabKey>('ledger');
  const [statsRefreshKey, setStatsRefreshKey] = useState(0);

  const [authInfo, setAuthInfo] = useState<{ ledgerName: string; members: Member[] } | null>(null);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  });

  // Apply light/dark class deterministically
  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const syncTheme = () => {
      const isDark = themeMode === 'dark' || (themeMode === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
    };

    syncTheme();
    media.addEventListener('change', syncTheme);
    return () => media.removeEventListener('change', syncTheme);
  }, [themeMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  const loadAuthInfo = useCallback(async () => {
    try {
      const info = await api.getAuthInfo();
      setAuthInfo(info);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBootstrap = useCallback(
    async (month: string) => {
      try {
        const res = await api.bootstrap(month);
        setData(res);
        setAuthInfo({ ledgerName: res.ledgerName, members: res.members });
        if (!res.members.some((m) => m.id === activeMemberId)) {
          const fallbackId = res.activeMemberId || res.members[0]?.id || 'partner_1';
          setActiveMemberId(fallbackId);
          setStoredMemberId(fallbackId);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearStoredSession();
          setToken(null);
          setData(null);
          await loadAuthInfo();
          return;
        }
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [activeMemberId, loadAuthInfo],
  );

  useEffect(() => {
    if (token) {
      fetchBootstrap(currentMonth);
    } else {
      loadAuthInfo();
    }
  }, [token, currentMonth, fetchBootstrap, loadAuthInfo]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setData(null);
      setTab('ledger');
      loadAuthInfo();
    };
    window.addEventListener('seal:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('seal:unauthorized', handleUnauthorized);
  }, [loadAuthInfo]);

  const handleLogin = async (passcode: string, memberId: string) => {
    const res = await api.login(passcode, memberId);
    setStoredSession(res.token, res.memberId);
    setActiveMemberId(res.memberId);
    setToken(res.token);
    setLoading(true);
  };

  const handleLogout = () => {
    clearStoredSession();
    setToken(null);
    setData(null);
    setTab('ledger');
  };

  const refreshAll = useCallback(
    async (monthOverride?: string) => {
      await fetchBootstrap(monthOverride || currentMonth);
      setStatsRefreshKey((k) => k + 1);
    },
    [currentMonth, fetchBootstrap],
  );

  const handleSubmitTransaction = async (payload: {
    id?: string;
    type: TransactionType;
    amountCents: number;
    categoryId: string;
    memberId: string;
    note: string;
    occurredOn: string;
  }) => {
    if (payload.id) {
      await api.updateTransaction(payload.id, payload);
      showToast('已更新这笔账单');
    } else {
      await api.createTransaction(payload);
      showToast('记好啦！豹管家已入账');
    }
    const txMonth = payload.occurredOn.slice(0, 7);
    if (txMonth !== currentMonth) {
      setCurrentMonth(txMonth);
    }
    await refreshAll(txMonth);
  };

  const handleDeleteTransaction = async (id: string) => {
    await api.deleteTransaction(id);
    showToast('已删除该笔记录');
    await refreshAll();
  };

  if (loading && !data && !authInfo) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#F5F5F7] dark:bg-black">
        <SealMascot mood="chill" size={96} />
        <p className="mt-2 text-[13px] text-[#86868B]">豹管家正在翻账本...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginScreen
          ledgerName={authInfo?.ledgerName || '豹管家的双人账本'}
          members={
            authInfo?.members || [
              { id: 'partner_1', nickname: '大豹', avatar_variant: 'butler', accent_color: '#007AFF' },
              { id: 'partner_2', nickname: '小豹', avatar_variant: 'beret', accent_color: '#FF9F0A' },
            ]
          }
          onLogin={handleLogin}
        />
      </MotionConfig>
    );
  }

  if (!data) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#F5F5F7] dark:bg-black">
        <SealMascot mood="chill" size={96} />
        <p className="mt-2 text-[13px] text-[#86868B]">正在加载账本数据...</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
        {/* Top toast notification */}
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full apple-glass text-[13px] font-medium shadow-lg pointer-events-none">
            {toast}
          </div>
        )}

        {/* Main Apple-proportioned centered container */}
        <main className="max-w-[520px] mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
          {tab === 'ledger' && (
            <LedgerView
              data={data}
              onChangeMonth={(m) => setCurrentMonth(m)}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setSheetOpen(true);
              }}
              onOpenQuickAdd={() => {
                setEditingTx(null);
                setSheetOpen(true);
              }}
              onUpdateBudget={async (amountCents, applyAsDefault) => {
                await api.updateBudget(currentMonth, amountCents, applyAsDefault);
                showToast('月度预算已更新');
                await refreshAll();
              }}
              onSeedDemo={async () => {
                await api.seedDemo(currentMonth);
                showToast('已生成示例记账与小鱼干心愿');
                await refreshAll();
              }}
            />
          )}

          {tab === 'stats' && <StatsView defaultMonth={currentMonth} refreshKey={statsRefreshKey} />}

          {tab === 'wishes' && (
            <WishesView
              wishGoals={data.wishGoals}
              members={data.members}
              activeMemberId={activeMemberId}
              onCreateWish={async (payload) => {
                await api.createWish(payload);
                showToast('心愿罐已建立！');
                await refreshAll();
              }}
              onUpdateWish={async (id, payload) => {
                await api.updateWish(id, payload);
                showToast('心愿已更新');
                await refreshAll();
              }}
              onDeleteWish={async (id) => {
                await api.deleteWish(id);
                showToast('心愿已删除');
                await refreshAll();
              }}
              onFeedWish={async (goalId, payload) => {
                const res = await api.feedWish(goalId, payload);
                showToast(res.justCompleted ? '心愿达成啦！🎉' : '投喂小鱼干成功 🐟');
                await refreshAll();
                return { justCompleted: res.justCompleted };
              }}
            />
          )}

          {tab === 'settings' && (
            <SettingsView
              data={data}
              activeMemberId={activeMemberId}
              themeMode={themeMode}
              onChangeTheme={setThemeMode}
              onSwitchActiveMember={(id) => {
                setActiveMemberId(id);
                setStoredMemberId(id);
                const found = data.members.find((m) => m.id === id);
                showToast(`当前设备已切换为「${found?.nickname || id}」`);
              }}
              onSaveProfile={async (name, members) => {
                await api.updateProfile({ ledgerName: name, members });
                showToast('账本与海豹信息已保存');
                await refreshAll();
              }}
              onCreateCategory={async (payload) => {
                await api.createCategory(payload);
                showToast('新分类已添加');
                await refreshAll();
              }}
              onDeleteCategory={async (id) => {
                await api.deleteCategory(id);
                showToast('分类已移除');
                await refreshAll();
              }}
              onResetDemo={async () => {
                await api.resetDemo();
                showToast('账单与心愿已清空');
                await refreshAll();
              }}
              onLogout={handleLogout}
            />
          )}
        </main>

        {/* Floating Apple Glass Bottom Dock */}
        <nav
          aria-label="主导航"
          className="fixed bottom-0 inset-x-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          <div className="max-w-[460px] mx-auto apple-glass rounded-full px-2 py-1.5 flex items-center justify-between pointer-events-auto">
            <TabButton
              active={tab === 'ledger'}
              label="明细"
              icon={<BookOpen className="w-5 h-5" />}
              onClick={() => setTab('ledger')}
            />
            <TabButton
              active={tab === 'stats'}
              label="统计"
              icon={<BarChart3 className="w-5 h-5" />}
              onClick={() => setTab('stats')}
            />

            {/* Center Quick Add Button */}
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setSheetOpen(true);
              }}
              aria-label="记一笔"
              className="w-12 h-12 -my-1 rounded-full bg-[#007AFF] hover:bg-[#0070EB] active:scale-92 transition-all text-white shadow-[0_6px_18px_rgba(0,122,255,0.38)] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>

            <TabButton
              active={tab === 'wishes'}
              label="小鱼干"
              icon={<Fish className="w-5 h-5" />}
              onClick={() => setTab('wishes')}
            />
            <TabButton
              active={tab === 'settings'}
              label="设置"
              icon={<Settings className="w-5 h-5" />}
              onClick={() => setTab('settings')}
            />
          </div>
        </nav>

        {/* Quick Add / Edit Bottom Sheet */}
        <QuickAddSheet
          open={sheetOpen}
          editingTx={editingTx}
          categories={data.categories}
          members={data.members}
          defaultMemberId={activeMemberId}
          onClose={() => {
            setSheetOpen(false);
            setEditingTx(null);
          }}
          onSubmit={handleSubmitTransaction}
          onDelete={handleDeleteTransaction}
        />
      </div>
    </MotionConfig>
  );
}

function TabButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 py-1.5 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
        active
          ? 'text-[#007AFF] dark:text-[#409CFF]'
          : 'text-[#86868B] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
      }`}
    >
      {icon}
      <span className="text-[10px] font-semibold tracking-tight">{label}</span>
    </button>
  );
}

export default App;
