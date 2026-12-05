import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { getSetting, hashPasscode, setSetting } from './auth.ts';

export interface MemberRow {
  id: string;
  nickname: string;
  avatar_variant: string;
  accent_color: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'expense' | 'income';
  sort_order: number;
  is_archived: number;
}

export interface TransactionRow {
  id: string;
  type: 'expense' | 'income';
  amount_cents: number;
  category_id: string;
  member_id: string;
  note: string;
  occurred_on: string;
  created_at: string;
}

export interface WishGoalRow {
  id: string;
  title: string;
  icon: string;
  color: string;
  target_cents: number;
  saved_cents: number;
  target_date: string | null;
  is_completed: number;
  created_at: string;
}

export interface WishContributionRow {
  id: string;
  goal_id: string;
  member_id: string;
  amount_cents: number;
  note: string;
  occurred_on: string;
  created_at: string;
}

const DEFAULT_CATEGORIES: Array<Omit<CategoryRow, 'is_archived'>> = [
  { id: 'cat_food', name: '餐饮美食', icon: 'utensils', color: '#FF9F0A', type: 'expense', sort_order: 1 },
  { id: 'cat_coffee', name: '咖啡奶茶', icon: 'coffee', color: '#AF52DE', type: 'expense', sort_order: 2 },
  { id: 'cat_groceries', name: '超市日用', icon: 'shopping-bag', color: '#34C759', type: 'expense', sort_order: 3 },
  { id: 'cat_home', name: '居住水电', icon: 'home', color: '#007AFF', type: 'expense', sort_order: 4 },
  { id: 'cat_transport', name: '交通出行', icon: 'car', color: '#5AC8FA', type: 'expense', sort_order: 5 },
  { id: 'cat_fun', name: '休闲娱乐', icon: 'film', color: '#FF2D55', type: 'expense', sort_order: 6 },
  { id: 'cat_beauty', name: '服饰美护', icon: 'shirt', color: '#FF6482', type: 'expense', sort_order: 7 },
  { id: 'cat_travel', name: '旅行度假', icon: 'plane', color: '#32ADE6', type: 'expense', sort_order: 8 },
  { id: 'cat_health', name: '医疗健康', icon: 'heart-pulse', color: '#FF3B30', type: 'expense', sort_order: 9 },
  { id: 'cat_gift', name: '礼物其他', icon: 'gift', color: '#5856D6', type: 'expense', sort_order: 10 },
  { id: 'cat_salary', name: '工资薪水', icon: 'wallet', color: '#34C759', type: 'income', sort_order: 1 },
  { id: 'cat_bonus', name: '奖金副业', icon: 'sparkles', color: '#007AFF', type: 'income', sort_order: 2 },
  { id: 'cat_redpacket', name: '红包礼金', icon: 'gift', color: '#FF3B30', type: 'income', sort_order: 3 },
  { id: 'cat_income_other', name: '其他收入', icon: 'coins', color: '#FF9F0A', type: 'income', sort_order: 4 },
];

export function resolveDbPath(): string {
  return process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.resolve(process.cwd(), 'data', 'seal-ledger.db');
}

export function initDatabase(): DatabaseSync {
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monthly_budgets (
      month TEXT PRIMARY KEY,
      amount_cents INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      nickname TEXT NOT NULL,
      avatar_variant TEXT NOT NULL,
      accent_color TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('expense', 'income')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK(type IN ('expense', 'income')),
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      category_id TEXT NOT NULL REFERENCES categories(id),
      member_id TEXT NOT NULL REFERENCES members(id),
      note TEXT NOT NULL DEFAULT '',
      occurred_on TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_occurred_on
      ON transactions(occurred_on DESC, created_at DESC);

    CREATE TABLE IF NOT EXISTS wish_goals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      target_cents INTEGER NOT NULL CHECK(target_cents > 0),
      saved_cents INTEGER NOT NULL DEFAULT 0,
      target_date TEXT,
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wish_contributions (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES wish_goals(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id),
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      note TEXT NOT NULL DEFAULT '',
      occurred_on TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  seedDefaults(db);
  return db;
}

function seedDefaults(db: DatabaseSync): void {
  if (!getSetting(db, 'ledger_name')) {
    setSetting(db, 'ledger_name', '豹管家的双人账本');
  }
  if (!getSetting(db, 'default_monthly_budget_cents')) {
    setSetting(db, 'default_monthly_budget_cents', '500000');
  }
  if (!getSetting(db, 'session_secret')) {
    setSetting(db, 'session_secret', crypto.randomBytes(32).toString('hex'));
  }

  const envPasscode = process.env.LEDGER_PASSCODE?.trim();
  const existingHash = getSetting(db, 'passcode_hash');
  const customized = getSetting(db, 'passcode_customized') === '1';

  if (!existingHash) {
    setSetting(db, 'passcode_hash', hashPasscode(envPasscode || '5200'));
  } else if (envPasscode && !customized) {
    setSetting(db, 'passcode_hash', hashPasscode(envPasscode));
  }

  const memberCount = (db.prepare('SELECT COUNT(*) AS cnt FROM members').get() as { cnt: number }).cnt;
  if (memberCount === 0) {
    const insertMember = db.prepare(
      'INSERT INTO members (id, nickname, avatar_variant, accent_color) VALUES (?, ?, ?, ?)',
    );
    insertMember.run('partner_1', '大豹', 'butler', '#007AFF');
    insertMember.run('partner_2', '小豹', 'beret', '#FF9F0A');
  }

  const catCount = (db.prepare('SELECT COUNT(*) AS cnt FROM categories').get() as { cnt: number }).cnt;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (id, name, icon, color, type, sort_order, is_archived) VALUES (?, ?, ?, ?, ?, ?, 0)',
    );
    for (const c of DEFAULT_CATEGORIES) {
      insertCat.run(c.id, c.name, c.icon, c.color, c.type, c.sort_order);
    }
  }
}

