export function formatYuan(cents: number, opts?: { showSign?: boolean; compact?: boolean }): string {
  const abs = Math.abs(cents);
  const yuan = abs / 100;
  let formatted: string;

  if (opts?.compact && abs >= 10000_00) {
    formatted = `${(yuan / 10000).toFixed(1)}万`;
  } else {
    const hasFraction = abs % 100 !== 0;
    formatted = yuan.toLocaleString('zh-CN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    });
  }

  const sign = cents < 0 ? '-' : opts?.showSign && cents > 0 ? '+' : '';
  return `${sign}¥${formatted}`;
}

export function formatYuanPlain(cents: number): string {
  const val = (cents / 100).toFixed(2);
  return val.endsWith('.00') ? val.slice(0, -3) : val;
}

export function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getCurrentMonthStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${y}年${m}月`;
}

export function formatDateGroupHeader(dateStr: string): string {
  const today = getTodayStr();
  const yesterday = getYesterdayStr();
  const [, m, d] = dateStr.split('-').map(Number);
  const [yr, mo, dy] = dateStr.split('-').map(Number);
  const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const week = weekNames[new Date(yr, mo - 1, dy).getDay()];

  if (dateStr === today) return `今天 · ${m}月${d}日`;
  if (dateStr === yesterday) return `昨天 · ${m}月${d}日`;
  return `${m}月${d}日 ${week}`;
}

export function getRemainingDaysInMonth(month: string): number {
  const today = new Date();
  const currentMonth = getCurrentMonthStr();
  const [yr, mo] = month.split('-').map(Number);
  const totalDays = new Date(yr, mo, 0).getDate();

  if (month === currentMonth) {
    return Math.max(1, totalDays - today.getDate() + 1);
  }
  if (month > currentMonth) {
    return totalDays;
  }
  return 0;
}

// Safely evaluate inline + and - expressions (e.g. "38+15.5-2") -> cents
export function evaluateAmountExprToCents(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, '');
  if (!cleaned) return null;
  if (!/^[0-9.+/-]+$/.test(cleaned)) return null;

  // Tokenize numbers and + / - operators (ignore trailing operator while typing)
  const normalized = cleaned.replace(/[+-]+$/, '');
  if (!normalized) return null;

  const tokens = normalized.match(/[+-]?[0-9]*\.?[0-9]+/g);
  if (!tokens) return null;

  let totalCents = 0;
  for (const tok of tokens) {
    const val = Number.parseFloat(tok);
    if (!Number.isFinite(val)) return null;
    totalCents += Math.round(val * 100);
  }
  return totalCents > 0 ? totalCents : null;
}
