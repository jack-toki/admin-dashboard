'use client';
import { useEffect, useMemo, useState } from 'react';
import { relativeAgo } from '../../lib/public/anonymise';

// Where the CTAs send people. CONFIRM with Jack — defaulting to the contact page.
const BOOKING_URL = 'https://www.withtoki.co.uk/contact';

const gbp = (n) => `£${Math.round(n || 0).toLocaleString('en-GB')}`;

export default function Live() {
  const [data, setData] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [range, setRange] = useState('this-month');

  async function load(r) {
    try {
      const res = await fetch(`/api/public/results?range=${r}`, { cache: 'no-store' });
      const body = await res.json();
      if (body?.ok) setData(body);
    } catch { /* keep last good data */ }
  }

  useEffect(() => {
    setData(null);
    load(range);
    const feed = setInterval(() => load(range), 60000); // refresh the feed every minute
    const clock = setInterval(() => setNow(Date.now()), 30000); // keep "x min ago" moving
    return () => { clearInterval(feed); clearInterval(clock); };
  }, [range]);

  const clients = data?.clients || [];
  const totals = data?.totals || { clients: 0, runs: 0, hours: 0, pounds: 0 };
  const ticker = data?.ticker || [];
  const loading = !data;

  return (
    <main className="live">
      <div className="live-top">
        <div className="live-brand"><span className="live-mark">✳</span> Toki — live client results</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {data?.isSample && <span className="live-badge">Sample data</span>}
          <span className="live-live"><span className="live-dot" /> Live · updates every minute</span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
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
        <h2>Results by client</h2>
        <p className="sub">Each row is a real Toki client, anonymised. {loading ? 'Loading…' : `As of ${relativeAgo(data?.asOf, now)}.`}</p>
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
          <h2>Money and time saved</h2>
          <p className="sub">Bars are £ saved; the line is time saved in hours.</p>
          <Combo clients={clients} />
        </section>
      )}

      <Calculator />

      <p className="live-note">
        Time saved is what each client told us they’d save when we built the automation. For anonymising,
        we apply a flat £{data?.rate || 50} per hour across every client, so no client’s real rate is shown.
        Business names are removed; each client is shown only as a sector and town, with their permission.
        {data?.isSample ? ' The figures above are sample data until clients are switched on.' : ''}
      </p>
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

function Calculator() {
  const [tasks, setTasks] = useState(3);
  const [perWeek, setPerWeek] = useState(20);
  const [minutes, setMinutes] = useState(8);
  const [rate, setRate] = useState(50);

  const out = useMemo(() => {
    const weeklyMins = (Number(tasks) || 0) * (Number(perWeek) || 0) * (Number(minutes) || 0);
    const weeklyHours = weeklyMins / 60;
    const annualHours = weeklyHours * 52;
    const annualPounds = annualHours * (Number(rate) || 0);
    const monthlyRuns = Math.round((Number(tasks) || 0) * (Number(perWeek) || 0) * 4.33);
    const monthlyHours = (weeklyHours * 4.33);
    const monthlyPounds = monthlyHours * (Number(rate) || 0);
    return { annualHours, annualPounds, monthlyRuns, monthlyHours, monthlyPounds };
  }, [tasks, perWeek, minutes, rate]);

  const field = (label, value, set, suffix) => (
    <div className="calc-field">
      <label>{label}</label>
      <input type="number" min="0" inputMode="numeric" value={value} onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value))} aria-label={label} />
      {suffix}
    </div>
  );

  return (
    <section className="live-card" id="calculator">
      <h2>What could you save?</h2>
      <p className="sub">A rough projection, the same way our clients’ figures are built.</p>
      <div className="calc-grid">
        {field('Tasks you’d automate', tasks, setTasks)}
        {field('Times each runs per week', perWeek, setPerWeek)}
        {field('Minutes each one takes', minutes, setMinutes)}
        {field('Your hourly rate (£)', rate, setRate)}
      </div>

      <div className="calc-out">
        <div><b>{Math.round(out.annualHours).toLocaleString('en-GB')} h</b><span>Saved a year</span></div>
        <div><b>{gbp(out.annualPounds)}</b><span>Saved a year</span></div>
      </div>

      <p className="sub" style={{ marginBottom: 8 }}>Here’s how you’d look on the dashboard above:</p>
      <table className="live-table" style={{ marginBottom: 18 }}>
        <thead>
          <tr><th>Client</th><th className="num">Runs</th><th className="num">Time saved</th><th className="num">£ saved</th></tr>
        </thead>
        <tbody>
          <tr className="ghost">
            <td>Your business (projected, monthly)</td>
            <td className="num">{out.monthlyRuns.toLocaleString('en-GB')}</td>
            <td className="num">{out.monthlyHours.toFixed(1)} h</td>
            <td className="num">{gbp(out.monthlyPounds)}</td>
          </tr>
        </tbody>
      </table>

      <a className="live-cta" href={BOOKING_URL}>Book a call to make it real →</a>
    </section>
  );
}
