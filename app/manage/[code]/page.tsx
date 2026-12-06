"use client";
import Link from "next/link";
import { useEffect, useState, use } from "react";

type Info = { code: string; url: string; title: string; created: number; scans: number };

export default function Manage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [key, setKey] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [dest, setDest] = useState("");
  const [msg, setMsg] = useState("Loading...");
  const [deleted, setDeleted] = useState(false);

  const call = (method: string, body?: object, k = key) =>
    fetch(`/api/qr/${code}`, { method, headers: { "x-edit-key": k, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

  useEffect(() => {
    const k = decodeURIComponent(window.location.hash.replace(/^#k=/, ""));
    setKey(k);
    if (!k) { setMsg("Open this page from your private edit link (it ends with #k=...)."); return; }
    call("GET", undefined, k).then(async (r) => {
      const j = await r.json();
      if (!r.ok) return setMsg(j.error || "Could not load.");
      setInfo(j); setDest(j.url); setMsg("");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setMsg("Saving...");
    const r = await call("PATCH", { url: dest });
    const j = await r.json();
    if (!r.ok) return setMsg(j.error || "Failed.");
    setInfo((i) => (i ? { ...i, url: j.url } : i)); setDest(j.url); setMsg("Saved. The same printed QR now opens the new link.");
  };
  const del = async () => {
    if (!confirm("Delete this changeable QR? The printed code will stop working.")) return;
    const r = await call("DELETE");
    if (r.ok) { setDeleted(true); setInfo(null); setMsg("Deleted."); } else setMsg("Failed to delete.");
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4" style={{ color: "var(--text-primary)" }}>
      <div className="w-full max-w-lg p-6 md:p-8 rounded-2xl border space-y-5" style={{ background: "var(--panel)", borderColor: "var(--panel-border)" }}>
        <Link href="/" className="text-sm" style={{ color: "var(--accent)" }}>&larr; Back to generator</Link>
        <h1 className="text-2xl font-bold">Manage changeable QR <span className="font-mono text-base" style={{ color: "var(--text-muted)" }}>{code}</span></h1>
        {info && !deleted && (
          <>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg border" style={{ borderColor: "var(--panel-border)" }}><div style={{ color: "var(--text-muted)" }}>Total scans</div><div className="text-2xl font-bold">{info.scans}</div></div>
              <div className="p-3 rounded-lg border" style={{ borderColor: "var(--panel-border)" }}><div style={{ color: "var(--text-muted)" }}>Created</div><div className="font-semibold">{new Date(info.created).toLocaleDateString()}</div></div>
            </div>
            <label className="block text-sm font-medium" style={{ color: "var(--text-muted)" }}>Destination link</label>
            <input className="w-full px-4 py-3 rounded-lg outline-none" value={dest} onChange={(e) => setDest(e.target.value)} />
            <div className="flex gap-3">
              <button onClick={save} className="flex-1 py-3 rounded-lg font-semibold border" style={{ borderColor: "var(--accent)", color: "var(--accent)" }}>Save new destination</button>
              <button onClick={del} className="px-4 py-3 rounded-lg font-semibold border border-red-500/40 text-red-500">Delete</button>
            </div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Only a total count is kept. No scanner IP, device or location is stored.</p>
          </>
        )}
        {msg && <p className="text-sm" role="status" style={{ color: "var(--text-muted)" }}>{msg}</p>}
      </div>
    </main>
  );
}
