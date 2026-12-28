export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE'
export type Recurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY'
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'PAUSED' | 'ARCHIVED'
export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM'
export type AccountType = 'CASH' | 'BANK' | 'CARD' | 'OTHER'

export type SearchType =
  | 'task' | 'note' | 'event' | 'goal' | 'milestone' | 'routine'
  | 'income' | 'expense' | 'taskCategory' | 'noteFolder' | 'account'

export interface SearchResult {
  type: SearchType
  id: string
  title: string
  description: string
  meta: string
  url: string
  score: number
  updatedAt: string
}

export interface SearchResponse {
  items: SearchResult[]
  counts: Partial<Record<SearchType, number>>
  total: number
}

export interface UserProfile {
  id: string
  userId: string
  fullName: string
  avatarUrl: string | null
  phone: string | null
  bio: string | null
  location: string | null
}

export interface UserSetting {
  id: string
  userId: string
  theme: ThemeMode
  accentColor: string
  sidebarCollapsed: boolean
  fontPreference: string
  taskReminders: boolean
  eventReminders: boolean
  routineReminders: boolean
  goalReminders: boolean
  dailySummary: boolean
  weeklySummary: boolean
  currency: string
}

export interface AuthUser {
  id: string
  email: string
  role: string
  profile?: UserProfile | null
  setting?: UserSetting | null
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: AuthUser
}

export interface TaskCategory { id: string; name: string; color: string }
export interface TaskTag { id: string; name: string; color?: string }
export interface Subtask { id: string; taskId: string; title: string; isCompleted: boolean; position: number }
export interface Attachment {
  id: string; fileName: string; originalName: string; mimeType: string; size: number; url: string
}
export interface Task {
  id: string
  title: string
  description: string | null
  priority: Priority
  status: TaskStatus
  startDate: string | null
  dueDate: string | null
  completedAt: string | null
  categoryId: string | null
  category?: TaskCategory | null
  tags?: TaskTag[]
  subtasks?: Subtask[]
  attachments?: Attachment[]
  recurring: Recurrence
  position: number
  createdAt: string
  updatedAt: string
}

export interface TaskStats {
  total: number
  completed: number
  pending: number
  overdue: number
  completionPercent: number
}

export interface CalendarEvent {
  id: string
  title: string
  description: string | null
  startAt: string
  endAt: string
  category: string
  location: string | null
  reminderMinutes: number | null
  priority: Priority
  color: string
  overlapWarning?: string[]
}

export interface RoutineStats {
  id: string
  name: string
  description: string | null
  icon: string
  category: string
  frequency: string
  targetDays: number
  reminderTime: string | null
  startDate: string | null
  isActive: boolean
  color: string
  completedToday: boolean
  completedThisWeek: number
  streak: number
  longestStreak: number
  missedDays: number
  completionRate: number
  history: Array<{ date: string; completed: boolean }>
  completions: Array<{ id: string; date: string; completedAt: string }>
}

export interface RoutineSummary {
  percent: number
  completed: number
  total: number
  streak: number
  longestStreak: number
  weekly: Array<{ date: string; day: string; completed: number; total: number }>
}

export interface GoalMilestone {
  id: string
  goalId: string
  title: string
  isCompleted: boolean
  targetDate: string | null
  completedAt: string | null
}

export interface GoalProgressEntry {
  id: string
  goalId: string
  value: number
  note: string | null
  recordedAt: string
}

export interface Goal {
  id: string
  title: string
  description: string | null
  category: string
  startDate: string
  targetDate: string | null
  targetValue: number
  currentValue: number
  progressPercent?: number
  priority: Priority
  status: GoalStatus
  color: string
  milestones?: GoalMilestone[]
  progressHistory?: GoalProgressEntry[]
  createdAt?: string
  updatedAt?: string
}

export interface GoalStats {
  percent: number
  completed: number
  active: number
  overdue: number
  total: number
}

