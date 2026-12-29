import { api, apiGet } from './api'
import type {
  AnalyticsData, AppNotification, AuthUser, Budget, CalendarEvent,
  DashboardData, Expense, FinanceAccount, FinanceAnalytics, FinanceSummary,
  Goal, GoalStats, Income, Note, NoteFolder, RoutineStats, RoutineSummary,
  SearchResponse, SearchType, Task, TaskCategory, TaskStats, Transaction, UserProfile, UserSetting,
} from '../types'

function unwrap<T>(promise: Promise<{ data: T }>): Promise<T> {
  return promise.then((r) => r.data)
}
function params(obj: Record<string, string | number | undefined | null>) {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== null && v !== '') out[k] = String(v)
  return out
}

export const authApi = {
  login: (body: { email: string; password: string; rememberMe?: boolean }) =>
    unwrap<{ user: AuthUser }>(api.post('/auth/login', body)),
  register: (body: { email: string; password: string; confirmPassword: string; fullName: string }) =>
    unwrap<{ success: boolean; message: string }>(api.post('/auth/register', body)),
  me: () => unwrap<{ user: AuthUser }>(apiGet('/auth/me')),
  refresh: () => unwrap<{ user: AuthUser }>(api.post('/auth/refresh')),
  logout: () => unwrap<{ success: boolean }>(api.post('/auth/logout')),
  forgotPassword: (email: string) =>
    unwrap<{ success: boolean; message: string }>(api.post('/auth/forgot-password', { email })),
  resetPassword: (token: string, password: string, confirmPassword: string) =>
    unwrap<{ success: boolean; message: string }>(api.post('/auth/reset-password', { token, password, confirmPassword })),
  changePassword: (currentPassword: string, newPassword: string, confirmPassword?: string) =>
    unwrap<{ success: boolean; message: string }>(
      api.post('/auth/change-password', { currentPassword, newPassword, ...(confirmPassword ? { confirmPassword } : {}) }),
    ),
}

export const userApi = {
  getProfile: () => unwrap<{ profile: UserProfile }>(apiGet('/users/profile')),
  updateProfile: (body: Partial<UserProfile>) => unwrap<{ profile: UserProfile }>(api.patch('/users/profile', body)),
  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return unwrap<{ url: string }>(api.post('/users/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' } }))
  },
}

export const dashboardApi = {
  get: () => unwrap<DashboardData>(apiGet('/dashboard')),
}

export const searchApi = {
  global: (
    q: string,
    options: { types?: SearchType[]; limit?: number; signal?: AbortSignal } = {},
  ) =>
    unwrap<SearchResponse>(
      api.get('/search', {
        params: params({ q, types: options.types?.join(','), limit: options.limit }),
        signal: options.signal,
      }),
    ),
}

export const scheduleApi = {
  listEvents: (query: Record<string, string | undefined> = {}) =>
    unwrap<CalendarEvent[]>(apiGet('/schedule/events', { params: params(query) })),
  getEvent: (id: string) => unwrap<CalendarEvent>(apiGet(`/schedule/events/${id}`)),
  createEvent: (body: Record<string, unknown>) => unwrap<CalendarEvent>(api.post('/schedule/events', body)),
  updateEvent: (id: string, body: Record<string, unknown>) => unwrap<CalendarEvent>(api.patch(`/schedule/events/${id}`, body)),
  deleteEvent: (id: string) => unwrap<{ success: boolean }>(api.delete(`/schedule/events/${id}`)),
  categories: () => unwrap<Array<{ id: string; name: string; color: string }>>(apiGet('/schedule/categories')),
}

