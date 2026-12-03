"use client";
import { useEffect, useState } from "react";
import { Link as LinkIcon, Copy, Check, ExternalLink } from "lucide-react";

type Saved = { code: string; key: string; url: string };
export type Dyn = { shortUrl: string; forUrl: string } | null;

export default function DynamicPanel({ url, valid, dyn, setDyn }: { url: string; valid: boolean; dyn: Dyn; setDyn: (d: Dyn) => void }) {
  const [changeable, setChangeable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [manage, setManage] = useState("");
  const [copied, setCopied] = useState(false);
  const [mine, setMine] = useState<Saved[]>([]);

  useEffect(() => {
    try { setMine(JSON.parse(localStorage.getItem("qr_dynamic_keys") || "[]")); } catch { /* ignore */ }
  }, []);

  const create = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      const short = `${window.location.origin}/r/${j.code}`;
      const next = [{ code: j.code, key: j.key, url: j.url }, ...mine].slice(0, 20);
      localStorage.setItem("qr_dynamic_keys", JSON.stringify(next)); setMine(next);
      setManage(`${window.location.origin}/manage/${j.code}#k=${encodeURIComponent(j.key)}`);
      setDyn({ shortUrl: short, forUrl: url });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const active = dyn && dyn.forUrl === url;

  return (
    <div className="mt-4 p-4 rounded-xl border space-y-3" style={{ borderColor: "var(--panel-border)", background: "var(--accent-soft)" }}>
      <div className="flex items-start gap-2 text-sm">
        <LinkIcon className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--accent)" }} />
        <div className="w-full">
          <div className="font-semibold">Change the link later</div>
          <div className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>Normal QR codes can never change once printed. Turn this on and your QR points to a short link you control. Change where it goes anytime, and see how many times it was scanned.</div>
          <div role="group" aria-label="QR type" className="grid grid-cols-2 gap-1 p-1 rounded-lg border text-xs font-semibold" style={{ borderColor: "var(--panel-border)" }}>
            {[{ v: false, label: "Normal QR (fixed)" }, { v: true, label: "Changeable QR (edit later)" }].map((o) => (
              <button key={String(o.v)} type="button" aria-pressed={changeable === o.v}
                onClick={() => { setChangeable(o.v); if (!o.v) setDyn(null); }}
                className="py-2 px-2 rounded-md transition-all"
                style={changeable === o.v ? { background: "var(--accent)", color: "var(--accent-contrast)" } : { color: "var(--text-muted)" }}>
                {o.label}
              </button>
            ))}
          </div>
          {changeable && <div className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>Only the destination link and a scan counter are stored. Nothing about who scans.</div>}
        </div>
      </div>
      {changeable && !active && (
        <button disabled={!valid || busy} onClick={create} className="w-full py-2.5 rounded-lg text-sm font-semibold border transition-all disabled:opacity-40" style={{ borderColor: "var(--accent)", color: "var(--accent)" }}>
          {busy ? "Creating..." : "Create changeable QR"}
        </button>
      )}
      {changeable && active && (
        <div className="space-y-2 text-xs">
          <div className="font-mono break-all p-2 rounded-lg border" style={{ borderColor: "var(--panel-border)" }}>{dyn!.shortUrl}</div>
          {manage && (
            <>
              <p style={{ color: "var(--text-muted)" }}>Save your private edit link. Anyone with it can change or delete this QR. It is also kept in this browser.</p>
              <div className="flex gap-2">
                <button onClick={() => { navigator.clipboard.writeText(manage); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="flex-1 py-2 rounded-lg border font-semibold flex items-center justify-center gap-1.5" style={{ borderColor: "var(--panel-border)" }}>
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy edit link
                </button>
                <a href={manage} target="_blank" rel="noreferrer" className="flex-1 py-2 rounded-lg border font-semibold flex items-center justify-center gap-1.5" style={{ borderColor: "var(--panel-border)" }}><ExternalLink className="w-3.5 h-3.5" /> Open</a>
              </div>
            </>
          )}
        </div>
      )}
      {err && <p className="text-xs text-red-500" role="alert">{err}</p>}
      {changeable && mine.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer" style={{ color: "var(--text-muted)" }}>My changeable QRs in this browser ({mine.length})</summary>
          <ul className="mt-2 space-y-1">
            {mine.map((m) => (
              <li key={m.code} className="flex justify-between gap-2"><span className="font-mono">{m.code}</span><a style={{ color: "var(--accent)" }} href={`/manage/${m.code}#k=${encodeURIComponent(m.key)}`}>Manage</a></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