export interface NoteFolder { id: string; name: string; color: string }
export interface NoteTag { id: string; name: string }
export interface Note {
  id: string
  title: string
  content: string
  folderId: string | null
  folder?: NoteFolder | null
  tags?: NoteTag[]
  isPinned: boolean
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export interface FinanceAccount {
  id: string
  name: string
  type: AccountType
  balance: number
  currency: string
}

export interface Income {
  id: string
  accountId: string | null
  account?: FinanceAccount | null
  title: string
  category: string
  amount: number
  date: string
  description: string | null
}

export interface Expense {
  id: string
  accountId: string | null
  account?: FinanceAccount | null
  title: string
  category: string
  amount: number
  date: string
  paymentMethod: string
  description: string | null
}

export interface Transaction {
  id: string
  type: 'INCOME' | 'EXPENSE'
  title: string
  category: string
  amount: number
  date: string
  paymentMethod?: string | null
  accountName?: string | null
  description?: string | null
}

export interface BudgetCategoryItem { id?: string; category: string; limit: number; spent?: number; percent?: number }
export interface Budget {
  id: string
  month: string
  totalLimit: number
  categories: BudgetCategoryItem[]
}

export interface FinanceSummary {
  totalIncome: number
  totalExpenses: number
  remainingBalance: number
  budgetLimit: number
  budgetRemaining: number
  incomeChange: number
  expenseChange: number
  monthly: Array<{ month: string; income: number; expense: number }>
  categoryExpenses: Array<{ category: string; amount: number }>
}

export interface FinanceAnalytics {
  categoryExpenses: Array<{ category: string; amount: number }>
  monthly: Array<{ month: string; income: number; expense: number }>
  budgetProgress: Array<{ category: string; limit: number; spent: number; percent: number }>
  totalBudgetLimit: number
  totalSpentInBudgetMonth: number
}

export interface AppNotification {
  id: string
  title: string
  message: string
  type: string
  isRead: boolean
  link: string | null
  createdAt: string
}

export interface DashboardData {
  greeting: { firstName: string; dateLabel: string; subtitle: string }
  stats: {
    tasksToday: { completed: number; total: number; delta: number; sparkline: number[] }
    eventsThisMonth: { total: number; delta: number; sparkline: number[] }
    goalProgress: { percent: number; delta: number; sparkline: number[] }
  }
  todaySchedule: Array<{
    id: string; title: string; startAt: string; endAt: string
    category: string; color: string; location: string | null; status: string
  }>
  calendarEvents: Array<{
    id: string; title: string; date: string; startAt: string
    endAt: string; category: string; color: string
  }>
  tasks: Array<{
    id: string; title: string; priority: Priority; status: TaskStatus
    dueDate: string | null; category: string | null; completedAt: string | null
  }>
  routines: RoutineStats[]
  routineWeekly: { percent: number; completed: number; total: number; streak: number }
  goals: Array<{
    id: string; title: string; category: string; percent: number
    targetDate: string | null; status: GoalStatus; color: string
  }>
  goalOverall: { percent: number; completed: number; active: number; overdue: number }
  notes: Array<{
    id: string; title: string; content: string; category: string
    folderName: string | null; updatedAt: string
  }>
  analyticsPreview: {
    productivityScore: number
    productivityChange: number
    weekly: Array<{ day: string; tasks: number; routines: number }>
    taskCompletionRate: number
    routineSuccessRate: number
    trend: Array<{ label: string; value: number }>
  }
  profilePreview: {
    fullName: string; email: string; avatarUrl: string | null
    bio: string | null; location: string | null; phone: string | null
  }
  notifications: { unreadCount: number }
}

export interface AnalyticsData {
  range: string
  productivityScore: number
  productivityChange: number
  productivityTrend: Array<{ label: string; value: number }>
  tasks: {
    total: number
    completed: number
    pending: number
    completionRate: number
    weekly: Array<{ day: string; completed: number; created: number }>
  }
  routines: {
    successRate: number
    currentStreak: number
    longestStreak: number
    dailyConsistency: Array<{ date: string; day: string; completed: number; total: number; percent: number }>
  }
  goals: {
    total: number
    completed: number
    active: number
    overallProgress: number
    progress: Array<{ id: string; title: string; category: string; percent: number; currentValue: number; targetValue: number }>
  }
  schedule: {
    totalHours: number
    byCategory: Array<{ category: string; hours: number }>
    weeklyDistribution: Array<{ day: string; hours: number; events: number }>
  }
  weeklyActivity: Array<{ day: string; date: string; tasks: number; events: number; routines: number }>
}
