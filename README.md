# SmartTrade AI — IRS/OIS Paper Trading Platform

Milestone 1 starter: React + TypeScript + AG Grid frontend, Node/Express API, WebSocket simulated market feed, and PostgreSQL schema.

> **Safety:** This is a paper-trading demo. Market values are simulated, quote drafts are not executable orders, and no broker or venue is connected.

## Requirements

- Node.js 20+
- npm
- Docker Desktop (optional for starting PostgreSQL)

## 1. Start the backend

Open a terminal:

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Backend: http://localhost:4000  
Health check: http://localhost:4000/api/health  
RFQs: http://localhost:4000/api/rfqs

The first milestone deliberately uses in-memory demo RFQs and market data. Restarting the backend resets quote changes.

## 2. Start the frontend

Open a second terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## 3. Start PostgreSQL (schema foundation)

From the project root:

```bash
docker compose up -d postgres
```

The database is available at `localhost:5432`:
- database: `smarttrade`
- username: `smarttrade`
- password: `smarttrade_dev`

The schema is applied on first initialization. This milestone does not yet persist application data to PostgreSQL; database repository integration is the next backend milestone.

To stop the database:

```bash
docker compose down
```

To remove the local database volume too (destructive):

```bash
docker compose down -v
```

## Current features

- RFQ blotter with sorting and filtering
- Click an RFQ to load the quote ticket
- Create a paper quote draft with spread validation
- Simulated market rates update over WebSocket every two seconds
- Summary cards and connection status

## Troubleshooting

- If the UI says it cannot reach the API, ensure the backend is running on port 4000.
- If port 4000 or 5173 is already in use, stop the other process or change the port.
- If AG Grid package versions change, keep `ag-grid-community` and `ag-grid-react` on the same major version.

## Next milestones

1. Persist RFQs and quote drafts in PostgreSQL.
2. Add a deterministic pricing/risk service and richer RFQ generation.
3. Connect Claude through a server-side agent endpoint and narrowly scoped tools.
4. Add authentication, audit trails, approval workflows, tests and deployment.
