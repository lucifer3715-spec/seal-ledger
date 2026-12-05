import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { StatsResponse } from '../types';
import { api } from '../lib/api';
import { formatMonthLabel, formatYuan, shiftMonth } from '../lib/format';
import { CategoryIcon } from '../lib/icons';
import { PartnerSealAvatar } from './PartnerSealAvatar';
import { RoseChart } from './RoseChart';
import { SealMascot } from './SealMascot';

export function StatsView({
  defaultMonth,
  refreshKey,
}: {
  defaultMonth: string;
  refreshKey: number;
}) {
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [monthValue, setMonthValue] = useState(defaultMonth);
  const [yearValue, setYearValue] = useState(() => defaultMonth.slice(0, 4));
  const [chartType, setChartType] = useState<'expense' | 'income'>('expense');
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setMonthValue(defaultMonth);
    setYearValue(defaultMonth.slice(0, 4));
  }, [defaultMonth]);

  const activeValue = period === 'month' ? monthValue : yearValue;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getStats(period, activeValue)
      .then((res) => {
        if (!cancelled) {
          setStats(res);
          setSelectedCatId(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '无法连接记账服务');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period, activeValue, refreshKey, retryCount]);

  const categories = useMemo(() => {
    if (!stats) return [];
    return chartType === 'expense' ? stats.expenseByCategory : stats.incomeByCategory;
  }, [stats, chartType]);

  const activeTotalCents =
    chartType === 'expense' ? stats?.totals.expenseCents ?? 0 : stats?.totals.incomeCents ?? 0;

  // Bar chart max value
  const maxBarCents = useMemo(() => {
    if (!stats) return 1;
    let m = 0;
    for (const s of stats.series) {
      const v = chartType === 'expense' ? s.expenseCents : s.incomeCents;
      if (v > m) m = v;
    }
    return m || 1;
  }, [stats, chartType]);

  const stepValue = (delta: number) => {
    if (period === 'month') {
      setMonthValue((m) => shiftMonth(m, delta));
    } else {
      setYearValue((y) => String(Number(y) + delta));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Period Toggle */}
      <div className="flex items-center justify-between pt-1 gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stepValue(-1)}
            aria-label="上一周期"
            className="w-7 h-7 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.1] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h1 className="text-[20px] font-bold tracking-tight tabular-nums px-1">
            {period === 'month' ? formatMonthLabel(monthValue) : `${yearValue}年`}
          </h1>
          <button
            type="button"
            onClick={() => stepValue(1)}
            aria-label="下一周期"
            className="w-7 h-7 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.1] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="inline-flex p-1 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08]">
          {(['month', 'year'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                period === p
                  ? 'bg-[#007AFF] text-white'
                  : 'text-[#636366] dark:text-[#AEAEB2]'
              }`}
            >
              {p === 'month' ? '月报' : '年报'}
            </button>
          ))}
        </div>
      </div>

      {/* Expense / Income Summary Pills */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setChartType('expense')}
          className={`apple-card rounded-[24px] p-4 text-left transition-all cursor-pointer ${
            chartType === 'expense' ? 'ring-2 ring-[#007AFF]' : 'opacity-80'
          }`}
        >
          <div className="text-[12px] text-[#86868B]">共同支出</div>
          <div className="mt-1 text-[22px] font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {formatYuan(stats?.totals.expenseCents ?? 0)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setChartType('income')}
          className={`apple-card rounded-[24px] p-4 text-left transition-all cursor-pointer ${
            chartType === 'income' ? 'ring-2 ring-[#34C759]' : 'opacity-80'
          }`}
        >
          <div className="text-[12px] text-[#86868B]">共同收入</div>
          <div className="mt-1 text-[22px] font-bold tabular-nums text-[#34C759]">
            {formatYuan(stats?.totals.incomeCents ?? 0)}
          </div>
        </button>
      </div>

      {/* Donut & Category Breakdown Card */}
      <div className="apple-card rounded-[28px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold">
            {chartType === 'expense' ? '支出构成' : '收入构成'}
          </h2>
          <span className="text-[12px] text-[#86868B] tabular-nums">
            {loading ? '更新中...' : `共 ${stats?.totals.txCount ?? 0} 笔`}
          </span>
        </div>

        {error ? (
          <div className="py-8 flex flex-col items-center text-center">
            <SealMascot mood="sweating" size={88} />
            <p className="mt-2 text-[13px] font-medium text-[#FF3B30]">
              加载统计失败：{error}（请确认服务端正在运行）
            </p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#007AFF] text-white text-[13px] font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>重试</span>
            </button>
          </div>
        ) : loading && !stats ? (
          <div className="py-8 flex flex-col items-center text-center">
            <SealMascot mood="chill" size={88} />
            <p className="mt-2 text-[13px] text-[#86868B]">正在汇总统计图表...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="py-8 flex flex-col items-center text-center">
            <SealMascot mood="chill" size={88} />
            <p className="mt-2 text-[13px] text-[#86868B]">
              当前周期暂无{chartType === 'expense' ? '支出' : '收入'}记录
            </p>
          </div>
        ) : (
          <>
            {/* Interactive Nightingale Rose Chart */}
            <RoseChart
              items={categories}
              totalCents={activeTotalCents}
              selectedId={selectedCatId}
              onSelect={setSelectedCatId}
            />

            {/* Category Ranking List */}
            <div className="mt-5 space-y-3">
              {categories.map((cat) => {
                const isSelected = selectedCatId === cat.categoryId;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() =>
                      setSelectedCatId((cur) => (cur === cat.categoryId ? null : cat.categoryId))
                    }
                    className={`w-full text-left p-2 rounded-2xl transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#007AFF]/[0.07]' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[14px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${cat.color}1C` }}
                        >
                          <CategoryIcon name={cat.icon} className="w-4 h-4" color={cat.color} />
                        </div>
                        <span className="font-medium truncate">{cat.name}</span>
                        <span className="text-[11px] text-[#86868B] tabular-nums">
                          {cat.count}笔 · {cat.percent}%
                        </span>
                      </div>
                      <span className="font-semibold tabular-nums shrink-0">
                        {formatYuan(cat.amountCents)}
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(cat.percent, 2)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Daily / Monthly Trend Bar Chart */}
      {stats && stats.series.length > 0 && (
        <div className="apple-card rounded-[28px] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[16px] font-semibold">
              {period === 'month' ? '每日消费走势' : '各月花销对比'}
            </h2>
            <span className="text-[11px] text-[#86868B]">
              {chartType === 'expense' ? '支出' : '收入'}
            </span>
          </div>

          <div className="h-32 flex items-end gap-1 pt-4">
            {stats.series.map((pt, idx) => {
              const val = chartType === 'expense' ? pt.expenseCents : pt.incomeCents;
              const hPct = val > 0 ? Math.max(8, Math.round((val / maxBarCents) * 100)) : 4;
              const showLabel =
                period === 'year' || idx === 0 || idx === stats.series.length - 1 || (idx + 1) % 5 === 0;
              return (
                <div
                  key={pt.key}
                  title={`${pt.label}: ${formatYuan(val)}`}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[14px] rounded-full transition-all duration-300 ${
                        val > 0
                          ? chartType === 'expense'
                            ? 'bg-[#007AFF]'
                            : 'bg-[#34C759]'
                          : 'bg-black/[0.06] dark:bg-white/[0.08]'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-[#86868B] tabular-nums h-3">
                    {showLabel ? pt.label.replace('日', '') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Warm Dual-Partner Participation Card (purely shared story, NO debt) */}
      {stats && (
        <div className="apple-card rounded-[28px] p-5">
          <h2 className="text-[16px] font-semibold">共同生活点滴</h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            纯共同账本模式 · 只记录一起花掉的小幸福，不算谁欠谁
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {stats.byMember.map((m) => (
              <div
                key={m.memberId}
                className="p-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/80 flex flex-col gap-2"
              >
                <div className="flex items-center gap-2">
                  <PartnerSealAvatar
                    variant={m.avatarVariant}
                    accentColor={m.accentColor}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold truncate">{m.nickname}</div>
                    <div className="text-[11px] text-[#86868B] tabular-nums">
                      记了 {m.count} 笔
                    </div>
                  </div>
                </div>
                <div className="text-[15px] font-bold tabular-nums">
                  {formatYuan(chartType === 'expense' ? m.expenseCents : m.incomeCents)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
