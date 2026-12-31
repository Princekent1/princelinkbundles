"use client";
import { useEffect, useMemo, useState } from "react";

type Bundle = { _id: string; network: string; name: string; priceGhs: number; [k: string]: any };
const NETWORKS = ["mtn", "mashup", "telecel", "airteltigo"];
const cost = (b?: Bundle) => {
  if (!b) return 0;
  const keys = Object.keys(b).filter(k => typeof b[k] === "number" && !/fee|markup|commission/i.test(k));
  const key = keys.find(k => /cost/i.test(k)) ?? keys.find(k => /provider.*price|wholesale/i.test(k));
  return key ? (b[key] < 50 ? b[key] * 100 : b[key]) : 0;
};

export default function SellPage() {
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [network, setNetwork] = useState("mtn");
  const [bundleId, setBundleId] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/v1/admin/bundles").then(r => r.json()).then(d => setBundles(d.bundles ?? []));
  }, []);

  const list = useMemo(() => bundles.filter(b => b.network === network).sort((a, b) => (a.volumeMb ?? parseFloat(a.name)) - (b.volumeMb ?? parseFloat(b.name))), [bundles, network]);
  const selected = bundles.find(b => b._id === bundleId);

  useEffect(() => {
    if (list[0]) { setBundleId(list[0]._id); setAmount(String(cost(list[0]) / 100)); }
  }, [network, bundles]);

  async function sell() {
    if (!confirm(`Send ${selected?.name} ${network.toUpperCase()} to ${phone} for GHS ${amount}?`)) return;
    setLoading(true); setMsg("");
    const res = await fetch("/api/v1/admin/sell", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bundleId, customerPhone: phone, amountGhs: Math.round(parseFloat(amount) * 100) }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) { setMsg(data.message ?? "Failed"); return; }
    setMsg(data.error ? `Order ${data.reference}: ${data.error}` : `Sent! ${data.bundleName} to ${data.customerPhone} (${data.reference}) - ${data.status}`);
    setPhone("");
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 16 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Sell Data</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {NETWORKS.map(n => (
          <button key={n} onClick={() => setNetwork(n)} style={{ padding: "8px 14px", borderRadius: 999, border: "1px solid #ccc", background: network === n ? "#111" : "#fff", color: network === n ? "#fff" : "#111", textTransform: "capitalize" }}>{n}</button>
        ))}
      </div>
      <label>Bundle</label>
      <select value={bundleId} onChange={e => { setBundleId(e.target.value); const b = bundles.find(x => x._id === e.target.value); if (b) setAmount(String(cost(b) / 100)); }} style={{ width: "100%", padding: 12, margin: "6px 0 12px", border: "1px solid #ccc", borderRadius: 8 }}>
        {list.map(b => <option key={b._id} value={b._id}>{b.name} - GHS {(cost(b) / 100).toFixed(2)}</option>)}
      </select>
      {selected && <p style={{ marginBottom: 12 }}>Provider price: <b>GHS {(cost(selected) / 100).toFixed(2)}</b></p>}
      <label>Customer number</label>
      <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="0241234567" inputMode="tel" style={{ width: "100%", padding: 12, margin: "6px 0 12px", border: "1px solid #ccc", borderRadius: 8 }} />
      <label>Amount paid (GHS)</label>
      <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" style={{ width: "100%", padding: 12, margin: "6px 0 16px", border: "1px solid #ccc", borderRadius: 8 }} />
      <button onClick={sell} disabled={loading || !bundleId || phone.length < 10} style={{ width: "100%", padding: 14, borderRadius: 8, background: "#16a34a", color: "#fff", fontWeight: 700, opacity: loading ? 0.6 : 1 }}>
        {loading ? "Sending..." : "Send Data"}
      </button>
      {msg && <p style={{ marginTop: 16 }}>{msg}</p>}
    </div>
  );
}
