import { useCallback, useEffect, useMemo, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import type { ColDef } from "ag-grid-community";
import { Activity, ArrowDownRight, ArrowUpRight, Bot, ChartNoAxesCombined, CircleHelp, Clock3, LayoutDashboard, RefreshCw, Search, Send, Settings2, ShieldCheck, WalletCards, Zap } from "lucide-react";

type Rfq = {
  id: string; rfqCode: string; counterparty: string; product: "IRS"|"OIS";
  currency: string; tenor: string; direction: "PAY_FIXED"|"RECEIVE_FIXED";
  notional: number; status: string; spreadBps: number|null; requestedAt: string;
};
type Market = { usd5y:number; usd2y:number; eur10y:number; gbp1y:number; updatedAt:string };
const API = "https://smart-trade-ai-38kk.onrender.com";

const money = (n:number) => new Intl.NumberFormat("en-US", {style:"currency",currency:"USD",maximumFractionDigits:0}).format(n);
const initialMarket: Market = { usd5y:4.125, usd2y:4.02, eur10y:2.48, gbp1y:4.31, updatedAt:new Date().toISOString() };

export default function App() {
  const [rfqs,setRfqs] = useState<Rfq[]>([]);
  const [market,setMarket] = useState<Market>(initialMarket);
  const [selected,setSelected] = useState<Rfq|null>(null);
  const [spread,setSpread] = useState("15.0");
  const [loading,setLoading] = useState(true);
  const [connected,setConnected] = useState(false);
  const [notice,setNotice] = useState("Welcome to SmartTrade AI paper trading.");
  const [agentInput,setAgentInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agentResponse, setAgentResponse] = useState<string>("");
  
  const askAI = async () => {
    if (!agentInput.trim()) return;
  
    setIsLoading(true);
    setAgentResponse("");
  
    try {
      const response = await fetch("http://localhost:4000/api/ai/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: agentInput }),
      });
  
      const data = await response.json();
  
      if (!response.ok) {
        throw new Error(data.error || "AI request failed");
      }
  
      setAgentResponse(data.result);
    } catch (error) {
      setAgentResponse(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const load = useCallback(async () => {
    try {
      const [r,m] = await Promise.all([fetch(`${API}/api/rfqs`),fetch(`${API}/api/market`)]);
      if (!r.ok || !m.ok) throw new Error("API unavailable");
      setRfqs(await r.json()); setMarket(await m.json()); setLoading(false);
    } catch { setNotice("Cannot reach API. Start the backend on port 4000."); setLoading(false); }
  },[]);

  useEffect(() => { void load(); },[load]);
  useEffect(() => {
    const ws = new WebSocket("wss://smart-trade-ai-38kk.onrender.com");
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.type === "MARKET_TICK") setMarket(msg.data);
      if (msg.type === "RFQ_UPDATED") setRfqs(old => old.map(r => r.id === msg.data.id ? msg.data : r));
    };
    return () => ws.close();
  },[]);

  const columnDefs = useMemo<ColDef<Rfq>[]>(() => [
    { field:"rfqCode", headerName:"RFQ ID", minWidth:115, pinned:"left" },
    { field:"counterparty", minWidth:155 },
    { field:"product", maxWidth:95 },
    { field:"currency", maxWidth:95 },
    { field:"tenor", maxWidth:90 },
    { field:"direction", headerName:"Direction", minWidth:135, valueFormatter:p=>p.value==="PAY_FIXED"?"Pay fixed":"Receive fixed" },
    { field:"notional", headerName:"Notional", minWidth:140, valueFormatter:p=>money(p.value), cellClass:"numeric" },
    { field:"spreadBps", headerName:"Spread (bps)", minWidth:125, valueFormatter:p=>p.value == null ? "—" : Number(p.value).toFixed(2) },
    { field:"status", minWidth:115, cellRenderer:(p:any)=><span className={`status status-${String(p.value).toLowerCase()}`}>{p.value}</span> },
    { field:"requestedAt", headerName:"Received", minWidth:125, valueFormatter:p=>new Date(p.value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }
  ],[]);

  const createQuote = async () => {
    if (!selected) return;
    const spreadBps = Number(spread);
    if (!Number.isFinite(spreadBps)) { setNotice("Enter a valid spread."); return; }
    try {
      const response = await fetch(`${API}/api/rfqs/${selected.id}/quote`, {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({spreadBps})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Quote failed");
      setNotice(`Quote draft created for ${selected.rfqCode}: ${spreadBps.toFixed(2)} bps.`);
      setSelected(data.rfq);
    } catch(e) { setNotice(e instanceof Error ? e.message : "Unable to create quote."); }
  };

  const sendAgentMessage = () => {
    if (!agentInput.trim()) return;
    setNotice(`Agent integration is next milestone. Your request: "${agentInput.trim()}"`);
    setAgentInput("");
  };

  const pending = rfqs.filter(r=>r.status==="PENDING").length;
  const quoted = rfqs.filter(r=>r.status==="QUOTED").length;
  const totalNotional = rfqs.reduce((sum,r)=>sum+r.notional,0);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Activity size={19}/></div><div><b>SMARTTRADE</b><small>INSTITUTIONAL</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>
        <a className="nav-item active"><LayoutDashboard size={17}/> Trading overview</a>
        <a className="nav-item"><ChartNoAxesCombined size={17}/> RFQ blotter <span className="nav-count">{rfqs.length}</span></a>
        <a className="nav-item"><WalletCards size={17}/> Positions</a>
        <a className="nav-item"><Bot size={17}/> AI copilot <span className="soon">SOON</span></a>
      </nav>
      <div className="sidebar-bottom">
        <div className="environment"><span className="pulse-dot"/> PAPER TRADING</div>
        <a className="nav-item"><Settings2 size={17}/> Settings</a>
        <div className="user-chip"><div className="avatar">SD</div><div><b>Trader Workspace</b><small>Demo environment</small></div></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="breadcrumb">Markets <span>/</span> <b>Trading overview</b></div>
        <div className="top-actions"><span className={`connection ${connected?"online":""}`}><i/> {connected?"STREAM CONNECTED":"CONNECTING"}</span><button className="icon-btn" onClick={()=>void load()} title="Refresh"><RefreshCw size={16}/></button><div className="avatar">SD</div></div>
      </header>
      <section className="page-heading">
        <div><div className="eyebrow">ELECTRONIC TRADING PLATFORM</div><h1>Trading overview</h1><p>Monitor your IRS and OIS request-for-quote activity.</p></div>
        <div className="heading-right"><span className="live-pill"><span/> SIMULATED LIVE DATA</span><div className="date-label"><Clock3 size={14}/> {new Date().toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short",year:"numeric"})}</div></div>
      </section>

      <section className="market-strip">
        <MarketTile label="USD SOFR 5Y" value={`${market.usd5y.toFixed(4)}%`} change="LIVE SIM" positive/>
        <MarketTile label="USD SOFR 2Y" value={`${market.usd2y.toFixed(4)}%`} change="LIVE SIM"/>
        <MarketTile label="EUR 10Y" value={`${market.eur10y.toFixed(4)}%`} change="LIVE SIM" positive/>
        <MarketTile label="GBP SONIA 1Y" value={`${market.gbp1y.toFixed(4)}%`} change="LIVE SIM"/>
      </section>

      <section className="metric-grid">
        <Metric title="Total RFQs" value={String(rfqs.length).padStart(2,"0")} subtitle="All incoming requests" icon={<Activity size={17}/>} />
        <Metric title="Pending RFQs" value={String(pending).padStart(2,"0")} subtitle="Awaiting a quote" icon={<Clock3 size={17}/>} accent="amber"/>
        <Metric title="Quotes prepared" value={String(quoted).padStart(2,"0")} subtitle="Paper quote drafts" icon={<ShieldCheck size={17}/>} accent="green"/>
        <Metric title="RFQ notional" value={money(totalNotional)} subtitle="Aggregate requested notional" icon={<WalletCards size={17}/>} />
      </section>

      <section className="content-grid">
        <div className="panel blotter-panel">
          <div className="panel-header"><div><h2>RFQ blotter</h2><p>Incoming interest rate swap requests</p></div><div className="panel-tools"><span className="count-badge">{rfqs.length} REQUESTS</span><button className="icon-btn" onClick={()=>void load()}><RefreshCw size={15}/></button></div></div>
          <div className="grid-wrap ag-theme-quartz">
            <AgGridReact rowData={rfqs} columnDefs={columnDefs} defaultColDef={{sortable:true,filter:true,resizable:true}} rowSelection={{mode:"singleRow",enableClickSelection:true}} onRowClicked={e=>{setSelected(e.data ?? null); if(e.data?.spreadBps!=null)setSpread(String(e.data.spreadBps));}} animateRows />
          </div>
          <div className="grid-footer"><span>{loading?"Loading RFQs…":`Showing ${rfqs.length} requests`}</span><span>Click a row to open its quote ticket</span></div>
        </div>

        <div className="right-column">
          <div className="panel ticket-panel">
            <div className="panel-header"><div><h2>Quote ticket</h2><p>{selected?selected.rfqCode:"Select an RFQ to begin"}</p></div><span className="ticket-icon"><Zap size={17}/></span></div>
            {selected ? <div className="ticket-body">
              <div className="instrument-line"><span className="instrument-tag">{selected.product}</span><b>{selected.currency} · {selected.tenor}</b></div>
              <div className="ticket-row"><span>Counterparty</span><b>{selected.counterparty}</b></div>
              <div className="ticket-row"><span>Direction</span><b>{selected.direction==="PAY_FIXED"?"Pay fixed":"Receive fixed"}</b></div>
              <div className="ticket-row"><span>Notional</span><b>{money(selected.notional)}</b></div>
              <label className="field-label" htmlFor="spread">Quote spread (basis points)</label>
              <div className="spread-input"><input id="spread" type="number" step="0.1" value={spread} onChange={e=>setSpread(e.target.value)}/><span>bps</span></div>
              <button className="primary-btn" onClick={()=>void createQuote()} disabled={selected.status==="ACCEPTED"||selected.status==="EXPIRED"}>Create paper quote <ArrowUpRight size={16}/></button>
              <p className="ticket-disclaimer">Creates a simulated quote draft only. No market order is sent.</p>
            </div> : <div className="empty-ticket"><div className="empty-icon"><Search size={21}/></div><b>No RFQ selected</b><span>Select a row in the blotter to view details and prepare a quote.</span></div>}
          </div>

          <div className="panel agent-panel">
  <div className="panel-header">
    <h2>AI Trading Copilot</h2>
  </div>

  <div className="agent-preview">
    <div className="bot-avatar">AI</div>
    <p>Ask me anything about IRS, OIS, swaps or market rates.</p>
  </div>

  <div className="agent-input">
    <input
      value={agentInput}
      onChange={(e) => setAgentInput(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") askAI();
      }}
      placeholder="Ask your trading question..."
    />

    <button onClick={askAI} disabled={isLoading}>
      {isLoading ? "Thinking..." : "Ask AI"}
    </button>
  </div>

  {agentResponse && (
    <div className="agent-response">
      <strong>AI Response</strong>
      <p>{agentResponse}</p>
    </div>
  )}
</div>
        </div>
      </section>
      <footer className="status-footer"><span>{notice}</span><span>SMARTTRADE AI · BUILD 0.1.0</span></footer>
    </main>
  </div>;
}

function MarketTile({label,value,change,positive}:{label:string;value:string;change:string;positive?:boolean}) {
  return <div className="market-tile"><span>{label}</span><div><b>{value}</b><small className={positive?"market-up":""}>{positive?<ArrowUpRight size={12}/>:<ArrowDownRight size={12}/>} {change}</small></div></div>;
}
function Metric({title,value,subtitle,icon,accent=""}:{title:string;value:string;subtitle:string;icon:React.ReactNode;accent?:string}) {
  return <div className="metric-card"><div className={`metric-icon ${accent}`}>{icon}</div><span className="metric-title">{title}</span><b className="metric-value">{value}</b><small>{subtitle}</small></div>;
}
