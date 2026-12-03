'use client';
import { useEffect, useRef, useState } from 'react';
import { relativeAgo } from '../../lib/public/anonymise';

// This page is the embed only: the live anonymised dashboard, no marketing copy.
// All copy, the calculator and the CTA live on the Toki /results web page.

const gbp = (n) => `£${Math.round(n || 0).toLocaleString('en-GB')}`;

export default function Live({ initialData = null }) {
  // Seed from server-rendered data so the dashboard shows real numbers on first
  // paint. The effect only blanks and refetches when the user switches range.
  const [data, setData] = useState(initialData && initialData.ok ? initialData : null);
  const [now, setNow] = useState(Date.now());
  const [range, setRange] = useState('this-month');
  const firstRun = useRef(true);

  async function load(r) {
    try {
      const res = await fetch(`/api/public/results?range=${r}`, { cache: 'no-store' });
      const body = await res.json();
      if (body?.ok) setData(body);
    } catch { /* keep last good data */ }
  }

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      // Already have server data for the initial range; only fetch now if it's
      // missing, so the page is never stuck waiting on the client.
      if (!data) load(range);
    } else {
      setData(null);
      load(range);
    }
    const feed = setInterval(() => load(range), 60000); // refresh the feed every minute
    const clock = setInterval(() => setNow(Date.now()), 30000); // keep "x min ago" moving
    return () => { clearInterval(feed); clearInterval(clock); };
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  // When embedded in an iframe (the Toki /results page), post our content height
  // to the parent so the iframe sizes exactly to the dashboard and never leaves
  // an empty gap below it — most visible on mobile, where the content is short.
  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;
    const post = () => {
      const h = Math.ceil(document.documentElement.getBoundingClientRect().height);
      window.parent.postMessage({ tokiHeight: h }, '*');
    };
    post();
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(post);
      ro.observe(document.documentElement);
      if (document.body) ro.observe(document.body);
    }
    window.addEventListener('resize', post);
    // A few delayed posts catch late reflows (web fonts, the chart drawing in).
    const t = setInterval(post, 1000);
    const stop = setTimeout(() => clearInterval(t), 10000);
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', post); clearInterval(t); clearTimeout(stop); };
  }, [data, now, range]);

  const clients = data?.clients || [];
  const totals = data?.totals || { clients: 0, runs: 0, hours: 0, pounds: 0 };
  const ticker = data?.ticker || [];
  const loading = !data;

  return (
    <main className="live live--embed">
      <div className="live-barline">
        <span className="live-live">{data?.isSample ? <span className="live-badge">Sample data</span> : <><span className="live-dot" /> Live</>}</span>
        <div className="live-seg" role="group" aria-label="Period">
          <button type="button" className={range === 'this-month' ? 'on' : ''} onClick={() => setRange('this-month')}>This month</button>
          <button type="button" className={range === 'last-month' ? 'on' : ''} onClick={() => setRange('last-month')}>Last month</button>
        </div>
      </div>

      <section className="live-totals">
        <div className="live-stat"><b className="b">{gbp(totals.pounds)}</b><span>Estimated saved</span></div>
        <div className="live-stat"><b>{Math.round(totals.hours).toLocaleString('en-GB')}</b><span>Hours saved</span></div>
        <div className="live-stat"><b>{totals.runs.toLocaleString('en-GB')}</b><span>Automation runs</span></div>
        <div className="live-stat"><b>{totals.clients}</b><span>Clients live</span></div>
      </section>

      {ticker.length > 0 && (
        <div className="live-ticker" aria-label="Recent automation runs">
          <div className="live-ticker-track">
            {[...ticker, ...ticker].map((t, i) => (
              <span className="live-tick" key={i}><i />{t.label} <em>· {relativeAgo(t.ts, now)}</em></span>
            ))}
          </div>
        </div>
      )}

      <section className="live-card">
        <table className="live-table">
          <thead>
            <tr>
              <th>Client</th>
              <th className="num">Runs</th>
              <th className="num">Time saved</th>
              <th className="num">£ saved</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id}>
                <td>{c.label}</td>
                <td className="num">{c.runs.toLocaleString('en-GB')}</td>
                <td className="num">{c.hours.toFixed(1)} h</td>
                <td className="num">{gbp(c.pounds)}</td>
              </tr>
            ))}
            {!clients.length && <tr><td colSpan="4" style={{ color: 'var(--muted)' }}>{loading ? 'Loading…' : 'No results yet.'}</td></tr>}
          </tbody>
        </table>
      </section>

      {clients.length > 0 && (
        <section className="live-card">
          <Combo clients={clients} />
        </section>
      )}
    </main>
  );
}

function Combo({ clients }) {
  const rows = (clients || []).filter((c) => c.pounds > 0 || c.hours > 0).slice(0, 10);
  if (!rows.length) return null;
  const W = 900;
  const H = 360;
  const padL = 56;
  const padR = 56;
  const padT = 20;
  const padB = 118;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxP = Math.max(1, ...rows.map((r) => r.pounds));
  const maxH = Math.max(1, ...rows.map((r) => r.hours));
  const step = plotW / rows.length;
  const barW = Math.min(44, step * 0.5);
  const centre = (i) => padL + step * i + step / 2;
  const yP = (v) => padT + (1 - (v || 0) / maxP) * plotH;
  const yH = (v) => padT + (1 - (v || 0) / maxH) * plotH;
  const linePts = rows.map((r, i) => `${centre(i)},${yH(r.hours)}`).join(' ');
  return (
    <div>
      <div className="live-key">
        <span><i style={{ background: 'var(--b)' }} /> £ saved</span>
        <span><i style={{ background: 'var(--line-blue)' }} /> Time saved (h)</span>
      </div>
      <svg className="live-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Money and time saved by client">
        {[0, 0.5, 1].map((frac) => {
          const y = padT + (1 - frac) * plotH;
          return (
            <g key={frac}>
              <line className="live-grid" x1={padL} x2={W - padR} y1={y} y2={y} />
              <text className="live-axis" x={padL - 8} y={y + 3} textAnchor="end">{gbp(maxP * frac)}</text>
              <text className="live-axis" x={W - padR + 8} y={y + 3}>{(maxH * frac).toFixed(0)}</text>
            </g>
          );
        })}
        {rows.map((r, i) => {
          const x = centre(i) - barW / 2;
          const y = yP(r.pounds);
          return (
            <g key={r.id}>
              <rect x={x} y={y} width={barW} height={Math.max(0, padT + plotH - y)} rx="4" fill="var(--b)" />
              <text className="live-axis" x={centre(i)} y={H - padB + 14} textAnchor="end" transform={`rotate(-30 ${centre(i)} ${H - padB + 14})`}>{r.label}</text>
            </g>
          );
        })}
        <polyline fill="none" stroke="var(--line-blue)" strokeWidth="2.5" points={linePts} />
        {rows.map((r, i) => <circle key={`h-${r.id}`} cx={centre(i)} cy={yH(r.hours)} r="3.4" fill="var(--line-blue)" />)}
      </svg>
    </div>
  );
}

