# Project memory

## Product intent & audience

- StockWise: stock and sales management app for small retail businesses; entry for Samsung Innovation Internship 2027 assignment.
- Core value: manage inventory, record sales, monitor stock levels, view basic performance reports.
- Deliberately small MVP; correctness and reliability prioritized over feature count.
- Primary user is a small business owner with limited technical experience; app must be simple and forgiving.

## Brand personality & voice

- Practical, plain-language, beginner-friendly explanations required for technical decisions.
- Guidance-oriented UI: empty states give next-step instructions ("Add your first product"), not blank pages.
- Honesty over polish: unconnected features show "not connected yet" notices rather than fake data; any temporary demo explicitly labelled development-only.

## Visual design & UX direction

- Professional, modern business management app: clean dashboard layout, simple navigation, clear typography, consistent spacing, accessible contrast, responsive desktop/tablet/mobile.
- Restrained palette: dark navy sidebar/foundation with green accent; colours and shadows defined once in Tailwind config.
- Sidebar becomes slide-out menu on phones.
- Design system in `src/components/ui/`: buttons, cards, summary cards, data tables, form fields with errors, search/filter controls, confirmation dialogs, spinners, empty/error states, notifications.
- Shared layout shells in `src/components/layout/`: sidebar, top header, two page wrappers (app pages vs. auth screens).
- All 11 screens exist: login, registration/business setup, dashboard, products, record sale, stock movements, reports, staff management, settings, 404.
- Role-based navigation: staff menu omits Products, Staff Management, Settings; unauthorized direct URL access shows an "owners only" page.

## Decisions, constraints & rationale

- Stack: React + JavaScript + Vite, Tailwind CSS, React Router, Lucide React icons; Supabase (Auth, Postgres, RLS); Docker/Docker Compose, Git/GitHub, public hosting.
- No unnecessary libraries; small, readable, composable components. Routing centralized in `src/App.jsx`; pages in `src/pages/`.
- Stages 1–2 complete: six tables (`businesses`, `profiles`, `products`, `sales`, `sale_items`, `stock_movements`), RLS, atomic sale function live. Schema rules: negative stock refused; `sale_items.unit_price` frozen at sale time; movement types `initial|stock_in|sale|correction` (corrections need a reason); sales/sale_items/stock_movements insert-only.
- Security at DB level: RLS scoped by `business_id` with membership checks; staff cannot modify catalogue; sale/stock writes only via validated DB functions; secrets via env vars; anon key only in browser — service-role key never in frontend or committed.
- Atomic sale function: all-or-nothing (stock check, sale + items, decrement, movement); concurrent low-stock sales fail with "not enough stock". Companion functions for deliveries, corrections, initial stock.
- Stage 3 (auth + roles) complete: registration via protected DB function creating auth account + business + owner profile (role not self-assignable); Supabase Auth with session persistence, protected routes, password reset; users cannot write own role; staff linking requires prior registration with that email; deactivation revokes access immediately; plain-language validation errors throughout.
- **Stage 4 (live data wiring) complete; build and code checks pass:**
  - Products (owner only): create/edit/delete with confirmation, record deliveries, stock changes auto-logged, In/Low/Out-of-stock badges.
  - Record Sale: search catalogue, build sale with live total, complete via atomic DB function; oversell refused with plain message.
  - Stock Movements: permanent searchable/filterable history with correction flow requiring written reason.
  - Dashboard: live product counts, low-stock alerts, today's sales/revenue, new-business welcome checklist.
  - Reports: revenue/items/sales/average for today/week/month, per-day bar chart, top-5 products — computed from real data.
  - Role enforcement respected across all pages.
- No fake/test rows; data created only through real usage. Manual checklists (auth, inventory math, transactional/concurrent sales, reports isolation, usability/mobile/empty states) in `TESTING.md`.
- Roadmap stages 0–10; each stage passes before next. Next: Stage 5 — Docker packaging, public deployment, full test checklist run.

## Open questions & assumptions

- User has not yet manually verified Stage 4 in the running app (register business, add product, record sale, check dashboard/history).
- Minor Stage 3 polish possibly outstanding: staff-table loading state, DB function smoke test, final verification run.
- Two-role model (`owner`/`staff`) assumed sufficient for MVP.
- Assumed internet available (no offline mode); paid-immediate sales only; whole units only; single shop location; on-screen records suffice (no printed receipts); no supplier-credit tracking.
- Business validation questions (12) drafted for a real shop owner; answers on offline support, credit/tabs, fractional units, multi-location could change MVP scope — revisit before later stages.