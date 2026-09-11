# VioletPro Admin — React Frontend (company-frontend)

React 18 + TypeScript (strict) + Vite frontend for the Laravel 12 API
(`../company-backend`). A faithful migration of all 15 legacy admin
screens (`../company`), per the decisions in `../MIGRATION-MATRIX.md`.

**Status: feature-complete, fully branded (official VioletPro identity),
clean production build, 0 npm vulnerabilities.**

## Stack

| Component | Version |
|---|---|
| React | 18.3 |
| TypeScript | 5.6 (strict) |
| Vite | 8.2.2 |
| Tailwind CSS | 3.4 (VioletPro design tokens) |
| react-router-dom | 7.18.3 (patched) |
| State | React Context + hooks only — no Redux by design |

## Brand identity (VioletPro)

Tailwind tokens live in `tailwind.config.cjs` (`violetpro.*`) and are
mirrored as CSS variables in `src/styles/global.css` — every color in
the app derives from them:

| Token | Value | Use |
|---|---|---|
| `violetpro.navy` | `#1B1E3B` | dark topbar, sidebar, table headers |
| `violetpro.deep` | `#22285C` | headings, hover surfaces |
| `violetpro.yellow` | `#FFDF00` | utility bar, active indicators, gold CTAs |
| `violetpro.gold` | `#F5C832` | accents, active badges |
| `violetpro.blue` | `#2B429A` | primary buttons, links |
| `violetpro.accent` | `#3B52A4` | hover/focus states |
| `violetpro.lightBg` / `cardBg` / `darkBg` / `border` | `#F8FAFC` / `#FFFFFF` / `#0D0F1D` / `#E2E8F0` | surfaces |

Typography: **Inter / Poppins** (Google Fonts, `display=swap`). Brand
assets: official `logo.png` migrated to `public/assets/legacy/` and
used by the `VioletProLogo` component (wordmark: "Violet" navy +
"Pro" blue; tagline: **Designed To Last**).

The app shell: navy topbar flush at the viewport top (hamburger,
logo lockup, company switcher, profile pill) over a navy sidebar with
yellow active indicators. Below `md` (768px) the sidebar becomes an
off-canvas drawer with a backdrop; stat cards stack 1→2→4 columns;
tables scroll horizontally inside their cards (body never scrolls
sideways).

## Local development

```bash
# 1. Backend (terminal 1) — XAMPP MySQL must be running
cd ../company-backend
php artisan serve --host=127.0.0.1 --port=8000

# 2. Frontend (terminal 2)
cd ../company-frontend
npm install        # first run only
npm run dev        # serves on http://localhost:3000
```

Open http://localhost:3000 and sign in with the **legacy credentials**
(password for all: `password`):

| Username | Role | Sees |
|---|---|---|
| `admin` | super admin | everything (bypass) |
| `violet` | admin employee | everything (all 50 permissions) |
| `admin company` | admin company | own-company data only (44 permissions) |

> `admin company` contains a space — type it exactly. These are the
> imported legacy accounts, live from the unified `company_adminstration`
> database.

## Scripts

- `npm run dev` — dev server (port 3000)
- `npm run build` — `tsc -b` strict typecheck + production build
- `npm run preview` — serve the production build

## Environment

`.env.development` (no secrets — `VITE_*` values are public by design):

```
VITE_API_BASE_URL=http://localhost:8000/api
VITE_API_ORIGIN=http://localhost:8000
```

## Migrated screens (15)

| Route | Module | Route | Module |
|---|---|---|---|
| `/login` | Login — throttle-aware, 422 field mapping | `/mission` | Mission (site-scoped) |
| `/` | Dashboard — 4 derived stat cards, Latest Sites, permission-gated Quick Actions | `/vision` | Vision (site-scoped) |
| `/users` | Users — role-dependent options, permission accordion, status toggle, optional password | `/product-categories` | Categories (site-scoped) |
| `/companies` | Companies — CRUD + status + **guarded delete** | `/products` | Products — category-site integrity, main + 3 sub-image uploads |
| `/company-info` | Site manager — single-active-per-company rules | `/contact-messages` | Inbox — status (super-admin only, legacy parity), delete |
| `/about` `/services` `/impacts` | Pool modules — site multi-select | `/gallery` | Gallery — no status toggle (legacy parity) |
| `/faq` | FAQ (site-scoped) | | |

Every screen: loading · empty · submitting · error · permission-gated
states; create/edit in modals (legacy parity); SweetAlert-style confirms
and 2-second success toasts.

## Architecture

```
src/
  api/         client.ts (axios + 401/403/422/429 interceptors)
               endpoints.ts (fully typed API surface)
  components/  DataTable (client search/sort/paginate — exact, no
               server pagination), Modal, ConfirmDialog, Toast,
               FormField (+422 field errors), StatusToggle,
               ImageUpload (two-step), PoolModulePage (About/Services/
               Impacts factory), SiteModulePage (6 site-scoped modules
               factory — one implementation, no duplication)
  config/      constants.ts (50 canonical permission strings),
               navigation.tsx (sidebar groups)
  hooks/       useAuth, usePermissions (super-admin bypass)
  layouts/     AppLayout — VioletPro brand, fixed dark topbar, company
               switcher, collapsible dark sidebar (state persisted),
               logout in sidebar footer
  pages/       15 screens
  routes/      router.tsx + guards (RequireAuth no-flicker bootstrap,
               RequirePermission → 403 screen)
  store/       authStore (login vs /me shape normalization),
               companyScopeStore (client-side company filter, D#6)
  types/       api.ts — all API models with exact legacy field casing
  utils/       resolveImageUrl — uploads/ | legacy | placeholder,
               per-segment URI encoding
```

### Key contracts

- **Auth**: Bearer token in localStorage; single-session (login
  elsewhere → 401 → graceful purge + redirect); 403 → toast, never
  logout; login throttling (429) surfaced.
- **Permissions**: `usePermissions()` mirrors backend
  `User::hasPermission()` including the super-admin bypass. UI gating
  only — the backend is authoritative.
- **Tenancy**: server scoping + client-side company-switcher filter
  (exact because list responses are complete arrays).
- **Images**: two-step upload — `POST /api/uploads` → `path` → attach
  to form. `resolveImageUrl()` resolves legacy bare filenames to
  `/storage/assets/...` and product-category names to
  `/storage/uploads/product_categories/...` — all migrated assets
  render with zero 404s.
- **Parity**: table columns and form fields match the legacy screens
  1:1 (incl. all 9 Company Info title columns, Products title + sub
  images, and owning-company columns on pool modules and Mission).

## Provenance

- Backend: `../company-backend` (sole backend source of truth)
- Legacy app: `../company` (read-only reference; retire after
  user-acceptance walkthrough)
- Decisions & inventory: `../MIGRATION-MATRIX.md`
