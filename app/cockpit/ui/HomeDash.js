'use client';

import { useEffect, useMemo, useState } from 'react';
import { deriveLedger } from '../../../lib/jrl/finance';
import { payMonth, payWindow, addPayMonths } from '../../../lib/paycycle';
import { personalHealth, tokiHealth } from '../../../lib/health';
import { DEAL_STATUS, retainerEndMonth, weightedDeal } from '../../../lib/forecastMath';
import '../home.css';

function pounds(value) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return { pounds: '—', pence: '' };
  const number = Number(value);
  const [whole, pence] = Math.abs(number).toFixed(2).split('.');
  return { sign: number < 0 ? '−' : '', pounds: Number(whole).toLocaleString('en-GB'), pence };
}

function Money({ value, tone }) {
  const parts = pounds(value);
  if (parts.pounds === '—') return <span className="money miss">—</span>;
  return <span className={`money ${tone || ''}`}><small>{parts.sign}£</small>{parts.pounds}<small>.{parts.pence}</small></span>;
}

function parseMoney(text) {
  if (text == null || String(text).trim() === '') return { ok: true, value: '' };
  const cleaned = String(text).replace(/£/g, '').replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return { ok: false, value: null };
  return { ok: true, value: cleaned };
}

export function HomeDash({ who = 'Jack', entries = [], details = [], onAutomations, onForecastSheet }) {
  const cycle = payMonth();
  const window = payWindow(cycle.key);
  const [page, setPage] = useState('overview');
  const [span, setSpan] = useState('month');
  const ledger = useMemo(() => deriveLedger(entries || []), [entries]);
  const latest = ledger.at(-1) || null;
  const logged = (entries || []).some((row) => String(row.period || '').startsWith(cycle.key));
  const retainers = (details || []).filter((row) => row.kind === 'retainer');
  const projects = (details || []).filter((row) => row.kind === 'project');
  const revenue = retainers.reduce((sum, row) => sum + (Number(row.amountMinor) || 0), 0) / 100
    + projects.reduce((sum, row) => sum + (Number(row.amountMinor) || 0), 0) / 100;
  const salary = 0;
  const costs = 0;
  const kept = revenue - salary - costs;
  const personal = personalHealth({
    logged: Math.min(3, (entries || []).length),
    savings: latest?.savings_total || 0,
    taxWithdrawn: 0,
    isaPaid: latest?.hl_contributed || 0,
  });
  const toki = tokiHealth({
    revenue,
    kept,
    retainers: retainers.reduce((sum, row) => sum + (Number(row.amountMinor) || 0), 0) / 100,
    retainersLater: retainers.reduce((sum, row) => sum + (Number(row.amountMinor) || 0), 0) / 100,
    biggest: Math.max(0, ...retainers.map((row) => (Number(row.amountMinor) || 0) / 100)),
  });

  return (
    <div className="home-root">
      <div className="home-glow" aria-hidden="true" />
      <header className="home-top">
        <div className="home-logo" aria-hidden="true">T</div>
        <nav className="home-nav" aria-label="Dashboard">
          {[['overview', 'Overview'], ['personal', 'Personal'], ['toki', 'Toki'], ['forecast', 'Forecast']].map(([id, label]) => (
            <button key={id} type="button" className={page === id ? 'on' : ''} onClick={() => setPage(id)}>{label}</button>
          ))}
          <button type="button" onClick={onAutomations}>Automations</button>
        </nav>
        <div className="home-month">{window.range} / {window.name}</div>
        <div className="home-span" role="group" aria-label="Span">
          {['month', 'quarter', 'year'].map((id) => (
            <button key={id} type="button" aria-pressed={span === id} onClick={() => setSpan(id)}>{id[0].toUpperCase() + id.slice(1)}</button>
          ))}
        </div>
      </header>
      {page === 'monthly' && <Monthly entries={entries} cycle={cycle} details={details} onDone={() => setPage('overview')} />}
      {page === 'forecast' && <Forecast cycle={cycle} retainers={retainers} projects={projects} onSheet={onForecastSheet} />}
      {page !== 'monthly' && page !== 'forecast' && (
        <Overview who={who} cycle={cycle} logged={logged} personal={personal} toki={toki} latest={latest} revenue={revenue} kept={kept} retainers={retainers} projects={projects} onLog={() => setPage('monthly')} onForecast={() => setPage('forecast')} />
      )}
      <nav className="home-phone" aria-label="Phone">
        <button type="button" className={page === 'overview' ? 'on' : ''} onClick={() => setPage('overview')}>Home</button>
        <button type="button" className={page === 'forecast' ? 'on' : ''} onClick={() => setPage('forecast')}>Forecast</button>
        <button type="button" className="plus" onClick={() => setPage('monthly')} aria-label="Log this month">+</button>
        <button type="button" onClick={() => setPage('forecast')}>Pipeline</button>
        <button type="button" onClick={onAutomations}>Zaps</button>
      </nav>
    </div>
  );
}

