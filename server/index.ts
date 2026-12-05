import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import {
  getSetting,
  hashPasscode,
  setSetting,
  signSessionToken,
  verifyPasscode,
  verifySessionToken,
} from './auth.ts';
import {
  type CategoryRow,
  createAtomicBackupFile,
  formatLocalDate,
  formatLocalMonth,
  getEffectiveBudgetCents,
  initDatabase,
  type MemberRow,
  seedSampleData,
  type TransactionRow,
  type WishContributionRow,
  type WishGoalRow,
} from './db.ts';

const db = initDatabase();

type AppVariables = {
  memberId: string;
};

const app = new Hono<{ Variables: AppVariables }>();

function getSessionSecret(): string {
  return getSetting(db, 'session_secret') || 'fallback-seal-secret';
}

function getLedgerName(): string {
  return getSetting(db, 'ledger_name') || '豹管家的双人账本';
}

function getMembers(): MemberRow[] {
  return db.prepare('SELECT id, nickname, avatar_variant, accent_color FROM members ORDER BY id ASC').all() as unknown as MemberRow[];
}

function getCategories(includeArchived = false): CategoryRow[] {
  const sql = includeArchived
    ? 'SELECT id, name, icon, color, type, sort_order, is_archived FROM categories ORDER BY type ASC, sort_order ASC'
    : 'SELECT id, name, icon, color, type, sort_order, is_archived FROM categories WHERE is_archived = 0 ORDER BY type ASC, sort_order ASC';
  return db.prepare(sql).all() as unknown as CategoryRow[];
}

function getWishGoalsWithContributions() {
  const goals = db
    .prepare(
      'SELECT id, title, icon, color, target_cents, saved_cents, target_date, is_completed, created_at FROM wish_goals ORDER BY is_completed ASC, created_at DESC',
    )
    .all() as unknown as WishGoalRow[];

  const contributions = db
    .prepare(
      'SELECT id, goal_id, member_id, amount_cents, note, occurred_on, created_at FROM wish_contributions ORDER BY occurred_on DESC, created_at DESC',
    )
    .all() as unknown as WishContributionRow[];

  const byGoal = new Map<string, WishContributionRow[]>();
  for (const c of contributions) {
    const list = byGoal.get(c.goal_id) ?? [];
    list.push(c);
    byGoal.set(c.goal_id, list);
  }

  return goals.map((g) => ({
    ...g,
    contributions: (byGoal.get(g.id) ?? []).slice(0, 12),
  }));
}

function isValidMonth(month: string): boolean {
  return /^\d{4}-\d{2}$/.test(month);
}

function isValidDate(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

// Public endpoints
app.get('/api/health', (c) => {
  return c.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/auth/info', (c) => {
  return c.json({
    ledgerName: getLedgerName(),
    members: getMembers(),
  });
});

app.post('/api/auth/login', async (c) => {
  let body: { passcode?: string; memberId?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: '请求格式不正确' }, 400);
  }

  const passcode = String(body.passcode ?? '').trim();
  const memberId = String(body.memberId ?? 'partner_1').trim();

  if (!passcode) {
    return c.json({ error: '请输入口令密码' }, 400);
  }

  const storedHash = getSetting(db, 'passcode_hash');
  if (!storedHash || !verifyPasscode(passcode, storedHash)) {
    return c.json({ error: '口令不对哦，再试一次吧' }, 401);
  }

  const member = db.prepare('SELECT id FROM members WHERE id = ?').get(memberId) as { id: string } | undefined;
  if (!member) {
    return c.json({ error: '未找到对应的海豹成员' }, 400);
  }

  const token = signSessionToken(member.id, getSessionSecret());
  return c.json({ token, memberId: member.id });
});

// Auth middleware for all protected /api/* routes
app.use('/api/*', async (c, next) => {
  if (
    c.req.path === '/api/health' ||
    c.req.path === '/api/auth/info' ||
    c.req.path === '/api/auth/login'
  ) {
    return next();
  }

  const authHeader = c.req.header('Authorization') || '';
  let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token && (c.req.path === '/api/export/csv' || c.req.path === '/api/export/db')) {
    token = c.req.query('token') || '';
  }

  const payload = token ? verifySessionToken(token, getSessionSecret()) : null;
  if (!payload) {
    return c.json({ error: '登录已失效，请重新输入口令' }, 401);
  }

  c.set('memberId', payload.memberId);
  await next();
});