export function getEffectiveBudgetCents(db: DatabaseSync, month: string): {
  budgetCents: number;
  defaultBudgetCents: number;
} {
  const defaultBudgetCents = Number.parseInt(
    getSetting(db, 'default_monthly_budget_cents') || '500000',
    10,
  );
  const override = db
    .prepare('SELECT amount_cents FROM monthly_budgets WHERE month = ?')
    .get(month) as { amount_cents: number } | undefined;

  return {
    budgetCents: override ? override.amount_cents : defaultBudgetCents,
    defaultBudgetCents,
  };
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function seedSampleData(db: DatabaseSync, targetMonth?: string): void {
  const now = new Date();
  const month = targetMonth && /^\d{4}-\d{2}$/.test(targetMonth) ? targetMonth : formatLocalMonth(now);
  const [yr, mo] = month.split('-').map(Number);
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const maxDay = month === formatLocalMonth(now) ? Math.min(now.getDate(), daysInMonth) : daysInMonth;

  const dayStr = (d: number) => {
    const clamped = Math.max(1, Math.min(d, maxDay));
    return `${month}-${String(clamped).padStart(2, '0')}`;
  };

  const insertTx = db.prepare(
    'INSERT INTO transactions (id, type, amount_cents, category_id, member_id, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );

  const samples: Array<{
    type: 'expense' | 'income';
    amount: number;
    cat: string;
    member: string;
    note: string;
    day: number;
  }> = [
    { type: 'expense', amount: 16800, cat: 'cat_food', member: 'partner_1', note: '周末日料小酌', day: maxDay },
    { type: 'expense', amount: 3400, cat: 'cat_coffee', member: 'partner_2', note: '海盐生椰拿铁两杯', day: maxDay },
    { type: 'expense', amount: 12850, cat: 'cat_groceries', member: 'partner_2', note: '超市采购水果和牛奶', day: Math.max(1, maxDay - 1) },
    { type: 'expense', amount: 4200, cat: 'cat_transport', member: 'partner_1', note: '打车回家', day: Math.max(1, maxDay - 1) },
    { type: 'expense', amount: 8900, cat: 'cat_fun', member: 'partner_1', note: '两张IMAX电影票', day: Math.max(1, maxDay - 2) },
    { type: 'expense', amount: 45800, cat: 'cat_home', member: 'partner_2', note: '本月水电燃气物业费', day: Math.max(1, maxDay - 3) },
    { type: 'expense', amount: 23500, cat: 'cat_beauty', member: 'partner_2', note: '秋冬软乎乎针织围巾', day: Math.max(1, maxDay - 4) },
    { type: 'expense', amount: 7600, cat: 'cat_food', member: 'partner_1', note: '夜宵烧烤小串', day: Math.max(1, maxDay - 5) },
    { type: 'income', amount: 80000, cat: 'cat_bonus', member: 'partner_1', note: '副业设计小项目尾款', day: Math.max(1, maxDay - 3) },
  ];

  const baseIso = now.toISOString();
  db.exec('BEGIN');
  try {
    for (const s of samples) {
      insertTx.run(
        `tx_${crypto.randomUUID().slice(0, 12)}`,
        s.type,
        s.amount,
        s.cat,
        s.member,
        s.note,
        dayStr(s.day),
        baseIso,
      );
    }

    const existingWishes = (db.prepare('SELECT COUNT(*) AS cnt FROM wish_goals').get() as { cnt: number }).cnt;
    if (existingWishes === 0) {
      const wish1Id = `wish_${crypto.randomUUID().slice(0, 10)}`;
      const wish2Id = `wish_${crypto.randomUUID().slice(0, 10)}`;
      const insertWish = db.prepare(
        'INSERT INTO wish_goals (id, title, icon, color, target_cents, saved_cents, target_date, is_completed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)',
      );
      insertWish.run(wish1Id, '北海道看雪小基金', 'plane', '#32ADE6', 800000, 320000, `${yr + 1}-01-15`, baseIso);
      insertWish.run(wish2Id, '咖啡机升级心愿', 'coffee', '#FF9F0A', 300000, 185000, null, baseIso);

      const insertContrib = db.prepare(
        'INSERT INTO wish_contributions (id, goal_id, member_id, amount_cents, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      insertContrib.run(`wc_${crypto.randomUUID().slice(0, 10)}`, wish1Id, 'partner_1', 200000, '第一波小鱼干入罐', dayStr(Math.max(1, maxDay - 4)), baseIso);
      insertContrib.run(`wc_${crypto.randomUUID().slice(0, 10)}`, wish1Id, 'partner_2', 120000, '奶茶省下的钱！', dayStr(Math.max(1, maxDay - 2)), baseIso);
      insertContrib.run(`wc_${crypto.randomUUID().slice(0, 10)}`, wish2Id, 'partner_2', 100000, '发奖金啦投喂一条', dayStr(Math.max(1, maxDay - 3)), baseIso);
      insertContrib.run(`wc_${crypto.randomUUID().slice(0, 10)}`, wish2Id, 'partner_1', 85000, '周末接单外快', dayStr(maxDay), baseIso);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createAtomicBackupFile(db: DatabaseSync): string {
  const tempDir = fs.mkdtempSync(path.join(path.dirname(resolveDbPath()), 'backup-'));
  const backupFile = path.join(tempDir, 'seal-ledger-backup.db');
  const escaped = backupFile.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}'`);
  return backupFile;
}