function Overview({ who, cycle, logged, personal, toki, latest, revenue, kept, retainers, projects, onLog, onForecast }) {
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <main className="home-main">
      <h1 className="home-hi">{hello}, <span>{who}</span></h1>
      <div className="home-pills">
        <span className={logged ? 'blue' : 'orange'}>{logged ? `${cycle.name} logged` : `${cycle.name} not logged`}</span>
        <span className="blue">{retainers.length + projects.length} payments expected</span>
      </div>
      <section className="home-grid three">
        <article className="home-next">
          <p>Next up</p>
          <h2>{logged ? `${cycle.name} logged` : `Log ${cycle.name}`}</h2>
          <p>About 3 minutes. Tax, savings, ISA, then Toki.</p>
          <button type="button" onClick={onLog}>{logged ? 'Review' : 'Start'}</button>
        </article>
        <Score title="Personal health" score={personal} tone="orange" />
        <Score title="Toki health" score={toki} tone="blue" />
      </section>
      <section className="home-grid two">
        <article className="home-panel">
          <h2>Personal pots</h2>
          <p className="big"><Money value={latest?.net_total || 0} /></p>
          <p className="note">Tax pot, savings, and ISA paid in. The ISA value is not in this total.</p>
          <div className="pot"><b>Tax pot</b><Money value={latest?.tax_total || 0} /></div>
          <div className="pot"><b>Savings</b><Money value={latest?.savings_total || 0} /></div>
          <div className="pot"><b>HL ISA paid in</b><Money value={latest?.hl_contributed || 0} /></div>
        </article>
        <article className="home-panel">
          <h2>Toki this month</h2>
          <p className="big blue"><Money value={kept} tone="blue" /></p>
          <p className="note">Left after salary and costs.</p>
          <div className="bar"><span>Retainers</span><i style={{ width: '70%' }} /></div>
          <div className="bar"><span>Projects</span><i className="black" style={{ width: '30%' }} /></div>
          <div className="line"><span>Total revenue</span><Money value={revenue} /></div>
          <div className="line"><span>Your salary</span><Money value={0} /></div>
          <div className="line"><span>Total costs</span><Money value={0} /></div>
        </article>
      </section>
      <section className="home-panel">
        <h2>Month by month</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Month</th><th>Tax pot</th><th>Savings</th><th>ISA paid in</th><th>Personal</th><th>Toki left</th></tr></thead>
            <tbody>
              <tr>
                <td>{cycle.name}</td>
                <td>{logged ? null : <button type="button" onClick={onLog}>Not logged yet</button>}</td>
                <td />
                <td />
                <td />
                <td><Money value={kept} /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <button type="button" className="ghost" onClick={onForecast}>Contracts ending</button>
      </section>
    </main>
  );
}

function Score({ title, score, tone }) {
  return (
    <article className="home-panel">
      <h2>{title}</h2>
      <p className={`score ${tone}`}>{score.score}</p>
      <p className={tone}>{score.label}</p>
      <ul>{score.checks.map((check) => <li key={check.id}>{check.label}<b>{check.points}</b></li>)}</ul>
    </article>
  );
}

