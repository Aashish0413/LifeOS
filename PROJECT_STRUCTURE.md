# LifeOS project structure

```text
LifeOS/
├── public/
│   ├── images/
│   └── icons/
├── src/
│   ├── app/                 # App setup, routes, providers, layouts
│   ├── assets/              # Images, fonts and global styles
│   ├── components/          # Shared UI components
│   ├── features/
│   │   ├── dashboard/
│   │   ├── schedule/
│   │   ├── tasks/
│   │   ├── routines/
│   │   ├── finance/         # Independent finance module
│   │   ├── goals/
│   │   ├── notes/
│   │   ├── analytics/
│   │   ├── settings/
│   │   └── assistant/       # Reserved for future AI assistant
│   ├── hooks/
│   ├── lib/
│   ├── services/
│   ├── types/
│   ├── utils/
│   └── main.tsx
├── index.html
├── package.json
├── vite.config.ts
└── tsconfig*.json
```

Each feature owns its pages, components, hooks, services and types. Shared UI belongs in `src/components`.
