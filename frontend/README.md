# POS Cafe — React Frontend

A complete restaurant Point of Sale frontend built with **React 18 + Vite + Tailwind CSS**.

## Tech Stack

| Layer | Library |
|---|---|
| Framework | React 18 |
| Build tool | Vite 5 |
| Styling | Tailwind CSS 3 |
| Routing | React Router v6 |
| Server state | TanStack Query v5 |
| Client state | Zustand v4 |
| HTTP client | Axios |
| Charts | Recharts |
| Icons | Lucide React |
| Notifications | React Hot Toast |
| Fonts | DM Sans (Google Fonts) |

## Project Structure

```
src/
├── api/
│   ├── client.js          # Axios instance + auth interceptors
│   └── index.js           # All API functions (auth, products, orders, etc.)
├── store/
│   ├── authStore.js        # Auth token + user (persisted)
│   ├── cartStore.js        # Cart items, table, totals
│   └── sessionStore.js     # Active POS session (persisted)
├── hooks/
│   ├── useSession.js       # Open/close session mutations
│   └── useKDSWebSocket.js  # WebSocket connection for KDS
├── utils/
│   └── index.js            # formatCurrency, formatDateTime, statusColor, cn()
├── components/
│   ├── ui/
│   │   └── index.jsx       # Button, Badge, Input, Modal, Toggle, StatCard, etc.
│   ├── layout/
│   │   └── AppLayout.jsx   # Sidebar + outlet
│   └── pos/
│       ├── FloorPlan.jsx   # TableCard + FloorTabs
│       ├── ProductGrid.jsx # Product browsing with search + category filter
│       ├── CartPanel.jsx   # Order cart with qty controls + totals
│       └── PaymentModal.jsx# Payment method selection + UPI QR
└── pages/
    ├── LoginPage.jsx
    ├── SignupPage.jsx
    ├── POSPage.jsx          # Main terminal (floor → products → cart)
    ├── KDSPage.jsx          # Kitchen Display (3-column kanban + WebSocket)
    ├── DashboardPage.jsx    # Sales stats + charts + recent orders
    ├── ProductsPage.jsx     # CRUD for products + categories
    ├── FloorsPage.jsx       # Floor + table management
    ├── SessionsPage.jsx     # Session history
    ├── PaymentMethodsPage.jsx # Configure cash/card/UPI
    └── CustomerDisplayPage.jsx # Separate window for customers
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:
```
VITE_API_BASE_URL=http://localhost:8000
```

### 3. Start the backend (FastAPI)

Make sure your FastAPI backend is running on port 8000:
```bash
uvicorn app.main:app --reload --port 8000
```

### 4. Start the frontend

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Production build

```bash
npm run build
npm run preview
```

## Key Features

- **POS Terminal**: Floor plan → table selection → product browsing → cart → checkout
- **Kitchen Display**: Real-time WebSocket Kanban (To Cook → Preparing → Completed)
- **Dashboard**: Sales stats, hourly bar chart, payment method pie chart, order history
- **Products**: Full CRUD with category filter, variants support
- **Floors & Tables**: Visual layout management
- **Payment**: Cash / Card / UPI QR with auto-generated QR code from backend
- **Customer Display**: Opens in separate window via BroadcastChannel API
- **Auth**: JWT-based login/signup with role support (cashier/manager/admin/kitchen)

## Backend API

All calls proxy through `/api` → `http://localhost:8000` (configurable in `vite.config.js`).

See `src/api/index.js` for all endpoint definitions.
