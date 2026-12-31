# Daybloom

A cozy, illustrated personal life planner, habit tracker, wellness companion, meal planner, digital library, journal, and personal finance manager built with Next.js App Router, TypeScript, Tailwind CSS v4, Recharts, Lucide icons, and Firebase (Authentication + Cloud Firestore).

## Features
- **Dashboard (`/`)**: Time-of-day animated landscape banner with weather toggles, pastel botanical habit cards with flower garland progress, animated pouring water glass tracker, mood check-in, Top 3 priorities, schedule ribbon, illustrated walnut bookshelf, twilight sleep slider, growing orchard tree, breathing circle, life balance rings, 37-week consistency heatmap, daily quote, meal plan preview, spending snapshot, and quick journal note.
- **Planner & Calendar (`/planner`)**: Day, Week, Month, and Agenda views with category filters, click-to-schedule slots, drag-and-drop rescheduling, recurrence options, and persistent companion task list.
- **Habits (`/habits`)**: Streak & completion KPIs, interactive 7-day grid, 14-day bar chart, habit editing/archiving, and 37-week heatmap.
- **Goals (`/goals`)**: Active/Completed/Archived goals with progress rings, step buttons, milestone checklists, and automatic habit linking.
- **Wellness (`/wellness`)**: Guided breathing studio (Box, 4-7-8, Balance) with optional Web Audio chimes, sleep logger & trend chart, interactive life balance sliders & radar wheel, and consistency heatmap.
- **Meals & Recipes (`/meals`)**: Recipe library with favorites/ingredients/instructions, weekly meal plan grid, and automated shopping list generator.
- **Finance (`/finance`)**: Private user-scoped transactions, configurable currency, income vs expense chart, spending breakdown donut, category budgets with approaching-limit alerts, savings goals, and CSV export.
- **Journal (`/journal`)**: Daily reflection prompts, mood picker, tag search, and full CRUD.
- **Library (`/library`)**: Illustrated wooden bookshelves, spine showcase, page progress updates, ratings, and yearly reading goal tracker.
- **Statistics (`/statistics`)**: Cross-module insights calculated directly from stored records.
- **Settings (`/settings`)**: Profile, light/dark themes, currency, units, time/date formats, dashboard widget toggles, optional starter data loader, JSON export, and data reset.

## Architecture
- `app/`: Next.js App Router pages (`/` and all 10 feature routes).
- `components/`: Feature views (`dashboard`, `planner`, `habits`, `goals`, `wellness`, `meals`, `finance`, `journal`, `library`, `statistics`, `settings`), illustrated SVGs, layout shell, UI primitives, and context providers.
- `lib/`: Firebase setup, structured error handling, TypeScript domain types, formatting/streak helpers, and optional starter seed builder.
- `firebase-blueprint.json` & `firestore.rules`: Strict owner-scoped data schema and security rules.

## Security
Every document is stored under `/users/{userId}/...` with `firestore.rules` enforcing owner-only reads, verified-email writes, immutable `ownerId` and `createdAt`, server-timestamp checks, strict key allowlists (`hasAll`/`hasOnly`/`affectedKeys`), and string/array length limits. Please review and continue hardening `firestore.rules` before sharing the app broadly.

## Scripts
- `npm run dev` — Run local development server
- `npm run build` — Build for production
- `npm run lint` — Run ESLint (including `@firebase/eslint-plugin-security-rules`)
