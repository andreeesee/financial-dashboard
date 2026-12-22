# Credit Card Tracker (Financial Dashboard)

Self-hosted credit card statement & payment dashboard backed by Google Sheets (via Apps Script Web App) and local SQLite persistence (`node:sqlite`, zero runtime npm dependencies).

## Features
- **Live Google Sheets Sync** — Multi-sheet source manager (`Sources` modal) with built-in Apps Script generator, connection tester, and per-sheet SQLite namespacing.
- **KPI Overview & Payoff Progress** — Remaining balance, minimum due remaining, active cards & total points, due-this-week count/total, and cycle payoff progress bar.
- **Interactive Charts** — Toggle between **By Card** (horizontal bar chart) and **Over Time** (stacked statement balance vs. min due).
- **Card Tiles** — Custom SVG card artwork, quick filters (`All`, `Unpaid`, `Due Soon`, `Paid`), card selector dropdown, sorting, partial payment tracking with `Pay Min Due` shortcut, and direct **`SOA`** PDF pill links.
- **Statements Table** — Searchable, sortable TanStack Table with CSV export, inline paid toggle, and direct `PDF` links.
- **Paid-Aware Due Date Reminders** — Built-in scheduler (`Asia/Manila`) with UI configuration (`Reminders` modal) supporting **Ntfy** and **Telegram** notifications, automatic skip for paid/zero-balance cards, and deduplication.

## Quick Start (Docker)

```yaml
services:
  cc-tracker:
    image: andreeesee/financial-dashboard:latest
    container_name: cc-tracker
    restart: unless-stopped
    ports:
      - "7030:7030"
    env_file:
      - .env
    volumes:
      - ./data:/data
```

Copy `.env.example` to `.env` and fill in your values (or configure sources and reminders directly from the UI).

## Local Development

```bash
npm install
npm run dev:server   # Node 22 backend on :7030
npm run dev:client   # Vite dev server
```
