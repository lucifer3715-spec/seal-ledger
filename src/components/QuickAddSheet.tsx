import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Check, Delete, Trash2, X } from 'lucide-react';
import type { Category, Member, Transaction, TransactionType } from '../types';
import {
  evaluateAmountExprToCents,
  formatYuan,
  formatYuanPlain,
  getTodayStr,
  getYesterdayStr,
} from '../lib/format';
import { CategoryIcon } from '../lib/icons';
import { PartnerSealAvatar } from './PartnerSealAvatar';

export function QuickAddSheet({
  open,
  editingTx,
  categories,
  members,
  defaultMemberId,
  onClose,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  editingTx: Transaction | null;
  categories: Category[];
  members: Member[];
  defaultMemberId: string;
  onClose: () => void;
  onSubmit: (payload: {
    id?: string;
    type: TransactionType;
    amountCents: number;
    categoryId: string;
    memberId: string;
    note: string;
    occurredOn: string;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>('expense');
  const [expr, setExpr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [memberId, setMemberId] = useState(defaultMemberId);
  const [note, setNote] = useState('');
  const [occurredOn, setOccurredOn] = useState(getTodayStr());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === type && c.is_archived === 0),
    [categories, type],
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTx) {
      setType(editingTx.type);
      setExpr(formatYuanPlain(editingTx.amount_cents));
      setCategoryId(editingTx.category_id);
      setMemberId(editingTx.member_id);
      setNote(editingTx.note);
      setOccurredOn(editingTx.occurred_on);
    } else {
      setType('expense');
      setExpr('');
      const firstExpense = categories.find((c) => c.type === 'expense' && c.is_archived === 0);
      setCategoryId(firstExpense?.id || '');
      setMemberId(defaultMemberId);
      setNote('');
      setOccurredOn(getTodayStr());
    }
  }, [open, editingTx, categories, defaultMemberId]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType && c.is_archived === 0);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id || '');
    }
  };

  const evaluatedCents = useMemo(() => evaluateAmountExprToCents(expr), [expr]);
  const hasOperator = /[+-]/.test(expr.slice(1));

  const appendKey = (key: string) => {
    setError(null);
    if (key === 'AC') {
      setExpr('');
      return;
    }
    if (key === 'BACK') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '+' || key === '-') {
      if (!expr) return;
      if (/[+-]$/.test(expr)) {
        setExpr((prev) => prev.slice(0, -1) + key);
      } else {
        setExpr((prev) => prev + key);
      }
      return;
    }
    if (key === '.') {
      const lastSeg = expr.split(/[+-]/).pop() ?? '';
      if (lastSeg.includes('.')) return;
      setExpr((prev) => (lastSeg === '' ? `${prev}0.` : `${prev}.`));
      return;
    }
    // Digit 0-9: limit to 2 decimal places per segment
    const lastSeg = expr.split(/[+-]/).pop() ?? '';
    const dotIdx = lastSeg.indexOf('.');
    if (dotIdx !== -1 && lastSeg.length - dotIdx > 2) return;
    if (lastSeg === '0' && key === '0') return;
    if (expr.length >= 24) return;
    setExpr((prev) => prev + key);
  };

  const handleEquals = () => {
    if (evaluatedCents) {
      setExpr(formatYuanPlain(evaluatedCents));
    }
  };

  const handleSave = async () => {
    if (!evaluatedCents) {
      setError('请先输入金额');
      return;
    }
    if (!categoryId) {
      setError('请选择一个分类');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        id: editingTx?.id,
        type,
        amountCents: evaluatedCents,
        categoryId,
        memberId,
        note: note.trim(),
        occurredOn,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTx || !onDelete || saving) return;
    setSaving(true);
    try {
      await onDelete(editingTx.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setSaving(false);
    }
  };

  const today = getTodayStr();
  const yesterday = getYesterdayStr();

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative w-full max-w-[460px] max-h-[92dvh] overflow-y-auto no-scrollbar rounded-t-[30px] sm:rounded-[30px] bg-white dark:bg-[#1C1C1E] shadow-2xl border border-black/[0.06] dark:border-white/[0.1] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            {/* Drag handle */}
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-3 sm:hidden" />

            {/* Top bar: Type segmented control + Close/Delete */}
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                {(['expense', 'income'] as const).map((item) => {
                  const active = type === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleTypeSwitch(item)}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#3A3A3C] text-[#1D1D1F] dark:text-white shadow-xs'
                          : 'text-[#86868B]'
                      }`}
                    >
                      {item === 'expense' ? '支出' : '收入'}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {editingTx && onDelete && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    aria-label="删除这笔"
                    className="w-8 h-8 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] flex items-center justify-center hover:bg-[#FF3B30]/20 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭"
                  className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#636366] dark:text-[#AEAEB2] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Amount Display + Direct Keyboard input */}
            <div className="mt-3 px-4 py-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/80 flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1 min-w-0 flex-1">
                <span
                  className={`text-[22px] font-semibold ${
                    type === 'income' ? 'text-[#34C759]' : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                  }`}
                >
                  ¥
                </span>
                <input
                  type="text"
                  inputMode="none"
                  value={expr}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.+-]/g, '');
                    setExpr(v);
                  }}
                  placeholder="0"
                  aria-label="金额"
                  className="w-full bg-transparent text-[32px] font-bold tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#C7C7CC] dark:placeholder:text-[#48484A] focus:outline-none"
                />
              </div>

              {hasOperator && evaluatedCents && (
                <span className="shrink-0 text-[13px] font-semibold tabular-nums px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF]">
                  = {formatYuan(evaluatedCents)}
                </span>
              )}
            </div>

            {/* Category Grid */}
            <div className="mt-3.5 grid grid-cols-5 gap-2">
              {visibleCategories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center gap-1 py-2 px-1 rounded-2xl transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 ring-1.5 ring-[#007AFF]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center transition-transform"
                      style={{
                        backgroundColor: selected ? cat.color : `${cat.color}1C`,
                      }}
                    >
                      <CategoryIcon
                        name={cat.icon}
                        className="w-4.5 h-4.5"
                        color={selected ? '#FFFFFF' : cat.color}
                      />
                    </div>
                    <span
                      className={`text-[11px] truncate max-w-full ${
                        selected
                          ? 'font-semibold text-[#007AFF] dark:text-[#409CFF]'
                          : 'text-[#636366] dark:text-[#AEAEB2]'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Partner toggle + Date + Note */}
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {/* Who recorded/paid */}
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                  {members.map((m) => {
                    const active = m.id === memberId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMemberId(m.id)}
                        className={`flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-[#3A3A3C] text-[#1D1D1F] dark:text-white shadow-xs'
                            : 'text-[#86868B]'
                        }`}
                      >
                        <PartnerSealAvatar
                          variant={m.avatar_variant}
                          accentColor={m.accent_color}
                          size={20}
                        />
                        <span>{m.nickname}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Date quick picks */}
                <div className="inline-flex items-center gap-1">
                  {[
                    { label: '今天', val: today },
                    { label: '昨天', val: yesterday },
                  ].map((d) => (
                    <button
                      key={d.label}
                      type="button"
                      onClick={() => setOccurredOn(d.val)}
                      className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                        occurredOn === d.val
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#636366] dark:text-[#AEAEB2]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                  <label className="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[12px] text-[#636366] dark:text-[#AEAEB2] cursor-pointer">
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {occurredOn !== today && occurredOn !== yesterday ? occurredOn.slice(5) : '选日期'}
                    </span>
                    <input
                      type="date"
                      value={occurredOn}
                      onChange={(e) => e.target.value && setOccurredOn(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="写一句备注（例如：晚饭、拿铁、猫粮…）"
                maxLength={80}
                className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[14px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/35"
              />
            </div>

            {error && (
              <p className="mt-2 text-center text-[12px] font-medium text-[#FF3B30]">{error}</p>
            )}

            {/* Apple-style Calculator Numeric Keypad */}
            <div className="mt-3 grid grid-cols-4 gap-2">
              {['7', '8', '9'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => appendKey(k)}
                  className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[18px] font-medium tabular-nums cursor-pointer"
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={() => appendKey('BACK')}
                aria-label="退格"
                className="h-11 rounded-2xl bg-[#E8E8ED] dark:bg-[#3A3A3C] active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-4.5 h-4.5" />
              </button>

              {['4', '5', '6'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => appendKey(k)}
                  className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[18px] font-medium tabular-nums cursor-pointer"
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={() => appendKey('+')}
                className="h-11 rounded-2xl bg-[#007AFF]/12 text-[#007AFF] active:scale-95 transition-transform text-[20px] font-semibold cursor-pointer"
              >
                +
              </button>

              {['1', '2', '3'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => appendKey(k)}
                  className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[18px] font-medium tabular-nums cursor-pointer"
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={() => appendKey('-')}
                className="h-11 rounded-2xl bg-[#007AFF]/12 text-[#007AFF] active:scale-95 transition-transform text-[20px] font-semibold cursor-pointer"
              >
                -
              </button>

              <button
                type="button"
                onClick={() => appendKey('AC')}
                className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[14px] font-semibold text-[#86868B] cursor-pointer"
              >
                清空
              </button>
              <button
                type="button"
                onClick={() => appendKey('0')}
                className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[18px] font-medium tabular-nums cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => appendKey('.')}
                className="h-11 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[20px] font-bold cursor-pointer"
              >
                .
              </button>

              {hasOperator ? (
                <button
                  type="button"
                  onClick={handleEquals}
                  className="h-11 rounded-2xl bg-[#FF9F0A] text-white active:scale-95 transition-transform text-[18px] font-bold cursor-pointer"
                >
                  =
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !evaluatedCents}
                  className="h-11 rounded-2xl bg-[#007AFF] text-white active:scale-95 transition-all text-[15px] font-semibold flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{saving ? '保存中' : '完成'}</span>
                </button>
              )}
            </div>

            {hasOperator && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !evaluatedCents}
                className="mt-2.5 w-full h-11 rounded-2xl bg-[#007AFF] text-white text-[15px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{saving ? '保存中...' : `确认记入 ${evaluatedCents ? formatYuan(evaluatedCents) : ''}`}</span>
              </button>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
