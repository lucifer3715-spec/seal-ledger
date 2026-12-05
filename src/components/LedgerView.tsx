import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { BootstrapData, Category, Member, SealMood, Transaction } from '../types';
import {
  formatDateGroupHeader,
  formatMonthLabel,
  formatYuan,
  formatYuanPlain,
  getRemainingDaysInMonth,
  shiftMonth,
} from '../lib/format';
import { CategoryIcon } from '../lib/icons';
import { getMoodMeta, SealMascot } from './SealMascot';
import { PartnerSealAvatar } from './PartnerSealAvatar';

const SEAL_TAPS = [
  '今天也要一起精打细算噢～',
  '推一推单片眼镜：每一笔我都认真记着呢！',
  '肚皮摸起来软吗？记得按时投喂小鱼干～',
  '共同记账不算谁欠谁，只算我们攒了多少小幸福！',
];

export function LedgerView({
  data,
  onChangeMonth,
  onEditTransaction,
  onOpenQuickAdd,
  onUpdateBudget,
  onSeedDemo,
}: {
  data: BootstrapData;
  onChangeMonth: (nextMonth: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenQuickAdd: () => void;
  onUpdateBudget: (amountCents: number, applyAsDefault: boolean) => Promise<void>;
  onSeedDemo: () => Promise<void>;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [tapMessage, setTapMessage] = useState<string | null>(null);
  const [tapIndex, setTapIndex] = useState(0);

  // Budget edit modal state
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [applyDefault, setApplyDefault] = useState(true);
  const [savingBudget, setSavingBudget] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of data.categories) map.set(c.id, c);
    return map;
  }, [data.categories]);

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of data.members) map.set(m.id, m);
    return map;
  }, [data.members]);

  const { expenseCents, incomeCents } = data.monthSummary;
  const budgetCents = data.budgetCents;
  const remainingCents = budgetCents - expenseCents;
  const usedRatio = budgetCents > 0 ? expenseCents / budgetCents : 0;
  const progressPct = Math.min(100, Math.round(usedRatio * 100));
  const remainingDays = getRemainingDaysInMonth(data.currentMonth);
  const dailyAllowanceCents =
    remainingDays > 0 && remainingCents > 0 ? Math.floor(remainingCents / remainingDays) : 0;

  const mood: SealMood =
    usedRatio > 1
      ? 'overbudget'
      : usedRatio >= 0.85
        ? 'sweating'
        : usedRatio >= 0.6
          ? 'attentive'
          : 'chill';
  const moodMeta = getMoodMeta(mood);

  const barColor =
    usedRatio > 1
      ? 'bg-[#FF3B30]'
      : usedRatio >= 0.85
        ? 'bg-[#FF9F0A]'
        : 'bg-[#007AFF]';

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (memberFilter !== 'all' && tx.member_id !== memberFilter) return false;
      if (!q) return true;
      const catName = categoryMap.get(tx.category_id)?.name.toLowerCase() ?? '';
      return tx.note.toLowerCase().includes(q) || catName.includes(q);
    });
  }, [data.transactions, searchQuery, memberFilter, categoryMap]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, { rows: Transaction[]; expenseCents: number; incomeCents: number }>();
    for (const tx of filteredTransactions) {
      const entry = groups.get(tx.occurred_on) ?? { rows: [], expenseCents: 0, incomeCents: 0 };
      entry.rows.push(tx);
      if (tx.type === 'expense') entry.expenseCents += tx.amount_cents;
      else entry.incomeCents += tx.amount_cents;
      groups.set(tx.occurred_on, entry);
    }
    return Array.from(groups.entries());
  }, [filteredTransactions]);

  const handleSealTap = () => {
    const msg = SEAL_TAPS[tapIndex % SEAL_TAPS.length];
    setTapIndex((prev) => prev + 1);
    setTapMessage(msg);
    setTimeout(() => {
      setTapMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const openBudgetModal = () => {
    setBudgetInput(formatYuanPlain(data.budgetCents));
    setApplyDefault(true);
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number.parseFloat(budgetInput);
    if (!Number.isFinite(val) || val <= 0) return;
    setSavingBudget(true);
    try {
      await onUpdateBudget(Math.round(val * 100), applyDefault);
      setBudgetModalOpen(false);
    } finally {
      setSavingBudget(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Month selector header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D]">
            {data.ledgerName}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(data.currentMonth, -1))}
              aria-label="上个月"
              className="w-7 h-7 rounded-full bg-white/80 dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.1] flex items-center justify-center text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-90 transition-transform cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h1 className="text-[22px] font-bold tracking-tight tabular-nums px-1">
              {formatMonthLabel(data.currentMonth)}
            </h1>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(data.currentMonth, 1))}
              aria-label="下个月"
              className="w-7 h-7 rounded-full bg-white/80 dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.1] flex items-center justify-center text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-90 transition-transform cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Two seals indicator */}
        <div className="flex items-center -space-x-2">
          {data.members.map((m) => (
            <PartnerSealAvatar
              key={m.id}
              variant={m.avatar_variant}
              accentColor={m.accent_color}
              size={34}
              className="ring-2 ring-[#F5F5F7] dark:ring-black"
            />
          ))}
        </div>
      </div>

      {/* Hero Apple-style Monthly Overview & Seal Mood Card */}
      <div className="apple-card rounded-[28px] p-5 relative overflow-hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold mb-2 whitespace-nowrap w-fit">
              <span className={`px-2.5 py-0.5 rounded-full ${moodMeta.pillColor}`}>
                {moodMeta.badge}
              </span>
            </div>

            <div className="text-[12px] text-[#86868B] dark:text-[#98989D]">
              本月共同支出
            </div>
            <div className="text-[32px] leading-tight font-bold tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {formatYuan(expenseCents)}
            </div>

            <div className="mt-1.5 flex items-center gap-3 text-[12px] text-[#636366] dark:text-[#AEAEB2] flex-wrap">
              <span className="tabular-nums">
                收入 <strong className="font-semibold text-[#34C759]">{formatYuan(incomeCents)}</strong>
              </span>
              <span className="text-black/15 dark:text-white/15">|</span>
              <span className="tabular-nums">
                共 <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{data.monthSummary.txCount}</strong> 笔
              </span>
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-center">
            <SealMascot mood={mood} size={106} onTap={handleSealTap} />
          </div>
        </div>

        {/* Speech bubble */}
        <div className="mt-2 px-3.5 py-2 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/80 text-[12px] text-[#48484A] dark:text-[#D1D1D6]">
          “{tapMessage || moodMeta.quote}”
        </div>

        {/* Budget Progress Bar */}
        <div className="mt-4 pt-3.5 border-t border-black/[0.05] dark:border-white/[0.08]">
          <div className="flex items-center justify-between text-[12px]">
            <button
              type="button"
              onClick={openBudgetModal}
              className="inline-flex items-center gap-1 font-medium text-[#636366] dark:text-[#AEAEB2] hover:text-[#007AFF] cursor-pointer"
            >
              <span>月度预算 {formatYuan(budgetCents)}</span>
              <Pencil className="w-3 h-3" />
            </button>
            <span
              className={`font-semibold tabular-nums ${
                remainingCents < 0 ? 'text-[#FF3B30]' : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
              }`}
            >
              {remainingCents >= 0
                ? `剩余 ${formatYuan(remainingCents)}`
                : `已超支 ${formatYuan(Math.abs(remainingCents))}`}
            </span>
          </div>

          <div className="mt-2 h-2.5 w-full rounded-full bg-[#E9E9EE] dark:bg-[#2C2C2E] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              className={`h-full rounded-full ${barColor}`}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-[#86868B] dark:text-[#98989D] tabular-nums">
            <span>已用 {Math.round(usedRatio * 100)}%</span>
            <span>
              {remainingDays > 0
                ? remainingCents > 0
                  ? `余 ${remainingDays} 天 · 日均可花 ${formatYuan(dailyAllowanceCents)}`
                  : `本月剩余 ${remainingDays} 天，建议开启省钱模式`
                : '本月已结束'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索备注或分类..."
            className="w-full h-9 pl-9 pr-8 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-[13px] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清除搜索"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868B] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex p-1 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setMemberFilter('all')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              memberFilter === 'all'
                ? 'bg-[#007AFF] text-white'
                : 'text-[#636366] dark:text-[#AEAEB2]'
            }`}
          >
            全部
          </button>
          {data.members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMemberFilter(m.id)}
              className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                memberFilter === m.id
                  ? 'bg-[#007AFF] text-white'
                  : 'text-[#636366] dark:text-[#AEAEB2]'
              }`}
            >
              {m.nickname}
            </button>
          ))}
        </div>
      </div>

      {/* Daily grouped transaction cards */}
      {groupedByDate.length === 0 ? (
        <div className="apple-card rounded-[28px] px-6 py-10 flex flex-col items-center text-center">
          <SealMascot mood="chill" size={96} />
          <p className="mt-2 text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {data.transactions.length === 0 ? '这个月还没有记账呢' : '没有找到匹配的记录'}
          </p>
          <p className="mt-1 text-[13px] text-[#86868B]">
            {data.transactions.length === 0
              ? '点底部中间蓝色 + 号记第一笔，或先体验示例账单'
              : '换个关键词或筛选条件试试看'}
          </p>
          {data.transactions.length === 0 && (
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="px-4 py-2 rounded-full bg-[#007AFF] text-white text-[13px] font-semibold cursor-pointer"
              >
                记第一笔
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await onSeedDemo();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] text-[13px] font-medium cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FF9F0A]" />
                <span>{seeding ? '生成中...' : '体验示例数据'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {groupedByDate.map(([dateStr, group]) => (
            <section key={dateStr}>
              <div className="flex items-center justify-between px-2 mb-1.5 text-[12px] text-[#86868B] dark:text-[#98989D]">
                <span className="font-medium">{formatDateGroupHeader(dateStr)}</span>
                <span className="tabular-nums">
                  {group.expenseCents > 0 ? `支 ${formatYuan(group.expenseCents)}` : ''}
                  {group.expenseCents > 0 && group.incomeCents > 0 ? ' · ' : ''}
                  {group.incomeCents > 0 ? `收 ${formatYuan(group.incomeCents)}` : ''}
                </span>
              </div>

              <div className="apple-card rounded-[22px] divide-y divide-black/[0.045] dark:divide-white/[0.07] overflow-hidden">
                {group.rows.map((tx) => {
                  const cat = categoryMap.get(tx.category_id);
                  const member = memberMap.get(tx.member_id);
                  const isIncome = tx.type === 'income';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04] transition-colors cursor-pointer"
                    >
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${cat?.color || '#8E8E93'}1C` }}
                      >
                        <CategoryIcon
                          name={cat?.icon || 'tag'}
                          className="w-4.5 h-4.5"
                          color={cat?.color || '#8E8E93'}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[15px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                            {cat?.name || '其他'}
                          </span>
                          {member && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[10px] font-medium text-[#636366] dark:text-[#AEAEB2] shrink-0">
                              <PartnerSealAvatar
                                variant={member.avatar_variant}
                                accentColor={member.accent_color}
                                size={14}
                              />
                              <span>{member.nickname}</span>
                            </span>
                          )}
                        </div>
                        {tx.note && (
                          <p className="text-[12px] text-[#86868B] dark:text-[#98989D] truncate mt-0.5">
                            {tx.note}
                          </p>
                        )}
                      </div>

                      <div
                        className={`text-[16px] font-semibold tabular-nums shrink-0 ${
                          isIncome
                            ? 'text-[#34C759]'
                            : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatYuan(tx.amount_cents)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Budget Modal */}
      {budgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            onClick={() => setBudgetModalOpen(false)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleSaveBudget}
            className="relative w-full max-w-[360px] apple-card rounded-[28px] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">设置月度预算</h2>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12px] text-[#86868B] mb-1.5">
                {formatMonthLabel(data.currentMonth)}预算金额（元）
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[18px] font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>

            <label className="flex items-center gap-2 text-[13px] text-[#636366] dark:text-[#AEAEB2] cursor-pointer">
              <input
                type="checkbox"
                checked={applyDefault}
                onChange={(e) => setApplyDefault(e.target.checked)}
                className="rounded accent-[#007AFF] w-4 h-4"
              />
              <span>同时设为今后每月的默认预算</span>
            </label>

            <button
              type="submit"
              disabled={savingBudget}
              className="w-full h-11 rounded-2xl bg-[#007AFF] text-white text-[15px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingBudget ? '保存中...' : '保存预算'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