export const taskApi = {
  list: (query: Record<string, string | undefined> = {}) =>
    unwrap<Task[]>(apiGet('/tasks', { params: params(query) })),
  stats: () => unwrap<TaskStats>(apiGet('/tasks/stats')),
  get: (id: string) => unwrap<Task>(apiGet(`/tasks/${id}`)),
  create: (body: Record<string, unknown>) => unwrap<Task>(api.post('/tasks', body)),
  update: (id: string, body: Record<string, unknown>) => unwrap<Task>(api.patch(`/tasks/${id}`, body)),
  remove: (id: string) => unwrap<{ success: boolean }>(api.delete(`/tasks/${id}`)),
  categories: () => unwrap<TaskCategory[]>(apiGet('/tasks/categories')),
  createCategory: (body: { name: string; color?: string }) => unwrap<TaskCategory>(api.post('/tasks/categories', body)),
  addSubtask: (taskId: string, title: string) => unwrap<{ id: string; title: string; isCompleted: boolean }>(api.post(`/tasks/${taskId}/subtasks`, { title })),
  updateSubtask: (taskId: string, subtaskId: string, body: { isCompleted?: boolean; title?: string }) =>
    unwrap<{ id: string; isCompleted: boolean }>(api.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, body)),
}

export const routineApi = {
  list: (date?: string) => unwrap<RoutineStats[]>(apiGet('/routines', { params: params({ date }) })),
  stats: () => unwrap<RoutineSummary>(apiGet('/routines/stats')),
  get: (id: string) => unwrap<RoutineStats>(apiGet(`/routines/${id}`)),
  create: (body: Record<string, unknown>) => unwrap<RoutineStats>(api.post('/routines', body)),
  update: (id: string, body: Record<string, unknown>) => unwrap<RoutineStats>(api.patch(`/routines/${id}`, body)),
  remove: (id: string) => unwrap<{ success: boolean }>(api.delete(`/routines/${id}`)),
  toggleDate: (id: string, date: string, completed?: boolean) =>
    unwrap<RoutineStats>(api.post(`/routines/${id}/toggle-date`, { date, completed })),
  toggleActive: (id: string, isActive: boolean) =>
    unwrap<RoutineStats>(api.patch(`/routines/${id}/toggle`, { isActive })),
}

export const goalApi = {
  list: (query: Record<string, string | undefined> = {}) =>
    unwrap<Goal[]>(apiGet('/goals', { params: params(query) })),
  stats: () => unwrap<GoalStats>(apiGet('/goals/stats')),
  get: (id: string) => unwrap<Goal>(apiGet(`/goals/${id}`)),
  create: (body: Record<string, unknown>) => unwrap<Goal>(api.post('/goals', body)),
  update: (id: string, body: Record<string, unknown>) => unwrap<Goal>(api.patch(`/goals/${id}`, body)),
  remove: (id: string) => unwrap<{ success: boolean }>(api.delete(`/goals/${id}`)),
  addProgress: (id: string, value: number, note?: string) =>
    unwrap<Goal>(api.post(`/goals/${id}/progress`, { value, note })),
  addMilestone: (id: string, title: string, targetDate?: string) =>
    unwrap<{ id: string; title: string }>(api.post(`/goals/${id}/milestones`, { title, targetDate })),
  updateMilestone: (id: string, mid: string, body: { isCompleted?: boolean; title?: string }) =>
    unwrap<{ id: string; isCompleted: boolean }>(api.patch(`/goals/${id}/milestones/${mid}`, body)),
  deleteMilestone: (id: string, mid: string) =>
    unwrap<{ success: boolean }>(api.delete(`/goals/${id}/milestones/${mid}`)),
}

export const noteApi = {
  folders: () => unwrap<NoteFolder[]>(apiGet('/notes/folders')),
  createFolder: (body: { name: string; color?: string }) => unwrap<NoteFolder>(api.post('/notes/folders', body)),
  updateFolder: (id: string, body: { name?: string; color?: string }) => unwrap<NoteFolder>(api.patch(`/notes/folders/${id}`, body)),
  deleteFolder: (id: string) => unwrap<{ success: boolean }>(api.delete(`/notes/folders/${id}`)),
  list: (query: Record<string, string | undefined> = {}) =>
    unwrap<Note[]>(apiGet('/notes', { params: params(query) })),
  get: (id: string) => unwrap<Note>(apiGet(`/notes/${id}`)),
  create: (body: Record<string, unknown>) => unwrap<Note>(api.post('/notes', body)),
  update: (id: string, body: Record<string, unknown>) => unwrap<Note>(api.patch(`/notes/${id}`, body)),
  remove: (id: string) => unwrap<{ success: boolean }>(api.delete(`/notes/${id}`)),
}