function Monthly({ entries, cycle, details, onDone }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ tax_in: '', savings_in: '', savings_out: '', hl_in: '', hl_value: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fields = [
    ['tax_in', 'Into the tax pot'],
    ['savings_in', 'Into savings'],
    ['savings_out', 'Taken out of savings'],
    ['hl_in', 'Paid into the HL ISA'],
    ['hl_value', 'HL ISA value today'],
  ];
  function setField(key, value) {
    const parsed = parseMoney(value);
    setForm({ ...form, [key]: value });
    setError(parsed.ok ? '' : 'Use a number. £ and commas are fine.');
  }
  async function save() {
    setSaving(true);
    const res = await fetch('/api/cockpit/jrl/month', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ period: cycle.key, ...form }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok || body.error) {
      setError(body.error || 'Not saved. The ledger was left unchanged.');
      return;
    }
    setSaved(true);
  }
  const personal = ['tax_in', 'savings_in', 'hl_in'].reduce((sum, key) => sum + (Number(String(form[key]).replace(/£/g, '').replace(/,/g, '')) || 0), 0);
  return (
    <main className="home-main flow">
      <p className="steps">{['Your pots', 'Toki', 'Check and save'].map((label, index) => <span key={label} className={step === index + 1 ? 'on' : ''}>{index + 1} {label}</span>)}</p>
      {saved ? (
        <article className="home-panel">
          <h2>{cycle.name} saved</h2>
          <button type="button" onClick={onDone}>Back to the overview</button>
        </article>
      ) : (
        <article className="home-panel">
          {step === 1 && fields.map(([key, label]) => (
            <label key={key}>{label}<input inputMode="decimal" aria-label={label} value={form[key]} onChange={(event) => setField(key, event.target.value)} /></label>
          ))}
          {step === 2 && (
            <>
              <h2>Money in</h2>
              {(details || []).map((row) => <p key={row.id || row.party}>{row.party} · {row.kind}</p>)}
              <h2>Money out</h2>
              <p>Your salary is on its own line. It is not a business cost.</p>
            </>
          )}
          {step === 3 && (
            <>
              <h2>Personal total</h2>
              <Money value={personal} />
              <p className="note">ISA value is not in this total. {entries.length} earlier entries stay as they are.</p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>Back</button>
            {step < 3 ? <button type="button" className="black" onClick={() => setStep(step + 1)} disabled={!!error}>Continue</button> : <button type="button" className="black" onClick={save} disabled={saving || !!error}>{saving ? 'Saving' : `Save ${cycle.name}`}</button>}
          </footer>
        </article>
      )}
    </main>
  );
}

function Forecast({ cycle, retainers, projects, onSheet }) {
  const [tab, setTab] = useState('forecast');
  const [deals, setDeals] = useState([]);
  const [draft, setDraft] = useState({ name: '', type: 'project', value: '', startMonth: cycle.key, status: 'lead' });
  const [message, setMessage] = useState('');
  const months = [0, 1, 2, 3, 4, 5].map((offset) => payWindow(addPayMonths(cycle.key, offset)));
  const openDeals = deals.filter((deal) => deal.status !== 'won' && deal.status !== 'lost');
  useEffect(() => {
    let live = true;
    fetch('/api/cockpit/deals').then((res) => res.json()).then((body) => {
      if (!live) return;
      if (body.ok) setDeals(body.deals || []);
      else setMessage('Deals are not available from this server yet.');
    }).catch(() => { if (live) setMessage('Deals are not available from this server yet.'); });
    return () => { live = false; };
  }, []);
  async function save(input) {
    setMessage('');
    const res = await fetch('/api/cockpit/deals', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.deal) {
      setMessage('That deal was not saved.');
      return;
    }
    setDeals((current) => [...current.filter((deal) => deal.id !== body.deal.id), body.deal]);
    if (body.sheet === 'kept' && body.reason === 'stage_full') setMessage('Saved. That stage on the sheet has no empty line.');
    return true;
  }
  return (
    <main className="home-main">
      <h1>Toki forecast</h1>
      <div className="folder" role="tablist">
        <button type="button" className={tab === 'forecast' ? 'on' : ''} onClick={() => setTab('forecast')}>Forecast</button>
        <button type="button" className={tab === 'pipeline' ? 'on' : ''} onClick={() => setTab('pipeline')}>With pipeline <b>{openDeals.length}</b></button>
      </div>
      <article className="home-panel joined">
        <p className="note">Deals are saved in Supabase. The same name is written on Pipeline Forecast V2 when that stage has a free line.</p>
        <button type="button" className="black" onClick={onSheet}>Open the sheet table</button>
        {tab === 'forecast' && (
          <div className="scroll">
            <table>
              <thead><tr><th>Month</th><th>Retainers</th><th>Projects</th><th>Left</th></tr></thead>
              <tbody>
                {months.map((month) => (
                  <tr key={month.key}>
                    <td>{month.name}</td>
                    <td>{retainers.length}</td>
                    <td>{projects.length}</td>
                    <td>{retainerEndMonth(month.key, 6, 3) ? 'Open' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'pipeline' && (
          <>
            <form className="deal-form" onSubmit={async (event) => { event.preventDefault(); if (await save(draft)) setDraft({ ...draft, name: '', value: '' }); }}>
              <label>Name<input aria-label="Deal name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
              <label>Type
                <select aria-label="Deal type" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}>
                  <option value="project">Project</option>
                  <option value="retainer">Retainer</option>
                </select>
              </label>
              <label>Amount<input aria-label="Deal amount" inputMode="decimal" value={draft.value} onChange={(event) => setDraft({ ...draft, value: event.target.value })} /></label>
              <label>Starts<input aria-label="Start month" value={draft.startMonth} onChange={(event) => setDraft({ ...draft, startMonth: event.target.value })} /></label>
              <label>Status
                <select aria-label="Deal status" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                  {DEAL_STATUS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <button type="submit" className="black">Add</button>
            </form>
            <div className="scroll">
              <table>
                <thead><tr><th>Name</th><th>Type</th><th>Starts</th><th>Amount</th><th>Weighted</th><th>Status</th></tr></thead>
                <tbody>
                  {deals.map((deal) => {
                    const chance = DEAL_STATUS.find((item) => item.id === deal.status);
                    return (
                      <tr key={deal.id}>
                        <td>{deal.name}</td>
                        <td>{deal.type === 'retainer' ? 'Retainer' : 'Project'}</td>
                        <td>{deal.startMonth}</td>
                        <td><Money value={deal.value} /></td>
                        <td><Money value={weightedDeal(deal.value, chance?.probability)} /></td>
                        <td>
                          <select aria-label={`${deal.name} status`} value={deal.status} onChange={(event) => save({ ...deal, status: event.target.value })}>
                            {DEAL_STATUS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!deals.length && <p>No deals yet. Add one, or open the sheet table and the next load brings those lines across.</p>}
          </>
        )}
        {message && <p role="status">{message}</p>}
      </article>
    </main>
  );
}
