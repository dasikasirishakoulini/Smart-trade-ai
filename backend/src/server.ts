import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { z } from "zod";
import  OpenAI  from "openai";

type RfqStatus = "PENDING" | "PRICING" | "QUOTED" | "ACCEPTED" | "REJECTED" | "EXPIRED";
type Rfq = {
  id: string; rfqCode: string; counterparty: string; product: "IRS" | "OIS";
  currency: string; tenor: string; direction: "PAY_FIXED" | "RECEIVE_FIXED";
  notional: number; status: RfqStatus; spreadBps: number | null; requestedAt: string;
};

const app = express();
app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://smart-trade-ai-frontend.onrender.com"
  ]
}));
app.use(express.json());

const rfqs: Rfq[] = [
  ["RFQ-1025","Northstar Bank","IRS","USD","5Y","PAY_FIXED",25000000,"PENDING",null],
  ["RFQ-1026","Meridian Capital","OIS","USD","2Y","RECEIVE_FIXED",10000000,"PENDING",null],
  ["RFQ-1027","Apex Markets","IRS","EUR","10Y","PAY_FIXED",50000000,"PRICING",null],
  ["RFQ-1028","Northstar Bank","OIS","GBP","1Y","RECEIVE_FIXED",15000000,"QUOTED",12.5],
  ["RFQ-1029","Meridian Capital","IRS","USD","2Y","PAY_FIXED",7500000,"PENDING",null],
  ["RFQ-1030","Apex Markets","OIS","USD","5Y","RECEIVE_FIXED",32000000,"PENDING",null],
].map((r, i) => ({
  id: `demo-${i+1}`, rfqCode: r[0] as string, counterparty: r[1] as string,
  product: r[2] as "IRS"|"OIS", currency: r[3] as string, tenor: r[4] as string,
  direction: r[5] as "PAY_FIXED"|"RECEIVE_FIXED", notional: r[6] as number,
  status: r[7] as RfqStatus, spreadBps: r[8] as number|null,
  requestedAt: new Date(Date.now() - i * 4 * 60_000).toISOString()
}));

let market = { usd5y: 4.125, usd2y: 4.02, eur10y: 2.48, gbp1y: 4.31, updatedAt: new Date().toISOString() };
const server = createServer(app);
const wss = new WebSocketServer({ server });

function broadcast(payload: unknown) {
  const message = JSON.stringify(payload);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(message);
  });
}

app.get("/api/health", (_req, res) => res.json({ status: "ok", mode: "PAPER_TRADING" }));
app.get("/api/rfqs", (_req, res) => res.json(rfqs));
app.get("/api/market", (_req, res) => res.json(market));

const quoteSchema = z.object({ spreadBps: z.number().min(-100).max(1000) });
app.post("/api/rfqs/:id/quote", (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Spread must be between -100 and 1000 bps." });
  const rfq = rfqs.find(item => item.id === req.params.id);
  if (!rfq) return res.status(404).json({ error: "RFQ not found." });
  if (rfq.status === "ACCEPTED" || rfq.status === "EXPIRED") {
    return res.status(409).json({ error: `Cannot quote an RFQ in ${rfq.status} status.` });
  }
  rfq.spreadBps = parsed.data.spreadBps;
  rfq.status = "QUOTED";
  broadcast({ type: "RFQ_UPDATED", data: rfq });
  res.json({ message: "Quote draft created in paper-trading mode.", rfq });
});

app.get("/api/summary", (_req, res) => {
  res.json({
    totalRfqs: rfqs.length,
    pending: rfqs.filter(r => r.status === "PENDING").length,
    quoted: rfqs.filter(r => r.status === "QUOTED").length,
    notional: rfqs.reduce((sum, r) => sum + r.notional, 0)
  });
});

wss.on("connection", socket => {
  socket.send(JSON.stringify({ type: "CONNECTED", data: { mode: "PAPER_TRADING" } }));
});

setInterval(() => {
  market = {
    ...market,
    usd5y: Number((market.usd5y + (Math.random() - 0.5) * 0.006).toFixed(4)),
    usd2y: Number((market.usd2y + (Math.random() - 0.5) * 0.006).toFixed(4)),
    eur10y: Number((market.eur10y + (Math.random() - 0.5) * 0.004).toFixed(4)),
    gbp1y: Number((market.gbp1y + (Math.random() - 0.5) * 0.004).toFixed(4)),
    updatedAt: new Date().toISOString()
  };
  broadcast({ type: "MARKET_TICK", data: market });
}, 2000);

const port = Number(process.env.PORT || 4000);
server.listen(port, () => console.log(`SmartTrade API listening on http://localhost:${port}`));
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.post("/api/ai/analyze", async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt is required." });

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 150,
    });
    res.json({ result: response.choices[0].message?.content });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "An unknown error occurred." });
  }
});