export const financeApi = {
  summary: (month?: string) => unwrap<FinanceSummary>(apiGet('/finance/summary', { params: params({ month }) })),
  analytics: () => unwrap<FinanceAnalytics>(apiGet('/finance/analytics')),
  accounts: () => unwrap<FinanceAccount[]>(apiGet('/finance/accounts')),
  createAccount: (body: Record<string, unknown>) => unwrap<FinanceAccount>(api.post('/finance/accounts', body)),
  updateAccount: (id: string, body: Record<string, unknown>) => unwrap<FinanceAccount>(api.patch(`/finance/accounts/${id}`, body)),
  deleteAccount: (id: string) => unwrap<{ success: boolean }>(api.delete(`/finance/accounts/${id}`)),
  incomes: (query: Record<string, string | undefined> = {}) => unwrap<Income[]>(apiGet('/finance/incomes', { params: params(query) })),
  createIncome: (body: Record<string, unknown>) => unwrap<Income>(api.post('/finance/incomes', body)),
  updateIncome: (id: string, body: Record<string, unknown>) => unwrap<Income>(api.patch(`/finance/incomes/${id}`, body)),
  deleteIncome: (id: string) => unwrap<{ success: boolean }>(api.delete(`/finance/incomes/${id}`)),
  expenses: (query: Record<string, string | undefined> = {}) => unwrap<Expense[]>(apiGet('/finance/expenses', { params: params(query) })),
  createExpense: (body: Record<string, unknown>) => unwrap<Expense>(api.post('/finance/expenses', body)),
  updateExpense: (id: string, body: Record<string, unknown>) => unwrap<Expense>(api.patch(`/finance/expenses/${id}`, body)),
  deleteExpense: (id: string) => unwrap<{ success: boolean }>(api.delete(`/finance/expenses/${id}`)),
  transactions: (query: Record<string, string | undefined> = {}) =>
    unwrap<Transaction[]>(apiGet('/finance/transactions', { params: params(query) })),
  budgets: () => unwrap<Budget[]>(apiGet('/finance/budgets')),
  createBudget: (body: Record<string, unknown>) => unwrap<Budget>(api.post('/finance/budgets', body)),
  updateBudget: (id: string, body: Record<string, unknown>) => unwrap<Budget>(api.patch(`/finance/budgets/${id}`, body)),
  deleteBudget: (id: string) => unwrap<{ success: boolean }>(api.delete(`/finance/budgets/${id}`)),
}

export const analyticsApi = {
  get: (range: '7d' | '30d' | '3m' | '1y') => unwrap<AnalyticsData>(apiGet('/analytics', { params: { range } })),
}

export const notificationApi = {
  list: () => unwrap<{ items: AppNotification[]; unreadCount: number }>(apiGet('/notifications')),
  markRead: (id: string) => unwrap<{ success: boolean }>(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap<{ success: boolean }>(api.post('/notifications/read-all')),
  remove: (id: string) => unwrap<{ success: boolean }>(api.delete(`/notifications/${id}`)),
}

export const settingsApi = {
  get: () => unwrap<{ setting: UserSetting; profile: UserProfile }>(apiGet('/settings')),
  update: (body: Record<string, unknown>) => unwrap<{ setting: UserSetting; profile: UserProfile }>(api.patch('/settings', body)),
  sessions: () => unwrap<Array<{ id: string; userAgent: string | null; ipAddress: string | null; createdAt: string; expiresAt: string; current?: boolean }>>(apiGet('/settings/sessions')),
  logoutAll: () => unwrap<{ success: boolean; revoked: number }>(api.post('/settings/logout-all')),
  activity: () => unwrap<Array<{ id: string; action: string; entity: string; createdAt: string }>>(apiGet('/settings/activity')),
  restore: (data: unknown) => unwrap<{ success: boolean }>(api.post('/settings/restore', data)),
}

export const uploadApi = {
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return unwrap<{ url: string; originalName: string; mimeType: string; size: number }>(
      api.post('/uploads', form, { headers: { 'Content-Type': 'multipart/form-data' } }),
    )
  },
}
