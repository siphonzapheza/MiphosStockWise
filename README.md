# StockWise

Stock and sales management for small retail businesses. Track inventory, record sales,
monitor stock levels, and see basic business performance — all in one place.

## Current status: Stage 4 — inventory and sales fully connected

Everything is now live against the database:

- **Products (owner):** add, edit, delete, and record stock deliveries. Starting stock and
  deliveries are logged as stock movements automatically. Low-stock and out-of-stock
  badges show at a glance.
- **Record Sale (everyone):** search the catalogue, build the sale with a running total,
  and complete it — the database reduces stock, writes the receipt and logs the movement
  in one atomic operation. Selling more than the shelf holds is refused with a clear
  message, and two people selling the last unit at once cannot oversell.
- **Stock Movements (everyone):** the permanent history of every change, searchable and
  filterable by type, plus a stock-correction flow that requires a written reason.
- **Dashboard (everyone):** live counts of products, low-stock alerts, today's sales and
  revenue, and a welcome checklist for brand-new businesses.
- **Reports (everyone):** revenue, items sold, sales count and average sale for today /
  this week / this month, plus sales-per-day bars and top-products ranking — all computed
  from your real sales.

Password reset, sign-up and role-based access (from Stage 3) remain in place.


## Tech stack

- [React](https://react.dev) + JavaScript
- [Vite](https://vitejs.dev) — development server and production bundler
- [Tailwind CSS](https://tailwindcss.com) — styling / design system
- [React Router](https://reactrouter.com) — page navigation
- [Lucide React](https://lucide.dev) — icons

## Getting started

Requirements: Node.js 18 or newer.

```bash
npm install     # download dependencies
npm run dev     # start the app at http://localhost:5173
```

Other commands:

```bash
npm run build   # create a production build in dist/
npm run preview # serve the production build locally
npm run lint    # check code quality with ESLint
```

## Project structure

```
src/
├── main.jsx                  # Entry point: mounts React into the page
├── App.jsx                   # All routes and page addresses
├── index.css                 # Tailwind entry + base styles
│
├── components/
│   ├── layout/               # Page shells shared by many pages
│   │   ├── AppLayout.jsx     #   Sidebar + header wrapper for app pages
│   │   ├── AuthLayout.jsx    #   Split-screen wrapper for sign in / sign up
│   │   ├── Sidebar.jsx       #   Dark navy navigation (drawer on mobile)
│   │   └── Header.jsx        #   Page title + signed-in user area
│   │
│   └── ui/                   # Reusable design-system pieces
│       ├── Button.jsx        #   Buttons (primary / secondary / danger / ghost)
│       ├── Card.jsx          #   White content panels with headers
│       ├── SummaryCard.jsx   #   Dashboard stat card
│       ├── DataTable.jsx     #   Table with columns + built-in empty state
│       ├── FormFields.jsx    #   Input, Select, Textarea with labels & errors
│       ├── SearchInput.jsx   #   Search box + dropdown filter
│       ├── Modal.jsx         #   Dialogs, incl. ConfirmDialog for destructive actions
│       ├── Alert.jsx         #   Inline success / error / warning / info messages
│       ├── Toast.jsx         #   Pop-up notifications (ToastProvider)
│       ├── toastContext.js   #   useToast() hook used to show notifications
│       ├── Badge.jsx         #   Small status pills (roles, active/inactive)
│       ├── EmptyState.jsx    #   Friendly "nothing here yet, do this next" blocks
│       ├── ErrorState.jsx    #   "Something went wrong" blocks with retry
│       └── Spinner.jsx       #   Loading indicators
│
├── lib/                      # App plumbing
│   ├── supabase.js           #   Single Supabase client (reads env vars)
│   ├── AuthProvider.jsx      #   Tracks the signed-in user + their profile/role
│   └── errors.js             #   Turns technical errors into friendly messages
│
└── pages/                    # One file per screen
    ├── Login.jsx             # Sign in
    ├── Register.jsx          # Owner + business account creation
    ├── ResetPassword.jsx     # "Forgot password" email flow
    ├── UpdatePassword.jsx    # Set a new password from the reset email
    ├── Dashboard.jsx         # Overview: summary cards, low-stock alerts, setup steps
    ├── Products.jsx          # Product catalogue: list, search, add-product dialog
    ├── RecordSale.jsx        # Two-panel sale screen: pick products + running total
    ├── StockMovements.jsx    # Audit log of every stock change
    ├── Reports.jsx           # Totals by period + top products (empty until data exists)
    ├── StaffManagement.jsx   # Owner-only team list + invite dialog
    ├── Settings.jsx          # Business details + danger zone
    └── NotFound.jsx          # 404 page
```

### How the pieces fit together

- **Routing:** `App.jsx` maps addresses to pages. `/login` and `/register` use the
  split-screen auth layout; all other pages sit inside `AppLayout`, which provides the
  sidebar and header automatically. `ProtectedRoute` redirects signed-out visitors to
  sign-in and shows an "owners only" message to staff on owner pages.
- **Authentication:** `lib/AuthProvider.jsx` watches the Supabase session, loads the
  signed-in user's profile (role, business, name) and shares it with every page through
  the `useAuth()` hook.
- **Design system:** pages never write raw styles for common pieces — they compose the
  components in `components/ui/`. Colours and shadows live in `tailwind.config.js`
  (dark navy `primary` scale, green `accent` for highlights).
- **Notifications:** any component can call `useToast()` (from `toastContext.js`) to
  show a pop-up message that auto-dismisses after 5 seconds.

## Docker

Docker Compose runs the Vite development container on http://localhost:5173:

```bash
cp .env.example .env
docker compose up --build
```

Build and run the production Nginx container on http://localhost:8080:

```bash
docker build \
  --build-arg VITE_SUPABASE_URL="https://your-project.supabase.co" \
  --build-arg VITE_SUPABASE_ANON_KEY="your-publishable-anon-key" \
  -t stockwise:local .
docker run -d --name stockwise -p 8080:8080 stockwise:local
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for Docker installation, logs, hosting, Supabase,
and live verification instructions.

## Environment variables

The app reads two variables from `.env` (never committed):

- `VITE_SUPABASE_URL` — the project's Supabase address.
- `VITE_SUPABASE_ANON_KEY` — the publishable browser key. This key is safe to expose:
  all data access is locked down by Row Level Security in the database itself. The
  secret service-role key is never used in frontend code.

## Roadmap

Stage 7 complete: Docker packaging and deployment preparation done — see
`DEPLOYMENT.md` for build, run, and hosting instructions. Remaining: push to GitHub,
deploy to the chosen host, and verify the live URL.
