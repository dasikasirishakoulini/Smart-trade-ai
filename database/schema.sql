CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS counterparties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS instruments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_type TEXT NOT NULL CHECK (product_type IN ('IRS', 'OIS')),
  currency CHAR(3) NOT NULL,
  tenor TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rfqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_code TEXT NOT NULL UNIQUE,
  counterparty_id UUID REFERENCES counterparties(id),
  instrument_id UUID REFERENCES instruments(id),
  direction TEXT NOT NULL CHECK (direction IN ('PAY_FIXED', 'RECEIVE_FIXED')),
  notional NUMERIC(20,2) NOT NULL CHECK (notional > 0),
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PRICING', 'QUOTED', 'ACCEPTED', 'REJECTED', 'EXPIRED')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id UUID NOT NULL REFERENCES rfqs(id),
  spread_bps NUMERIC(10,4) NOT NULL,
  quote_rate NUMERIC(12,8),
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'EXPIRED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS simulated_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id UUID REFERENCES rfqs(id),
  quote_id UUID REFERENCES quotes(id),
  side TEXT NOT NULL,
  notional NUMERIC(20,2) NOT NULL,
  order_status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO counterparties(name) VALUES
  ('Northstar Bank'), ('Meridian Capital'), ('Apex Markets')
ON CONFLICT (name) DO NOTHING;

INSERT INTO instruments(product_type, currency, tenor, description)
SELECT v.product_type, v.currency, v.tenor, v.description
FROM (VALUES
  ('IRS','USD','5Y','USD Fixed vs SOFR 5Y'),
  ('IRS','EUR','10Y','EUR Fixed vs EURIBOR 10Y'),
  ('OIS','USD','2Y','USD SOFR OIS 2Y'),
  ('OIS','GBP','1Y','GBP SONIA OIS 1Y')
) AS v(product_type,currency,tenor,description)
WHERE NOT EXISTS (
  SELECT 1 FROM instruments i
  WHERE i.product_type=v.product_type AND i.currency=v.currency AND i.tenor=v.tenor
);
