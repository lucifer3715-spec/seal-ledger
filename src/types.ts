export type TransactionType = 'expense' | 'income';

export type AvatarVariant = 'butler' | 'beret' | 'glasses' | 'scarf';

export type ThemeMode = 'system' | 'light' | 'dark';

export type SealMood = 'chill' | 'attentive' | 'sweating' | 'overbudget' | 'happy';

export interface Member {
  id: string;
  nickname: string;
  avatar_variant: AvatarVariant;
  accent_color: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
  sort_order: number;
  is_archived: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount_cents: number;
  category_id: string;
  member_id: string;
  note: string;
  occurred_on: string;
  created_at: string;
}

export interface WishContribution {
  id: string;
  goal_id: string;
  member_id: string;
  amount_cents: number;
  note: string;
  occurred_on: string;
  created_at: string;
}

export interface WishGoal {
  id: string;
  title: string;
  icon: string;
  color: string;
  target_cents: number;
  saved_cents: number;
  target_date: string | null;
  is_completed: number;
  created_at: string;
  contributions: WishContribution[];
}

export interface BootstrapData {
  ledgerName: string;
  currentMonth: string;
  activeMemberId: string;
  budgetCents: number;
  defaultBudgetCents: number;
  members: Member[];
  categories: Category[];
  transactions: Transaction[];
  monthSummary: {
    expenseCents: number;
    incomeCents: number;
    txCount: number;
  };
  wishGoals: WishGoal[];
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amountCents: number;
  count: number;
  percent: number;
}

export interface StatsSeriesPoint {
  key: string;
  label: string;
  expenseCents: number;
  incomeCents: number;
}

export interface MemberStatItem {
  memberId: string;
  nickname: string;
  avatarVariant: AvatarVariant;
  accentColor: string;
  expenseCents: number;
  incomeCents: number;
  count: number;
}

export interface StatsResponse {
  period: 'month' | 'year';
  value: string;
  totals: {
    expenseCents: number;
    incomeCents: number;
    txCount: number;
  };
  expenseByCategory: CategoryBreakdownItem[];
  incomeByCategory: CategoryBreakdownItem[];
  series: StatsSeriesPoint[];
  byMember: MemberStatItem[];
}
