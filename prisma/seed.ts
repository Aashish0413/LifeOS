import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient, Priority, TaskStatus, Recurrence, RoutineFrequency, GoalStatus, AccountType, ThemeMode } from '@prisma/client';

const rootEnv = path.resolve(process.cwd(), '.env');
if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}

const prisma = new PrismaClient();

function utcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

const today = utcDay(new Date());

function daysAgo(n: number): Date {
  const d = new Date(today);
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

function daysAhead(n: number): Date {
  return daysAgo(-n);
}

function at(day: Date, hour: number, minute = 0): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute));
}

function monthDate(monthOffset: number, day: number): Date {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + monthOffset, day));
  return d;
}

function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

function pseudo(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

async function main() {
  const email = 'demo@lifeos.app';
  const passwordHash = await bcrypt.hash('LifeOS2026!', 10);

  await prisma.user.deleteMany({ where: { email } });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: 'OWNER',
      profile: {
        create: {
          fullName: 'Aashish Adhikari',
          phone: '+977 9841234567',
          bio: 'Full-stack developer building LifeOS and exploring productive systems, fitness, and continuous learning.',
          location: 'Kathmandu, Nepal',
        },
      },
      setting: {
        create: {
          theme: ThemeMode.LIGHT,
          accentColor: '#075B43',
          fontPreference: 'Inter',
          currency: 'NPR',
          dailySummary: true,
          weeklySummary: true,
        },
      },
    },
  });
  const userId = user.id;

  await prisma.eventCategory.createMany({
    data: [
      { userId, name: 'Work', color: '#075B43' },
      { userId, name: 'Study', color: '#2563EB' },
      { userId, name: 'Health', color: '#E11D48' },
      { userId, name: 'Personal', color: '#D97706' },
      { userId, name: 'Social', color: '#7C3AED' },
    ],
  });

  const taskCategoryData = [
    { userId, name: 'Development', color: '#075B43' },
    { userId, name: 'Study', color: '#2563EB' },
    { userId, name: 'Personal', color: '#D97706' },
    { userId, name: 'Health', color: '#E11D48' },
    { userId, name: 'Work', color: '#7C3AED' },
    { userId, name: 'Finance', color: '#0891B2' },
  ];
  await prisma.taskCategory.createMany({ data: taskCategoryData });
  const taskCategories = await prisma.taskCategory.findMany({ where: { userId } });
  const cat = (name: string) => taskCategories.find((c) => c.name === name)!.id;

  const folderData = [
    { userId, name: 'Work', color: '#075B43' },
    { userId, name: 'Personal', color: '#D97706' },
    { userId, name: 'Learning', color: '#2563EB' },
    { userId, name: 'Ideas', color: '#7C3AED' },
  ];
  await prisma.noteFolder.createMany({ data: folderData });
  const folders = await prisma.noteFolder.findMany({ where: { userId } });
  const folder = (name: string) => folders.find((f) => f.name === name)!.id;

  const events = [
    { title: 'Morning Routine', day: today, start: [6, 0], end: [7, 0], category: 'Personal', location: 'Home', color: '#D97706' },
    { title: 'Study / Development', day: today, start: [8, 0], end: [10, 0], category: 'Study', location: 'Home Office', color: '#2563EB' },
    { title: 'Project Work', day: today, start: [11, 0], end: [12, 0], category: 'Work', location: 'LifeOS', color: '#075B43' },
    { title: 'Exercise', day: today, start: [17, 0], end: [18, 0], category: 'Health', location: 'Gym', color: '#E11D48' },
    { title: 'Study Session', day: daysAhead(1), start: [9, 0], end: [11, 0], category: 'Study', location: 'Library', color: '#2563EB' },
    { title: 'Project Meeting', day: daysAhead(1), start: [14, 0], end: [15, 30], category: 'Work', location: 'Google Meet', color: '#075B43' },
    { title: 'Gym', day: daysAhead(2), start: [17, 30], end: [18, 30], category: 'Health', location: 'Gym', color: '#E11D48' },
    { title: 'Team Sync', day: daysAhead(3), start: [10, 0], end: [11, 0], category: 'Work', location: 'Zoom', color: '#075B43' },
    { title: 'Doctor Visit', day: daysAhead(5), start: [11, 30], end: [12, 30], category: 'Health', location: 'City Clinic', color: '#E11D48' },
    { title: 'Coffee with Friends', day: daysAhead(7), start: [16, 0], end: [17, 30], category: 'Social', location: 'Cafe', color: '#7C3AED' },
    { title: 'Weekly Planning', day: daysAhead(9), start: [8, 30], end: [9, 30], category: 'Personal', location: 'Home', color: '#D97706' },
    { title: 'TypeScript Deep Dive', day: daysAgo(3), start: [9, 0], end: [11, 0], category: 'Study', location: 'Home Office', color: '#2563EB' },
    { title: 'Project Meeting', day: daysAgo(6), start: [14, 0], end: [15, 0], category: 'Work', location: 'Google Meet', color: '#075B43' },
    { title: 'Gym', day: daysAgo(9), start: [17, 0], end: [18, 0], category: 'Health', location: 'Gym', color: '#E11D48' },
    { title: 'Study Session', day: daysAgo(14), start: [10, 0], end: [12, 0], category: 'Study', location: 'Library', color: '#2563EB' },
    { title: 'Team Sync', day: daysAgo(18), start: [10, 0], end: [11, 0], category: 'Work', location: 'Zoom', color: '#075B43' },
    { title: 'Doctor Visit', day: daysAgo(25), start: [11, 0], end: [12, 0], category: 'Health', location: 'City Clinic', color: '#E11D48' },
    { title: 'Weekend Hike', day: daysAgo(32), start: [7, 0], end: [11, 0], category: 'Personal', location: 'Nagarkot', color: '#D97706' },
    { title: 'Study Session', day: daysAgo(41), start: [9, 0], end: [11, 0], category: 'Study', location: 'Home Office', color: '#2563EB' },
    { title: 'Project Kickoff', day: daysAgo(52), start: [13, 0], end: [14, 30], category: 'Work', location: 'Office', color: '#075B43' },
  ];

  for (const e of events) {
    await prisma.event.create({
      data: {
        userId,
        title: e.title,
        description: `Scheduled ${e.title.toLowerCase()} session for focused progress.`,
        startAt: at(e.day, e.start[0], e.start[1]),
        endAt: at(e.day, e.end[0], e.end[1]),
        category: e.category,
        color: e.color,
        location: e.location,
        reminderMinutes: 15,
        priority: e.category === 'Work' ? Priority.HIGH : Priority.MEDIUM,
      },
    });
  }

  const tagNames = ['urgent', 'backend', 'frontend', 'learning', 'fitness', 'deep-work', 'admin'];
  for (const name of tagNames) {
    await prisma.taskTag.create({ data: { userId, name } });
  }
  const tags = await prisma.taskTag.findMany({ where: { userId } });
  const tag = (name: string) => tags.find((t) => t.name === name)!.id;

  const taskSpecs: Array<{
    title: string;
    status: TaskStatus;
    priority: Priority;
    dueOffset: number;
    category: string;
    tagNames: string[];
    subtasks?: string[];
    recurring?: Recurrence;
    completedOffset?: number;
    completedHour?: number;
  }> = [
    { title: 'Finish LifeOS dashboard API', status: TaskStatus.IN_PROGRESS, priority: Priority.URGENT, dueOffset: 0, category: 'Development', tagNames: ['backend', 'deep-work'], subtasks: ['Compute dashboard stats', 'Add calendar events', 'Verify serialized dates'] },
    { title: 'Review PR for authentication module', status: TaskStatus.TODO, priority: Priority.HIGH, dueOffset: 0, category: 'Development', tagNames: ['backend', 'urgent'] },
    { title: 'Morning hydration & stretching', status: TaskStatus.DONE, priority: Priority.LOW, dueOffset: 0, category: 'Health', tagNames: ['fitness'], completedOffset: 0, completedHour: 6 },
    { title: 'Plan tomorrow priorities', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 0, category: 'Personal', tagNames: ['deep-work'], completedOffset: 0, completedHour: 9 },
    { title: 'Implement refresh token rotation', status: TaskStatus.DONE, priority: Priority.HIGH, dueOffset: 1, category: 'Development', tagNames: ['backend'], subtasks: ['Hash tokens', 'Revoke old session'], completedOffset: 1, completedHour: 15 },
    { title: 'Write integration tests for tasks API', status: TaskStatus.IN_PROGRESS, priority: Priority.HIGH, dueOffset: 2, category: 'Development', tagNames: ['backend'] },
    { title: 'Study PostgreSQL indexing strategies', status: TaskStatus.TODO, priority: Priority.MEDIUM, dueOffset: 3, category: 'Study', tagNames: ['learning'] },
    { title: 'Prepare monthly budget report', status: TaskStatus.TODO, priority: Priority.HIGH, dueOffset: 4, category: 'Finance', tagNames: ['admin'] },
    { title: 'Refactor analytics service', status: TaskStatus.TODO, priority: Priority.MEDIUM, dueOffset: 6, category: 'Development', tagNames: ['backend'] },
    { title: 'Evening workout - upper body', status: TaskStatus.TODO, priority: Priority.MEDIUM, dueOffset: 1, category: 'Health', tagNames: ['fitness'], recurring: Recurrence.WEEKLY },
    { title: 'Read chapter 7 of Designing Data-Intensive Applications', status: TaskStatus.IN_PROGRESS, priority: Priority.LOW, dueOffset: 5, category: 'Study', tagNames: ['learning'] },
    { title: 'Clean up unused dependencies', status: TaskStatus.TODO, priority: Priority.LOW, dueOffset: 8, category: 'Development', tagNames: ['backend'] },
    { title: 'Weekly review and reflection', status: TaskStatus.TODO, priority: Priority.MEDIUM, dueOffset: 7, category: 'Personal', tagNames: ['deep-work'], recurring: Recurrence.WEEKLY },
    { title: 'Build Excel export endpoint', status: TaskStatus.DONE, priority: Priority.HIGH, dueOffset: 2, category: 'Development', tagNames: ['backend'], completedOffset: 2, completedHour: 16 },
    { title: 'Update portfolio projects section', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 5, category: 'Work', tagNames: ['frontend'], completedOffset: 4, completedHour: 14 },
    { title: 'Grocery shopping', status: TaskStatus.DONE, priority: Priority.LOW, dueOffset: 6, category: 'Personal', tagNames: ['admin'], completedOffset: 5, completedHour: 11 },
    { title: 'Complete Docker basics course', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 9, category: 'Study', tagNames: ['learning'], subtasks: ['Containers', 'Compose', 'Volumes'], completedOffset: 8, completedHour: 17 },
    { title: 'Set up automated database backups', status: TaskStatus.DONE, priority: Priority.HIGH, dueOffset: 12, category: 'Development', tagNames: ['backend', 'urgent'], completedOffset: 11, completedHour: 13 },
    { title: 'Dentist appointment follow-up', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 16, category: 'Health', tagNames: ['admin'], completedOffset: 16, completedHour: 10 },
    { title: 'Draft LifeOS architecture doc', status: TaskStatus.DONE, priority: Priority.HIGH, dueOffset: 20, category: 'Work', tagNames: ['deep-work'], completedOffset: 19, completedHour: 15 },
    { title: 'Organize tax receipts', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 24, category: 'Finance', tagNames: ['admin'], completedOffset: 23, completedHour: 12 },
    { title: 'Practice algorithm problems', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 30, category: 'Study', tagNames: ['learning'], recurring: Recurrence.DAILY, completedOffset: 30, completedHour: 8 },
    { title: 'Home office ergonomic upgrade', status: TaskStatus.DONE, priority: Priority.LOW, dueOffset: 36, category: 'Personal', tagNames: [], completedOffset: 35, completedHour: 14 },
    { title: 'Deploy staging environment', status: TaskStatus.DONE, priority: Priority.URGENT, dueOffset: 44, category: 'Development', tagNames: ['backend'], completedOffset: 43, completedHour: 18 },
    { title: 'Quarterly goal audit', status: TaskStatus.DONE, priority: Priority.MEDIUM, dueOffset: 55, category: 'Personal', tagNames: ['deep-work'], completedOffset: 54, completedHour: 10 },
  ];

  for (const spec of taskSpecs) {
    const dueDate = daysAgo(spec.dueOffset);
    const status = spec.status;
    const completedAt =
      status === TaskStatus.DONE
        ? at(daysAgo(spec.completedOffset ?? spec.dueOffset), spec.completedHour ?? 14)
        : null;

    await prisma.task.create({
      data: {
        userId,
        title: spec.title,
        description: `${spec.title} — tracked in LifeOS to keep weekly priorities on schedule.`,
        priority: spec.priority,
        status,
        startDate: daysAgo(spec.dueOffset + 2),
        dueDate,
        completedAt,
        categoryId: cat(spec.category),
        recurring: spec.recurring ?? Recurrence.NONE,
        tags: { connect: spec.tagNames.map((name) => ({ id: tag(name) })) },
        subtasks: spec.subtasks?.length
          ? {
              create: spec.subtasks.map((title, position) => ({
                title,
                position,
                isCompleted: status === TaskStatus.DONE,
              })),
            }
          : undefined,
      },
    });
  }

  const routineSpecs = [
    { name: 'Morning Routine', description: 'Wake up, hydrate, stretch, and set intentions for the day.', icon: 'Sun', category: 'Morning', frequency: RoutineFrequency.DAILY, reminderTime: '06:00', color: '#D97706' },
    { name: 'Read 30 Minutes', description: 'Read non-fiction or technical books without distractions.', icon: 'BookOpen', category: 'Learning', frequency: RoutineFrequency.DAILY, reminderTime: '21:00', color: '#2563EB' },
    { name: 'Drink Water', description: 'Hit the daily hydration target of 2.5 liters.', icon: 'Droplets', category: 'Health', frequency: RoutineFrequency.DAILY, reminderTime: '10:00', color: '#0891B2' },
    { name: 'Coding Practice', description: 'Solve one problem or ship a small feature every day.', icon: 'Code', category: 'Productivity', frequency: RoutineFrequency.WEEKDAYS, reminderTime: '09:00', color: '#075B43' },
    { name: 'Evening Reflection', description: 'Journal three wins and one improvement for tomorrow.', icon: 'Moon', category: 'Mindfulness', frequency: RoutineFrequency.DAILY, reminderTime: '22:00', color: '#7C3AED' },
  ];

  for (let i = 0; i < routineSpecs.length; i++) {
    const spec = routineSpecs[i];
    const routine = await prisma.routine.create({
      data: {
        userId,
        name: spec.name,
        description: spec.description,
        icon: spec.icon,
        category: spec.category,
        frequency: spec.frequency,
        targetDays: 7,
        reminderTime: spec.reminderTime,
        startDate: daysAgo(45),
        isActive: true,
        color: spec.color,
      },
    });

    for (let offset = 29; offset >= 0; offset--) {
      const d = daysAgo(offset);
      const day = d.getUTCDay();
      if (spec.frequency === RoutineFrequency.WEEKDAYS && (day === 0 || day === 6)) continue;
      const forceComplete = offset <= 3;
      const done = forceComplete || pseudo(offset * 7 + i * 31 + 5) > 0.3;
      if (done) {
        await prisma.routineCompletion.create({
          data: { routineId: routine.id, userId, date: d, completedAt: at(d, 8 + i, 15) },
        });
      }
    }
  }

  const goalSpecs = [
    {
      title: 'Learn Full-Stack Development',
      description: 'Master TypeScript, React, Node.js, PostgreSQL, and deploy production apps.',
      category: 'Career',
      targetValue: 100,
      currentValue: 75,
      targetDate: daysAhead(90),
      priority: Priority.HIGH,
      color: '#075B43',
      milestones: ['Finish TypeScript fundamentals', 'Build REST API with Prisma', 'Ship LifeOS full-stack', 'Deploy to production'],
      history: [12, 22, 33, 41, 50, 58, 66, 75],
    },
    {
      title: 'Save Rs. 50,000',
      description: 'Build an emergency fund by saving consistently from monthly income.',
      category: 'Finance',
      targetValue: 100,
      currentValue: 60,
      targetDate: daysAhead(120),
      priority: Priority.HIGH,
      color: '#0891B2',
      milestones: ['Save first Rs. 10,000', 'Reach 30% of target', 'Reach 60% of target', 'Complete Rs. 50,000'],
      history: [5, 12, 20, 28, 36, 44, 52, 60],
    },
    {
      title: 'Read 12 Books',
      description: 'Read one book per month across technology, productivity, and fiction.',
      category: 'Personal Development',
      targetValue: 100,
      currentValue: 50,
      targetDate: daysAhead(180),
      priority: Priority.MEDIUM,
      color: '#D97706',
      milestones: ['Finish first 3 books', 'Finish 6 books', 'Finish 9 books', 'Finish 12 books'],
      history: [8, 16, 25, 33, 42, 50],
    },
    {
      title: 'Exercise Regularly',
      description: 'Maintain at least 4 workouts per week and stay consistent.',
      category: 'Health',
      targetValue: 100,
      currentValue: 90,
      targetDate: daysAhead(60),
      priority: Priority.MEDIUM,
      color: '#E11D48',
      milestones: ['2 weeks streak', '1 month consistency', '4 workouts/week', 'Maintain 3 months'],
      history: [40, 52, 60, 70, 78, 84, 90],
    },
    {
      title: 'Complete ML Course',
      description: 'Work through machine learning fundamentals and complete capstone project.',
      category: 'Learning',
      targetValue: 100,
      currentValue: 30,
      targetDate: daysAhead(150),
      priority: Priority.LOW,
      color: '#7C3AED',
      milestones: ['Linear regression', 'Classification models', 'Neural networks', 'Capstone project'],
      history: [5, 10, 15, 20, 25, 30],
    },
  ];

  for (let g = 0; g < goalSpecs.length; g++) {
    const spec = goalSpecs[g];
    const goal = await prisma.goal.create({
      data: {
        userId,
        title: spec.title,
        description: spec.description,
        category: spec.category,
        startDate: daysAgo(60),
        targetDate: spec.targetDate,
        targetValue: spec.targetValue,
        currentValue: spec.currentValue,
        priority: spec.priority,
        status: GoalStatus.ACTIVE,
        color: spec.color,
        milestones: {
          create: spec.milestones.map((title, idx) => ({
            title,
            isCompleted: (idx + 1) * 25 <= spec.currentValue,
            targetDate: daysAhead((idx + 1) * 30),
            completedAt: (idx + 1) * 25 <= spec.currentValue ? daysAgo((spec.milestones.length - idx) * 7) : null,
          })),
        },
        progressHistory: {
          create: spec.history.map((value, idx) => ({
            value,
            note: `Milestone checkpoint ${idx + 1}`,
            recordedAt: at(daysAgo(56 - idx * 8), 12),
          })),
        },
      },
    });
    void goal;
  }

  const noteSpecs = [
    {
      title: 'LifeOS Architecture Notes',
      folder: 'Work',
      pinned: true,
      tags: ['architecture', 'backend'],
      content: '<h2>System Overview</h2><p>LifeOS uses an <strong>Express + TypeScript</strong> backend with <strong>Prisma</strong> and PostgreSQL. All queries are scoped by <code>userId</code> for strict data isolation.</p><ul><li>JWT access + rotating refresh sessions</li><li>UTC date-only storage for calendar and due dates</li><li>Modular services, controllers, and Zod validators</li></ul><p>Next step: add notification scheduling.</p>',
      daysAgo: 0,
    },
    {
      title: 'Weekly Priorities',
      folder: 'Personal',
      pinned: true,
      tags: ['planning', 'weekly'],
      content: '<h2>This Week</h2><ol><li>Ship dashboard analytics endpoints</li><li>Complete authentication hardening</li><li>4 gym sessions</li><li>Read 3 chapters of DDIA</li></ol><p><em>Focus on finishing before starting new work.</em></p>',
      daysAgo: 1,
    },
    {
      title: 'TypeScript Patterns Cheat Sheet',
      folder: 'Learning',
      pinned: false,
      tags: ['typescript', 'learning'],
      content: '<h2>Useful Patterns</h2><p>Use <code>satisfies</code> to preserve literal types while checking constraints. Prefer discriminated unions for API result states, and centralize errors with a typed <code>AppError</code> class.</p><pre><code>type Result&lt;T&gt; = { ok: true; data: T } | { ok: false; error: string };</code></pre>',
      daysAgo: 4,
    },
    {
      title: 'PostgreSQL Indexing Notes',
      folder: 'Learning',
      pinned: false,
      tags: ['postgres', 'backend'],
      content: '<h2>Indexes to Remember</h2><p>Composite indexes on <code>(userId, deletedAt)</code> and <code>(userId, date)</code> keep scoped queries fast. Use partial indexes for active rows and <code>EXPLAIN ANALYZE</code> before optimizing.</p>',
      daysAgo: 8,
    },
    {
      title: 'Product Ideas Backlog',
      folder: 'Ideas',
      pinned: false,
      tags: ['ideas', 'product'],
      content: '<h2>Potential Features</h2><ul><li>Habit heatmap calendar</li><li>Natural language task quick-add</li><li>Recurring budget alerts</li><li>Weekly automated summary email</li></ul>',
      daysAgo: 12,
    },
    {
      title: 'Meeting Notes - Project Sync',
      folder: 'Work',
      pinned: false,
      tags: ['meetings', 'work'],
      content: '<h2>Project Sync</h2><p>Agreed on API contract with frontend team: all errors follow <code>{ error: { message, code? } }</code>. Dashboard must avoid finance fields. Export and restore are required for settings.</p><p><strong>Action items:</strong> finalize validation schemas and smoke test endpoints.</p>',
      daysAgo: 15,
    },
    {
      title: 'Reading List 2026',
      folder: 'Personal',
      pinned: false,
      tags: ['books', 'learning'],
      content: '<h2>Books</h2><ul><li>Designing Data-Intensive Applications</li><li>The Pragmatic Programmer</li><li>Atomic Habits</li><li>Clean Architecture</li></ul><p>Goal: 12 books this year, 30 minutes of reading daily.</p>',
      daysAgo: 19,
    },
    {
      title: 'Fitness & Nutrition Plan',
      folder: 'Personal',
      pinned: false,
      tags: ['fitness', 'health'],
      content: '<h2>Weekly Split</h2><p><strong>Mon/Wed/Fri:</strong> Strength training. <strong>Tue/Thu:</strong> Cardio and mobility. <strong>Sat:</strong> Hike or long walk. <strong>Sun:</strong> Rest and meal prep.</p><p>Hydration target: 2.5L per day.</p>',
      daysAgo: 26,
    },
    {
      title: 'API Security Checklist',
      folder: 'Work',
      pinned: false,
      tags: ['security', 'backend'],
      content: '<h2>Checklist</h2><ul><li>Bcrypt password hashing (10 rounds)</li><li>HTTP-only refresh cookie + rotation</li><li>Rate limiting on auth routes</li><li>Helmet security headers + CORS credentials</li><li>Zod validation on every mutation</li></ul>',
      daysAgo: 34,
    },
  ];

  for (const spec of noteSpecs) {
    await prisma.note.create({
      data: {
        userId,
        title: spec.title,
        content: spec.content,
        folderId: folder(spec.folder),
        isPinned: spec.pinned,
        isArchived: false,
        createdAt: at(daysAgo(spec.daysAgo + 3), 10),
        updatedAt: at(daysAgo(spec.daysAgo), 16),
        tags: { create: spec.tags.map((name) => ({ name })) },
      },
    });
  }

  const account = await prisma.financeAccount.create({
    data: {
      userId,
      name: 'Primary Bank Account',
      type: AccountType.BANK,
      balance: 0,
      currency: 'NPR',
    },
  });

  const incomeSpecs = [
    { title: 'Monthly Salary', category: 'Salary', amount: 85000, day: monthDate(-2, 1) },
    { title: 'Freelance Project', category: 'Freelance', amount: 22000, day: monthDate(-2, 18) },
    { title: 'Monthly Salary', category: 'Salary', amount: 85000, day: monthDate(-1, 1) },
    { title: 'Freelance API Work', category: 'Freelance', amount: 18000, day: monthDate(-1, 14) },
    { title: 'Consulting Session', category: 'Consulting', amount: 12000, day: monthDate(-1, 26) },
    { title: 'Monthly Salary', category: 'Salary', amount: 92000, day: monthDate(0, 1) },
    { title: 'Freelance UI Work', category: 'Freelance', amount: 15000, day: daysAgo(9) },
    { title: 'Weekend Workshop', category: 'Consulting', amount: 8000, day: daysAgo(16) },
    { title: 'Dividend Payout', category: 'Investments', amount: 3500, day: daysAgo(24) },
    { title: 'Side Project License', category: 'Freelance', amount: 11000, day: daysAgo(44) },
  ];

  for (const i of incomeSpecs) {
    await prisma.income.create({
      data: {
        userId,
        accountId: account.id,
        title: i.title,
        category: i.category,
        amount: i.amount,
        date: i.day,
        description: `${i.category} payment received`,
      },
    });
  }

  const expenseSpecs = [
    { title: 'Apartment Rent', category: 'Housing', amount: 18000, day: monthDate(-2, 2), method: 'Bank Transfer' },
    { title: 'Groceries', category: 'Food', amount: 4200, day: monthDate(-2, 8), method: 'Cash' },
    { title: 'Internet Bill', category: 'Utilities', amount: 2500, day: monthDate(-2, 12), method: 'Card' },
    { title: 'Gym Membership', category: 'Health', amount: 3500, day: monthDate(-2, 5), method: 'Card' },
    { title: 'Dinner with Friends', category: 'Food', amount: 2800, day: monthDate(-2, 22), method: 'Cash' },
    { title: 'Books & Courses', category: 'Education', amount: 4500, day: monthDate(-2, 25), method: 'Card' },
    { title: 'Apartment Rent', category: 'Housing', amount: 18000, day: monthDate(-1, 2), method: 'Bank Transfer' },
    { title: 'Groceries', category: 'Food', amount: 5100, day: monthDate(-1, 9), method: 'Cash' },
    { title: 'Electricity', category: 'Utilities', amount: 3200, day: monthDate(-1, 14), method: 'Bank Transfer' },
    { title: 'Transport', category: 'Transport', amount: 2400, day: monthDate(-1, 19), method: 'Cash' },
    { title: 'New Monitor', category: 'Shopping', amount: 16500, day: monthDate(-1, 21), method: 'Card' },
    { title: 'Gym Membership', category: 'Health', amount: 3500, day: monthDate(-1, 5), method: 'Card' },
    { title: 'Apartment Rent', category: 'Housing', amount: 18000, day: monthDate(0, 2), method: 'Bank Transfer' },
    { title: 'Groceries', category: 'Food', amount: 3850, day: daysAgo(3), method: 'Cash' },
    { title: 'Internet Bill', category: 'Utilities', amount: 2500, day: daysAgo(7), method: 'Card' },
    { title: 'Coffee & Snacks', category: 'Food', amount: 1250, day: daysAgo(5), method: 'Cash' },
    { title: 'Uber Rides', category: 'Transport', amount: 1600, day: daysAgo(11), method: 'Card' },
    { title: 'Online Course', category: 'Education', amount: 4900, day: daysAgo(14), method: 'Card' },
    { title: 'Gym Membership', category: 'Health', amount: 3500, day: daysAgo(18), method: 'Card' },
    { title: 'Movie Night', category: 'Entertainment', amount: 1800, day: daysAgo(21), method: 'Cash' },
    { title: 'Groceries', category: 'Food', amount: 4400, day: daysAgo(28), method: 'Cash' },
  ];

  let totalIncome = 0;
  let totalExpense = 0;
  for (const i of incomeSpecs) totalIncome += i.amount;
  for (const e of expenseSpecs) totalExpense += e.amount;

  for (const e of expenseSpecs) {
    await prisma.expense.create({
      data: {
        userId,
        accountId: account.id,
        title: e.title,
        category: e.category,
        amount: e.amount,
        date: e.day,
        paymentMethod: e.method,
        description: `${e.category} expense`,
      },
    });
  }

  await prisma.financeAccount.update({
    where: { id: account.id },
    data: { balance: totalIncome - totalExpense },
  });

  await prisma.budget.create({
    data: {
      userId,
      month: monthKey(today),
      totalLimit: 65000,
      categories: {
        create: [
          { category: 'Housing', limit: 20000 },
          { category: 'Food', limit: 12000 },
          { category: 'Utilities', limit: 6000 },
          { category: 'Transport', limit: 5000 },
          { category: 'Health', limit: 5000 },
          { category: 'Education', limit: 8000 },
          { category: 'Entertainment', limit: 4000 },
          { category: 'Shopping', limit: 5000 },
        ],
      },
    },
  });

  const notificationSpecs = [
    { title: 'Welcome to LifeOS', message: 'Your personal workspace is ready. Explore the dashboard to get started.', type: 'SUCCESS', isRead: true, link: '/dashboard', offset: 12 },
    { title: '3 tasks due today', message: 'You have tasks scheduled for today. Keep your momentum going!', type: 'INFO', isRead: false, link: '/tasks', offset: 0 },
    { title: 'Goal milestone reached', message: 'You passed 70% on "Learn Full-Stack Development". Great work!', type: 'SUCCESS', isRead: false, link: '/goals', offset: 2 },
    { title: 'Budget alert', message: 'Housing spending is within your monthly budget limit.', type: 'WARNING', isRead: false, link: '/finance', offset: 4 },
    { title: 'Weekly summary ready', message: 'Your productivity score improved compared to last week.', type: 'INFO', isRead: false, link: '/analytics', offset: 6 },
    { title: 'Routine streak', message: 'Morning Routine is on a multi-day streak. Stay consistent!', type: 'SUCCESS', isRead: true, link: '/routines', offset: 8 },
  ];

  for (const n of notificationSpecs) {
    await prisma.notification.create({
      data: {
        userId,
        title: n.title,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        link: n.link,
        createdAt: at(daysAgo(n.offset), 9, 30),
      },
    });
  }

  const activitySpecs = [
    ['LOGIN', 'User'],
    ['UPDATE_GOAL', 'Goal'],
    ['CREATE_TASK', 'Task'],
    ['TOGGLE_ROUTINE', 'Routine'],
    ['ADD_GOAL_PROGRESS', 'Goal'],
    ['CREATE_EXPENSE', 'Expense'],
    ['UPDATE_NOTE', 'Note'],
    ['CREATE_EVENT', 'Event'],
    ['SAVE_BUDGET', 'Budget'],
    ['CREATE_INCOME', 'Income'],
    ['UPDATE_TASK', 'Task'],
    ['UPDATE_SETTINGS', 'UserSetting'],
    ['EXPORT_DATA', 'User'],
    ['CREATE_NOTE', 'Note'],
    ['UPDATE_PROFILE', 'UserProfile'],
    ['LOGIN', 'User'],
    ['UPDATE_TASK', 'Task'],
    ['TOGGLE_ROUTINE', 'Routine'],
    ['CREATE_TASK', 'Task'],
    ['REGISTER', 'User'],
  ];

  for (let i = 0; i < activitySpecs.length; i++) {
    const [action, entity] = activitySpecs[i];
    await prisma.activityLog.create({
      data: {
        userId,
        action,
        entity,
        metadata: { source: 'seed' },
        createdAt: at(daysAgo(Math.floor(i / 2)), 10 + (i % 8)),
      },
    });
  }

  const counts = {
    users: await prisma.user.count({ where: { email } }),
    events: await prisma.event.count({ where: { userId } }),
    tasks: await prisma.task.count({ where: { userId } }),
    subtasks: await prisma.subtask.count({ where: { taskId: { in: (await prisma.task.findMany({ where: { userId }, select: { id: true } })).map((t) => t.id) } } }),
    routines: await prisma.routine.count({ where: { userId } }),
    routineCompletions: await prisma.routineCompletion.count({ where: { userId } }),
    goals: await prisma.goal.count({ where: { userId } }),
    milestones: await prisma.goalMilestone.count({ where: { goal: { userId } } }),
    progressHistory: await prisma.goalProgressHistory.count({ where: { goal: { userId } } }),
    notes: await prisma.note.count({ where: { userId } }),
    noteFolders: await prisma.noteFolder.count({ where: { userId } }),
    incomes: await prisma.income.count({ where: { userId } }),
    expenses: await prisma.expense.count({ where: { userId } }),
    budgets: await prisma.budget.count({ where: { userId } }),
    notifications: await prisma.notification.count({ where: { userId } }),
    activityLogs: await prisma.activityLog.count({ where: { userId } }),
  };

  console.log('Seed complete:', JSON.stringify(counts, null, 2));
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