app.get('/api/bootstrap', (c) => {
  const monthParam = c.req.query('month');
  const currentMonth = monthParam && isValidMonth(monthParam) ? monthParam : formatLocalMonth(new Date());
  const { budgetCents, defaultBudgetCents } = getEffectiveBudgetCents(db, currentMonth);

  const transactions = db
    .prepare(
      `SELECT id, type, amount_cents, category_id, member_id, note, occurred_on, created_at
       FROM transactions
       WHERE substr(occurred_on, 1, 7) = ?
       ORDER BY occurred_on DESC, created_at DESC`,
    )
    .all(currentMonth) as unknown as TransactionRow[];

  let expenseCents = 0;
  let incomeCents = 0;
  for (const tx of transactions) {
    if (tx.type === 'expense') expenseCents += tx.amount_cents;
    else incomeCents += tx.amount_cents;
  }

  return c.json({
    ledgerName: getLedgerName(),
    currentMonth,
    activeMemberId: c.get('memberId'),
    budgetCents,
    defaultBudgetCents,
    members: getMembers(),
    categories: getCategories(true),
    transactions,
    monthSummary: {
      expenseCents,
      incomeCents,
      txCount: transactions.length,
    },
    wishGoals: getWishGoalsWithContributions(),
  });
});

app.get('/api/transactions', (c) => {
  const month = c.req.query('month');
  const year = c.req.query('year');
  const q = (c.req.query('q') || '').trim();
  const categoryId = (c.req.query('categoryId') || '').trim();
  const memberId = (c.req.query('memberId') || '').trim();

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (month && isValidMonth(month)) {
    clauses.push('substr(occurred_on, 1, 7) = ?');
    params.push(month);
  } else if (year && /^\d{4}$/.test(year)) {
    clauses.push('substr(occurred_on, 1, 4) = ?');
    params.push(year);
  }

  if (categoryId) {
    clauses.push('category_id = ?');
    params.push(categoryId);
  }
  if (memberId) {
    clauses.push('member_id = ?');
    params.push(memberId);
  }
  if (q) {
    clauses.push('(note LIKE ? OR category_id IN (SELECT id FROM categories WHERE name LIKE ?))');
    params.push(`%${q}%`, `%${q}%`);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT id, type, amount_cents, category_id, member_id, note, occurred_on, created_at
       FROM transactions ${where}
       ORDER BY occurred_on DESC, created_at DESC`,
    )
    .all(...params) as unknown as TransactionRow[];

  return c.json({ transactions: rows });
});

app.post('/api/transactions', async (c) => {
  const body = (await c.req.json()) as {
    type?: string;
    amountCents?: number;
    categoryId?: string;
    memberId?: string;
    note?: string;
    occurredOn?: string;
  };

  const type = body.type === 'income' ? 'income' : 'expense';
  const amountCents = Math.round(Number(body.amountCents));
  const categoryId = String(body.categoryId ?? '').trim();
  const memberId = String(body.memberId ?? c.get('memberId')).trim();
  const note = String(body.note ?? '').trim().slice(0, 120);
  const occurredOn = body.occurredOn && isValidDate(body.occurredOn)
    ? body.occurredOn
    : formatLocalDate(new Date());

  if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 999_999_999) {
    return c.json({ error: '金额必须大于 0' }, 400);
  }

  const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!cat) return c.json({ error: '分类不存在' }, 400);

  const member = db.prepare('SELECT id FROM members WHERE id = ?').get(memberId);
  if (!member) return c.json({ error: '成员不存在' }, 400);

  const id = `tx_${crypto.randomUUID().slice(0, 12)}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT INTO transactions (id, type, amount_cents, category_id, member_id, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, type, amountCents, categoryId, memberId, note, occurredOn, createdAt);

  const created = db
    .prepare('SELECT id, type, amount_cents, category_id, member_id, note, occurred_on, created_at FROM transactions WHERE id = ?')
    .get(id) as unknown as TransactionRow;

  return c.json({ transaction: created }, 201);
});

app.put('/api/transactions/:id', async (c) => {
  const id = c.req.param('id');
  const existing = db.prepare('SELECT id FROM transactions WHERE id = ?').get(id);
  if (!existing) return c.json({ error: '账单不存在' }, 404);

  const body = (await c.req.json()) as {
    type?: string;
    amountCents?: number;
    categoryId?: string;
    memberId?: string;
    note?: string;
    occurredOn?: string;
  };

  const type = body.type === 'income' ? 'income' : 'expense';
  const amountCents = Math.round(Number(body.amountCents));
  const categoryId = String(body.categoryId ?? '').trim();
  const memberId = String(body.memberId ?? c.get('memberId')).trim();
  const note = String(body.note ?? '').trim().slice(0, 120);
  const occurredOn = body.occurredOn && isValidDate(body.occurredOn)
    ? body.occurredOn
    : formatLocalDate(new Date());

  if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 999_999_999) {
    return c.json({ error: '金额必须大于 0' }, 400);
  }

  db.prepare(
    `UPDATE transactions
     SET type = ?, amount_cents = ?, category_id = ?, member_id = ?, note = ?, occurred_on = ?
     WHERE id = ?`,
  ).run(type, amountCents, categoryId, memberId, note, occurredOn, id);

  const updated = db
    .prepare('SELECT id, type, amount_cents, category_id, member_id, note, occurred_on, created_at FROM transactions WHERE id = ?')
    .get(id) as unknown as TransactionRow;

  return c.json({ transaction: updated });
});

