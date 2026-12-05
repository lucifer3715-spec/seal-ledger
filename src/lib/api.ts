import type {
  BootstrapData,
  Category,
  Member,
  StatsResponse,
  Transaction,
  TransactionType,
  WishGoal,
} from '../types';

const TOKEN_KEY = 'seal_ledger_token';
const MEMBER_KEY = 'seal_ledger_member_id';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredSession(token: string, memberId: string): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(MEMBER_KEY, memberId);
}

export function clearStoredSession(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function getStoredMemberId(): string {
  return localStorage.getItem(MEMBER_KEY) || 'partner_1';
}

export function setStoredMemberId(memberId: string): void {
  localStorage.setItem(MEMBER_KEY, memberId);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}, withAuth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (withAuth) {
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    if (withAuth && res.status === 401) {
      clearStoredSession();
      window.dispatchEvent(new Event('seal:unauthorized'));
    }
    throw new ApiError(res.status, String(json.error || `请求失败 (${res.status})`));
  }
  return json as T;
}

export const api = {
  getAuthInfo: () =>
    request<{ ledgerName: string; members: Member[] }>('/api/auth/info', {}, false),

  login: (passcode: string, memberId: string) =>
    request<{ token: string; memberId: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ passcode, memberId }) },
      false,
    ),

  bootstrap: (month: string) =>
    request<BootstrapData>(`/api/bootstrap?month=${encodeURIComponent(month)}`),

  createTransaction: (payload: {
    type: TransactionType;
    amountCents: number;
    categoryId: string;
    memberId: string;
    note: string;
    occurredOn: string;
  }) =>
    request<{ transaction: Transaction }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTransaction: (
    id: string,
    payload: {
      type: TransactionType;
      amountCents: number;
      categoryId: string;
      memberId: string;
      note: string;
      occurredOn: string;
    },
  ) =>
    request<{ transaction: Transaction }>(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (id: string) =>
    request<{ ok: boolean }>(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getStats: (period: 'month' | 'year', value: string) =>
    request<StatsResponse>(
      `/api/stats?period=${encodeURIComponent(period)}&value=${encodeURIComponent(value)}`,
    ),

  updateBudget: (month: string, amountCents: number, applyAsDefault: boolean) =>
    request<{ budgetCents: number; defaultBudgetCents: number }>('/api/budget', {
      method: 'PUT',
      body: JSON.stringify({ month, amountCents, applyAsDefault }),
    }),

  createWish: (payload: {
    title: string;
    icon: string;
    color: string;
    targetCents: number;
    targetDate: string | null;
  }) =>
    request<{ wishGoals: WishGoal[] }>('/api/wishes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateWish: (
    id: string,
    payload: {
      title: string;
      icon: string;
      color: string;
      targetCents: number;
      targetDate: string | null;
    },
  ) =>
    request<{ wishGoals: WishGoal[] }>(`/api/wishes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteWish: (id: string) =>
    request<{ wishGoals: WishGoal[] }>(`/api/wishes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  feedWish: (
    id: string,
    payload: {
      memberId: string;
      amountCents: number;
      note: string;
      occurredOn: string;
    },
  ) =>
    request<{ wishGoals: WishGoal[]; justCompleted: boolean }>(
      `/api/wishes/${encodeURIComponent(id)}/feed`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  createCategory: (payload: {
    name: string;
    icon: string;
    color: string;
    type: TransactionType;
  }) =>
    request<{ categories: Category[] }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string) =>
    request<{ categories: Category[] }>(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  updateProfile: (payload: { ledgerName: string; members: Member[] }) =>
    request<{ ledgerName: string; members: Member[] }>('/api/settings/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePasscode: (currentPasscode: string, newPasscode: string) =>
    request<{ ok: boolean }>('/api/settings/passcode', {
      method: 'PUT',
      body: JSON.stringify({ currentPasscode, newPasscode }),
    }),

  seedDemo: (month: string) =>
    request<{ ok: boolean }>('/api/demo/seed', {
      method: 'POST',
      body: JSON.stringify({ month }),
    }),

  resetDemo: () => request<{ ok: boolean }>('/api/demo/reset', { method: 'POST' }),

  exportDownloadUrl: (kind: 'csv' | 'db') => {
    const token = getStoredToken() || '';
    return `/api/export/${kind}?token=${encodeURIComponent(token)}`;
  },
};
