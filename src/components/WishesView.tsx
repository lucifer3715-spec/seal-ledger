import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Fish, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Member, WishGoal } from '../types';
import { formatYuan, formatYuanPlain, getTodayStr } from '../lib/format';
import { CategoryIcon, COLOR_CHOICES, ICON_CHOICES } from '../lib/icons';
import { SealMascot } from './SealMascot';
import { PartnerSealAvatar } from './PartnerSealAvatar';

export function WishesView({
  wishGoals,
  members,
  activeMemberId,
  onCreateWish,
  onUpdateWish,
  onDeleteWish,
  onFeedWish,
}: {
  wishGoals: WishGoal[];
  members: Member[];
  activeMemberId: string;
  onCreateWish: (payload: {
    title: string;
    icon: string;
    color: string;
    targetCents: number;
    targetDate: string | null;
  }) => Promise<void>;
  onUpdateWish: (
    id: string,
    payload: {
      title: string;
      icon: string;
      color: string;
      targetCents: number;
      targetDate: string | null;
    },
  ) => Promise<void>;
  onDeleteWish: (id: string) => Promise<void>;
  onFeedWish: (
    goalId: string,
    payload: { memberId: string; amountCents: number; note: string; occurredOn: string },
  ) => Promise<{ justCompleted: boolean }>;
}) {
  const [celebrating, setCelebrating] = useState(false);

  // Create / Edit Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<WishGoal | null>(null);
  const [title, setTitle] = useState('');
  const [targetYuan, setTargetYuan] = useState('');
  const [icon, setIcon] = useState('fish');
  const [color, setColor] = useState('#007AFF');
  const [targetDate, setTargetDate] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Feed modal
  const [feedingGoal, setFeedingGoal] = useState<WishGoal | null>(null);
  const [feedAmount, setFeedAmount] = useState('100');
  const [feedMemberId, setFeedMemberId] = useState(activeMemberId);
  const [feedNote, setFeedNote] = useState('');
  const [feedingBusy, setFeedingBusy] = useState(false);

  const memberMap = useMemo(() => {
    const m = new Map<string, Member>();
    for (const item of members) m.set(item.id, item);
    return m;
  }, [members]);

  const totalSavedCents = useMemo(
    () => wishGoals.reduce((acc, g) => acc + g.saved_cents, 0),
    [wishGoals],
  );
  const totalTargetCents = useMemo(
    () => wishGoals.reduce((acc, g) => acc + g.target_cents, 0),
    [wishGoals],
  );

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setTargetYuan('');
    setIcon('fish');
    setColor('#007AFF');
    setTargetDate('');
    setGoalModalOpen(true);
  };

  const openEditModal = (g: WishGoal) => {
    setEditingGoal(g);
    setTitle(g.title);
    setTargetYuan(formatYuanPlain(g.target_cents));
    setIcon(g.icon);
    setColor(g.color);
    setTargetDate(g.target_date || '');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number.parseFloat(targetYuan);
    if (!title.trim() || !Number.isFinite(val) || val <= 0) return;
    setSavingGoal(true);
    try {
      const payload = {
        title: title.trim(),
        icon,
        color,
        targetCents: Math.round(val * 100),
        targetDate: targetDate || null,
      };
      if (editingGoal) {
        await onUpdateWish(editingGoal.id, payload);
      } else {
        await onCreateWish(payload);
      }
      setGoalModalOpen(false);
    } finally {
      setSavingGoal(false);
    }
  };

  const openFeedModal = (g: WishGoal) => {
    setFeedingGoal(g);
    setFeedAmount('100');
    setFeedMemberId(activeMemberId);
    setFeedNote('');
  };

  const handleFeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedingGoal) return;
    const val = Number.parseFloat(feedAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    setFeedingBusy(true);
    try {
      await onFeedWish(feedingGoal.id, {
        memberId: feedMemberId,
        amountCents: Math.round(val * 100),
        note: feedNote.trim() || '投喂了一条小鱼干',
        occurredOn: getTodayStr(),
      });
      setFeedingGoal(null);
      setCelebrating(true);
      setTimeout(() => setCelebrating(false), 3200);
    } finally {
      setFeedingBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[12px] text-[#86868B]">共同心愿储蓄罐</p>
          <h1 className="text-[22px] font-bold tracking-tight">小鱼干存钱罐</h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#007AFF] text-white text-[13px] font-semibold active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>新建心愿</span>
        </button>
      </div>

      {/* Hero Jar Card */}
      <div className="apple-card rounded-[28px] p-5 flex items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#FF9F0A] bg-[#FF9F0A]/14 px-2.5 py-0.5 rounded-full">
            <Fish className="w-3.5 h-3.5" />
            <span>{celebrating ? '投喂成功！豹管家开心转圈' : '一起攒小鱼干'}</span>
          </div>
          <div className="mt-2 text-[30px] font-bold tracking-tight tabular-nums">
            {formatYuan(totalSavedCents)}
          </div>
          <p className="mt-0.5 text-[12px] text-[#86868B] tabular-nums">
            {wishGoals.length > 0
              ? `${wishGoals.length} 个心愿 · 目标总计 ${formatYuan(totalTargetCents)}`
              : '设立一个共同目标，每次省下的钱投喂进来'}
          </p>
        </div>

        <SealMascot mood={celebrating ? 'happy' : 'chill'} size={102} />
      </div>

      {/* Wish Goal Cards */}
      {wishGoals.length === 0 ? (
        <div className="apple-card rounded-[28px] px-6 py-10 flex flex-col items-center text-center">
          <p className="text-[15px] font-semibold">还没有共同心愿哦</p>
          <p className="mt-1 text-[13px] text-[#86868B]">
            比如「旅行基金」「换新咖啡机」或「周末大餐」，点右上角新建一个吧
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 rounded-full bg-[#007AFF] text-white text-[13px] font-semibold cursor-pointer"
          >
            创建第一个小鱼干目标
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {wishGoals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.saved_cents / goal.target_cents) * 100));
            const done = goal.saved_cents >= goal.target_cents;
            return (
              <div key={goal.id} className="apple-card rounded-[26px] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${goal.color}1C` }}
                    >
                      <CategoryIcon name={goal.icon} className="w-5 h-5" color={goal.color} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[16px] font-semibold truncate">{goal.title}</h3>
                        {done && (
                          <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />
                        )}
                      </div>
                      <p className="text-[12px] text-[#86868B] tabular-nums mt-0.5">
                        已攒 {formatYuan(goal.saved_cents)} / 目标 {formatYuan(goal.target_cents)}
                        {goal.target_date ? ` · 期望 ${goal.target_date}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      aria-label="编辑心愿"
                      className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openFeedModal(goal)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FF9F0A]/15 text-[#B25E00] dark:text-[#FFB340] text-[12px] font-semibold hover:bg-[#FF9F0A]/25 cursor-pointer"
                    >
                      <Fish className="w-3.5 h-3.5" />
                      <span>投喂</span>
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5 h-2.5 w-full rounded-full bg-[#F0F0F5] dark:bg-[#2C2C2E] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: done ? '#34C759' : goal.color }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#86868B] tabular-nums">
                  <span>{pct}%</span>
                  <span>
                    {done
                      ? '心愿已达成！可以去兑换啦 ✨'
                      : `还差 ${formatYuan(goal.target_cents - goal.saved_cents)}`}
                  </span>
                </div>

                {/* Recent Feeding Logs */}
                {goal.contributions.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-black/[0.045] dark:border-white/[0.07] space-y-1.5">
                    {goal.contributions.slice(0, 3).map((c) => {
                      const m = memberMap.get(c.member_id);
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between text-[12px] text-[#636366] dark:text-[#AEAEB2]"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {m && (
                              <PartnerSealAvatar
                                variant={m.avatar_variant}
                                accentColor={m.accent_color}
                                size={18}
                              />
                            )}
                            <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {m?.nickname}
                            </span>
                            <span className="truncate text-[#86868B]">{c.note}</span>
                          </div>
                          <span className="font-semibold tabular-nums text-[#FF9F0A] shrink-0">
                            +{formatYuan(c.amount_cents)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Wish Modal */}
      <AnimatePresence>
        {goalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div
              onClick={() => setGoalModalOpen(false)}
              className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            />
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onSubmit={handleSaveGoal}
              className="relative w-full max-w-[400px] apple-card rounded-[28px] p-5 space-y-4 max-h-[88dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold">
                  {editingGoal ? '编辑心愿目标' : '新建小鱼干心愿'}
                </h2>
                <div className="flex items-center gap-1.5">
                  {editingGoal && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteWish(editingGoal.id);
                        setGoalModalOpen(false);
                      }}
                      className="w-7 h-7 rounded-full bg-[#FF3B30]/12 text-[#FF3B30] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setGoalModalOpen(false)}
                    aria-label="关闭"
                    className="w-7 h-7 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[#86868B] mb-1">心愿名称</label>
                <input
                  type="text"
                  required
                  maxLength={36}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：北海道看雪小基金"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#86868B] mb-1">目标金额（元）</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={targetYuan}
                    onChange={(e) => setTargetYuan(e.target.value)}
                    placeholder="5000"
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#86868B] mb-1">目标日期（可选）</label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[13px] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[#86868B] mb-1.5">选择图标与主题色</label>
                <div className="grid grid-cols-8 gap-1.5">
                  {ICON_CHOICES.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      className={`h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                        icon === ic ? 'bg-[#007AFF]/15 ring-1.5 ring-[#007AFF]' : 'bg-[#F5F5F7] dark:bg-[#2C2C2E]'
                      }`}
                    >
                      <CategoryIcon name={ic} className="w-4 h-4" color={icon === ic ? color : undefined} />
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  {COLOR_CHOICES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        color === c ? 'scale-115 ring-2 ring-offset-2 ring-[#007AFF]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingGoal}
                className="w-full h-11 rounded-2xl bg-[#007AFF] text-white text-[15px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingGoal ? '保存中...' : '保存心愿'}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Feed Dried Fish Modal */}
      <AnimatePresence>
        {feedingGoal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div
              onClick={() => setFeedingGoal(null)}
              className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            />
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onSubmit={handleFeedSubmit}
              className="relative w-full max-w-[380px] apple-card rounded-[28px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[17px] font-semibold">投喂小鱼干 🐟</h2>
                  <p className="text-[12px] text-[#86868B]">{feedingGoal.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedingGoal(null)}
                  aria-label="关闭"
                  className="w-7 h-7 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Quick chips */}
              <div className="flex items-center gap-2">
                {['50', '100', '200', '520'].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setFeedAmount(amt)}
                    className={`flex-1 py-1.5 rounded-full text-[13px] font-semibold tabular-nums cursor-pointer ${
                      feedAmount === amt
                        ? 'bg-[#FF9F0A] text-white'
                        : 'bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#636366] dark:text-[#AEAEB2]'
                    }`}
                  >
                    ¥{amt}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[12px] text-[#86868B] mb-1">投喂金额（元）</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={feedAmount}
                  onChange={(e) => setFeedAmount(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[18px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF9F0A]/40"
                />
              </div>

              <div className="flex items-center gap-2">
                {members.map((m) => {
                  const active = m.id === feedMemberId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFeedMemberId(m.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl border text-[13px] font-medium cursor-pointer ${
                        active
                          ? 'border-[#FF9F0A] bg-[#FF9F0A]/12'
                          : 'border-black/[0.06] dark:border-white/[0.1]'
                      }`}
                    >
                      <PartnerSealAvatar variant={m.avatar_variant} accentColor={m.accent_color} size={22} />
                      <span>{m.nickname}</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={feedNote}
                onChange={(e) => setFeedNote(e.target.value)}
                placeholder="留言鼓励一句（例如：今天省下一杯奶茶钱）"
                className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[13px] focus:outline-none"
              />

              <button
                type="submit"
                disabled={feedingBusy}
                className="w-full h-11 rounded-2xl bg-[#FF9F0A] text-white text-[15px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {feedingBusy ? '投入罐中...' : '确认投喂小鱼干'}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