app.delete('/api/transactions/:id', (c) => {
  const id = c.req.param('id');
  const res = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (res.changes === 0) return c.json({ error: '账单不存在' }, 404);
  return c.json({ ok: true });
});

app.get('/api/stats', (c) => {
  const period = c.req.query('period') === 'year' ? 'year' : 'month';
  const now = new Date();
  const rawValue = c.req.query('value') || (period === 'year' ? String(now.getFullYear()) : formatLocalMonth(now));

  if (period === 'month' && !isValidMonth(rawValue)) {
    return c.json({ error: '月份格式无效' }, 400);
  }
  if (period === 'year' && !/^\d{4}$/.test(rawValue)) {
    return c.json({ error: '年份格式无效' }, 400);
  }

  const whereClause = period === 'month' ? 'substr(occurred_on, 1, 7) = ?' : 'substr(occurred_on, 1, 4) = ?';
  const rows = db
    .prepare(
      `SELECT id, type, amount_cents, category_id, member_id, note, occurred_on, created_at
       FROM transactions
       WHERE ${whereClause}
       ORDER BY occurred_on ASC`,
    )
    .all(rawValue) as unknown as TransactionRow[];

  const categories = getCategories(true);
  const catMap = new Map(categories.map((cat) => [cat.id, cat]));
  const members = getMembers();

  let expenseCents = 0;
  let incomeCents = 0;

  const expenseCatTotals = new Map<string, { cents: number; count: number }>();
  const incomeCatTotals = new Map<string, { cents: number; count: number }>();
  const memberStats = new Map<string, { expenseCents: number; incomeCents: number; count: number }>(
    members.map((m) => [m.id, { expenseCents: 0, incomeCents: 0, count: 0 }]),
  );

  // Build time series buckets
  const seriesMap = new Map<string, { label: string; expenseCents: number; incomeCents: number }>();
  if (period === 'month') {
    const [yr, mo] = rawValue.split('-').map(Number);
    const days = new Date(yr, mo, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const key = `${rawValue}-${String(d).padStart(2, '0')}`;
      seriesMap.set(key, { label: `${d}日`, expenseCents: 0, incomeCents: 0 });
    }
  } else {
    for (let m = 1; m <= 12; m++) {
      const key = `${rawValue}-${String(m).padStart(2, '0')}`;
      seriesMap.set(key, { label: `${m}月`, expenseCents: 0, incomeCents: 0 });
    }
  }

  for (const tx of rows) {
    const mEntry = memberStats.get(tx.member_id);
    if (mEntry) mEntry.count += 1;

    const bucketKey = period === 'month' ? tx.occurred_on : tx.occurred_on.slice(0, 7);
    const bucket = seriesMap.get(bucketKey);

    if (tx.type === 'expense') {
      expenseCents += tx.amount_cents;
      const cEntry = expenseCatTotals.get(tx.category_id) ?? { cents: 0, count: 0 };
      cEntry.cents += tx.amount_cents;
      cEntry.count += 1;
      expenseCatTotals.set(tx.category_id, cEntry);
      if (mEntry) mEntry.expenseCents += tx.amount_cents;
      if (bucket) bucket.expenseCents += tx.amount_cents;
    } else {
      incomeCents += tx.amount_cents;
      const cEntry = incomeCatTotals.get(tx.category_id) ?? { cents: 0, count: 0 };
      cEntry.cents += tx.amount_cents;
      cEntry.count += 1;
      incomeCatTotals.set(tx.category_id, cEntry);
      if (mEntry) mEntry.incomeCents += tx.amount_cents;
      if (bucket) bucket.incomeCents += tx.amount_cents;
    }
  }

  const buildCategoryRank = (map: Map<string, { cents: number; count: number }>, total: number) =>
    Array.from(map.entries())
      .map(([categoryId, data]) => {
        const cat = catMap.get(categoryId);
        return {
          categoryId,
          name: cat?.name ?? '其他',
          icon: cat?.icon ?? 'gift',
          color: cat?.color ?? '#8E8E93',
          amountCents: data.cents,
          count: data.count,
          percent: total > 0 ? Math.round((data.cents / total) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.amountCents - a.amountCents);

  return c.json({
    period,
    value: rawValue,
    totals: {
      expenseCents,
      incomeCents,
      txCount: rows.length,
    },
    expenseByCategory: buildCategoryRank(expenseCatTotals, expenseCents),
    incomeByCategory: buildCategoryRank(incomeCatTotals, incomeCents),
    series: Array.from(seriesMap.entries()).map(([key, item]) => ({ key, ...item })),
    byMember: members.map((m) => ({
      memberId: m.id,
      nickname: m.nickname,
      avatarVariant: m.avatar_variant,
      accentColor: m.accent_color,
      ...(memberStats.get(m.id) ?? { expenseCents: 0, incomeCents: 0, count: 0 }),
    })),
  });
});

app.put('/api/budget', async (c) => {
  const body = (await c.req.json()) as {
    month?: string;
    amountCents?: number;
    applyAsDefault?: boolean;
  };
  const month = body.month && isValidMonth(body.month) ? body.month : formatLocalMonth(new Date());
  const amountCents = Math.round(Number(body.amountCents));

  if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 999_999_999) {
    return c.json({ error: '预算金额必须大于 0' }, 400);
  }

  db.prepare(
    'INSERT INTO monthly_budgets (month, amount_cents) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET amount_cents = excluded.amount_cents',
  ).run(month, amountCents);

  if (body.applyAsDefault) {
    setSetting(db, 'default_monthly_budget_cents', String(amountCents));
  }

  return c.json(getEffectiveBudgetCents(db, month));
});

// Wish savings goals ("小鱼干心愿罐")
app.get('/api/wishes', (c) => {
  return c.json({ wishGoals: getWishGoalsWithContributions() });
});

app.post('/api/wishes', async (c) => {
  const body = (await c.req.json()) as {
    title?: string;
    icon?: string;
    color?: string;
    targetCents?: number;
    targetDate?: string | null;
  };

  const title = String(body.title ?? '').trim().slice(0, 40);
  const icon = String(body.icon ?? 'fish').trim() || 'fish';
  const color = String(body.color ?? '#007AFF').trim() || '#007AFF';
  const targetCents = Math.round(Number(body.targetCents));
  const targetDate = body.targetDate && isValidDate(body.targetDate) ? body.targetDate : null;

  if (!title) return c.json({ error: '请给心愿起个名字' }, 400);
  if (!Number.isFinite(targetCents) || targetCents <= 0) {
    return c.json({ error: '目标金额必须大于 0' }, 400);
  }

  const id = `wish_${crypto.randomUUID().slice(0, 10)}`;
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO wish_goals (id, title, icon, color, target_cents, saved_cents, target_date, is_completed, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?)',
  ).run(id, title, icon, color, targetCents, targetDate, createdAt);

  return c.json({ wishGoals: getWishGoalsWithContributions(), createdId: id }, 201);
});

app.put('/api/wishes/:id', async (c) => {
  const id = c.req.param('id');
  const existing = db.prepare('SELECT saved_cents FROM wish_goals WHERE id = ?').get(id) as
    | { saved_cents: number }
    | undefined;
  if (!existing) return c.json({ error: '心愿不存在' }, 404);

  const body = (await c.req.json()) as {
    title?: string;
    icon?: string;
    color?: string;
    targetCents?: number;
    targetDate?: string | null;
  };

  const title = String(body.title ?? '').trim().slice(0, 40);
  const icon = String(body.icon ?? 'fish').trim() || 'fish';
  const color = String(body.color ?? '#007AFF').trim() || '#007AFF';
  const targetCents = Math.round(Number(body.targetCents));
  const targetDate = body.targetDate && isValidDate(body.targetDate) ? body.targetDate : null;

  if (!title) return c.json({ error: '请给心愿起个名字' }, 400);
  if (!Number.isFinite(targetCents) || targetCents <= 0) {
    return c.json({ error: '目标金额必须大于 0' }, 400);
  }

  const isCompleted = existing.saved_cents >= targetCents ? 1 : 0;
  db.prepare(
    'UPDATE wish_goals SET title = ?, icon = ?, color = ?, target_cents = ?, target_date = ?, is_completed = ? WHERE id = ?',
  ).run(title, icon, color, targetCents, targetDate, isCompleted, id);

  return c.json({ wishGoals: getWishGoalsWithContributions() });
});

app.delete('/api/wishes/:id', (c) => {
  const id = c.req.param('id');
  const res = db.prepare('DELETE FROM wish_goals WHERE id = ?').run(id);
  if (res.changes === 0) return c.json({ error: '心愿不存在' }, 404);
  return c.json({ ok: true, wishGoals: getWishGoalsWithContributions() });
});

app.post('/api/wishes/:id/feed', async (c) => {
  const goalId = c.req.param('id');
  const goal = db.prepare('SELECT id, target_cents, saved_cents FROM wish_goals WHERE id = ?').get(goalId) as
    | { id: string; target_cents: number; saved_cents: number }
    | undefined;
  if (!goal) return c.json({ error: '心愿不存在' }, 404);

  const body = (await c.req.json()) as {
    memberId?: string;
    amountCents?: number;
    note?: string;
    occurredOn?: string;
  };

  const memberId = String(body.memberId ?? c.get('memberId')).trim();
  const amountCents = Math.round(Number(body.amountCents));
  const note = String(body.note ?? '').trim().slice(0, 80);
  const occurredOn = body.occurredOn && isValidDate(body.occurredOn)
    ? body.occurredOn
    : formatLocalDate(new Date());

  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return c.json({ error: '投喂金额必须大于 0' }, 400);
  }

  const member = db.prepare('SELECT id FROM members WHERE id = ?').get(memberId);
  if (!member) return c.json({ error: '成员不存在' }, 400);

  const contribId = `wc_${crypto.randomUUID().slice(0, 10)}`;
  const nowIso = new Date().toISOString();
  const newSaved = goal.saved_cents + amountCents;
  const isCompleted = newSaved >= goal.target_cents ? 1 : 0;

  db.exec('BEGIN');
  try {
    db.prepare(
      'INSERT INTO wish_contributions (id, goal_id, member_id, amount_cents, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(contribId, goalId, memberId, amountCents, note, occurredOn, nowIso);

    db.prepare('UPDATE wish_goals SET saved_cents = ?, is_completed = ? WHERE id = ?').run(
      newSaved,
      isCompleted,
      goalId,
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return c.json({
    wishGoals: getWishGoalsWithContributions(),
    justCompleted: isCompleted === 1 && goal.saved_cents < goal.target_cents,
  });
});

// Categories management
app.post('/api/categories', async (c) => {
  const body = (await c.req.json()) as {
    name?: string;
    icon?: string;
    color?: string;
    type?: string;
  };
  const name = String(body.name ?? '').trim().slice(0, 16);
  const icon = String(body.icon ?? 'tag').trim() || 'tag';
  const color = String(body.color ?? '#007AFF').trim() || '#007AFF';
  const type = body.type === 'income' ? 'income' : 'expense';

  if (!name) return c.json({ error: '请输入分类名称' }, 400);

  const maxSort = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories WHERE type = ?').get(type) as {
      m: number;
    }
  ).m;

  const id = `cat_${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    'INSERT INTO categories (id, name, icon, color, type, sort_order, is_archived) VALUES (?, ?, ?, ?, ?, ?, 0)',
  ).run(id, name, icon, color, type, maxSort + 1);

  return c.json({ categories: getCategories(true), createdId: id }, 201);
});

app.delete('/api/categories/:id', (c) => {
  const id = c.req.param('id');
  const used = (
    db.prepare('SELECT COUNT(*) AS cnt FROM transactions WHERE category_id = ?').get(id) as {
      cnt: number;
    }
  ).cnt;

  if (used > 0) {
    db.prepare('UPDATE categories SET is_archived = 1 WHERE id = ?').run(id);
  } else {
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  }
  return c.json({ categories: getCategories(true) });
});

// Settings & Profile
app.put('/api/settings/profile', async (c) => {
  const body = (await c.req.json()) as {
    ledgerName?: string;
    members?: Array<{
      id: string;
      nickname: string;
      avatar_variant: string;
      accent_color: string;
    }>;
  };

  if (typeof body.ledgerName === 'string' && body.ledgerName.trim()) {
    setSetting(db, 'ledger_name', body.ledgerName.trim().slice(0, 32));
  }

  if (Array.isArray(body.members)) {
    const updateMember = db.prepare(
      'UPDATE members SET nickname = ?, avatar_variant = ?, accent_color = ? WHERE id = ?',
    );
    for (const m of body.members) {
      if (!m.id || !m.nickname?.trim()) continue;
      updateMember.run(
        m.nickname.trim().slice(0, 12),
        m.avatar_variant || 'butler',
        m.accent_color || '#007AFF',
        m.id,
      );
    }
  }

  return c.json({
    ledgerName: getLedgerName(),
    members: getMembers(),
  });
});

app.put('/api/settings/passcode', async (c) => {
  const body = (await c.req.json()) as {
    currentPasscode?: string;
    newPasscode?: string;
  };
  const current = String(body.currentPasscode ?? '').trim();
  const next = String(body.newPasscode ?? '').trim();

  if (next.length < 4 || next.length > 24) {
    return c.json({ error: '新口令长度需在 4 到 24 位之间' }, 400);
  }

  const storedHash = getSetting(db, 'passcode_hash');
  if (!storedHash || !verifyPasscode(current, storedHash)) {
    return c.json({ error: '当前口令不正确' }, 400);
  }

  setSetting(db, 'passcode_hash', hashPasscode(next));
  setSetting(db, 'passcode_customized', '1');
  return c.json({ ok: true });
});

// Demo seed & reset
app.post('/api/demo/seed', async (c) => {
  let month: string | undefined;
  try {
    const body = (await c.req.json()) as { month?: string };
    month = body.month;
  } catch {
    month = undefined;
  }
  seedSampleData(db, month);
  return c.json({ ok: true });
});

app.post('/api/demo/reset', (c) => {
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM transactions; DELETE FROM wish_contributions; DELETE FROM wish_goals;');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return c.json({ ok: true });
});

// CSV & SQLite exports
app.get('/api/export/csv', () => {
  const rows = db
    .prepare(
      `SELECT t.occurred_on, t.type, c.name AS category_name, t.amount_cents, m.nickname AS member_name, t.note
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN members m ON t.member_id = m.id
       ORDER BY t.occurred_on DESC, t.created_at DESC`,
    )
    .all() as Array<{
    occurred_on: string;
    type: string;
    category_name: string;
    amount_cents: number;
    member_name: string;
    note: string;
  }>;

  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['\uFEFF日期,类型,分类,金额(元),记录人,备注'];
  for (const r of rows) {
    const typeLabel = r.type === 'income' ? '收入' : '支出';
    const amountYuan = (r.amount_cents / 100).toFixed(2);
    lines.push(
      [
        esc(r.occurred_on),
        esc(typeLabel),
        esc(r.category_name || '其他'),
        amountYuan,
        esc(r.member_name || ''),
        esc(r.note || ''),
      ].join(','),
    );
  }

  const filename = `seal-ledger-${formatLocalDate(new Date())}.csv`;
  return new Response(lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
});

app.get('/api/export/db', () => {
  const backupFile = createAtomicBackupFile(db);
  try {
    const buffer = fs.readFileSync(backupFile);
    const filename = `seal-ledger-${formatLocalDate(new Date())}.db`;
    return new Response(buffer, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } finally {
    try {
      fs.rmSync(path.dirname(backupFile), { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure
    }
  }
});

// Safe static SPA serving from dist/
const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const DIST_DIR = path.resolve(import.meta.dirname, '..', 'dist');

app.get('*', (c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'Not Found' }, 404);
  }

  if (!fs.existsSync(DIST_DIR)) {
    return c.text('Frontend build (dist/) not found. Run npm run build first.', 404);
  }

  const reqPath = c.req.path === '/' ? '/index.html' : c.req.path;
  const safePath = path.resolve(DIST_DIR, `.${reqPath}`);
  let targetFile = safePath;

  if (!safePath.startsWith(DIST_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    targetFile = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(targetFile).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const data = fs.readFileSync(targetFile);

  const cacheControl = targetFile.includes(`${path.sep}assets${path.sep}`)
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';

  return new Response(data, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
    },
  });
});

const port = Number.parseInt(process.env.PORT || '3000', 10);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Seal Ledger server listening on http://0.0.0.0:${info.port}`);
});
