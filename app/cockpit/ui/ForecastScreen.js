'use client';

import { useEffect, useId, useState } from 'react';
import { cursorPoint } from './CursorTooltip';
import { formatPounds } from '../../../lib/money';
import { pipelineInputEdit, pipelineChart, focusPlan, standingDelta, currentMonthKey, PIPELINE_STAGES } from '../../../lib/forecast/pipelinePlan';

function axisText(label) {
  const named = String(label).match(/^([A-Za-z]{3}) (\d{4})$/);
  if (!named) return { full: label, short: label };
  return { full: `${named[1]} ${named[2].slice(2)}`, short: named[1] };
}

function money(minor) {
  if (minor == null || !Number.isFinite(Number(minor))) return '—';
  return formatPounds(Math.round(Number(minor)));
}

function chartTop(minor) {
  const pounds = Math.max(0, Number(minor) || 0) / 100;
  if (pounds <= 0) return 100;
  const padded = pounds * 1.25;
  const step = padded >= 20000 ? 5000 : padded >= 5000 ? 1000 : padded >= 1000 ? 250 : 50;
  return Math.ceil(padded / step) * step * 100;
}

function compactPounds(minor) {
  const pounds = Math.abs(minor) / 100;
  const compact = pounds >= 1000 ? `${Math.round((pounds / 1000) * 10) / 10}k` : String(Math.round(pounds));
  return `${minor < 0 ? '-' : ''}£${compact}`;
}

function worthCount(minor, count) {
  return `${money(minor)} (${count})`;
}

function standingText(month) {
  const delta = standingDelta(month);
  if (delta == null) return 'No target this month';
  if (delta > 0) return `Over target by ${money(delta)}`;
  if (delta < 0) return `Under target by ${money(-delta)}`;
  return 'On target';
}

function shownMonth(months, keys, hover) {
  if (hover?.monthId && months.some((month) => month.id === hover.monthId)) {
    return months.find((month) => month.id === hover.monthId) || null;
  }
  const index = (keys || []).indexOf(currentMonthKey());
  return months[index] || months[months.length - 1] || null;
}

function PlanChart({ chart, pipelineOn, onToggle, hover, onHover, monthKeys, stageFilter }) {
  const tipId = useId();
  const months = chart?.months || [];
  const visibleSegments = (column) => column.segments.filter((segment) => {
    if (segment.minor <= 0) return false;
    if (segment.family !== 'potential') return true;
    if (!pipelineOn || stageFilter === 'radar' || stageFilter === 'dead') return false;
    if (stageFilter === 'all') return true;
    return segment.id === `potential-${stageFilter}`;
  });
  const peak = Math.max(1, ...months.map((column) => {
    const stacked = visibleSegments(column).reduce((sum, segment) => sum + segment.minor, 0);
    return Math.max(stacked, column.target || 0);
  }));
  const max = chartTop(peak);
  const month = shownMonth(months, monthKeys, hover);
  const points = months.map((column, index) => {
    const y = column.target == null ? null : 100 - (column.target / max) * 100;
    return y == null ? null : `${index + 0.5},${y}`;
  }).filter(Boolean).join(' ');

  return (
    <div className="forecast-board">
      <figure className="chart-card forecast-stack" data-chart="forecast-plan">
        <div className="fs-plot">
          <div className="fs-y" aria-hidden="true">
            <span>{compactPounds(max)}</span>
            <span>{compactPounds(max / 2)}</span>
            <span>£0</span>
          </div>
          <div className="fs-scroll">
          <div className="fs-cols" style={{ '--fs-months': months.length }} role="img" aria-label="Retainers and projects, with the target as a dashed line">
            {months.map((column) => (
              <div key={column.id} className={column.id === month?.id ? 'fs-col on' : 'fs-col'} onMouseEnter={() => onHover({ monthId: column.id, stageId: hover?.monthId === column.id ? hover.stageId : '' })} onClick={() => onHover({ monthId: column.id, stageId: '' })}>
                <div className="fs-track">
                  {visibleSegments(column).map((segment, index) => {
                    const height = (segment.minor / max) * 100;
                    const stage = column.stages.find((item) => item.id === segment.id);
                    const detail = segment.family === 'potential' && stage ? worthCount(stage.minor, stage.count) : money(segment.minor);
                    return (
                      <button
                        key={segment.id}
                        type="button"
                        className={index === 0 ? 'fs-seg fs-base' : 'fs-seg'}
                        data-seg={segment.id}
                        aria-label={`${column.label}. ${segment.legend || segment.label}. ${detail}`}
                        style={{ height: `${height}%` }}
                        onClick={() => onHover({ monthId: column.id, stageId: segment.family === 'potential' ? segment.id : '' })}
                        onMouseEnter={(event) => {
                          onHover({ monthId: column.id, stageId: segment.family === 'potential' ? segment.id : '', cursor: cursorPoint(event) });
                        }}
                        onMouseMove={(event) => onHover((current) => ({ ...current, monthId: column.id, cursor: cursorPoint(event) }))}
                      />
                    );
                  })}
                </div>
                <span className="fs-x"><span className="fs-x-full">{axisText(column.label).full}</span><span className="fs-x-short">{axisText(column.label).short}</span></span>
              </div>
            ))}
            <svg className="fs-target" viewBox={`0 0 ${Math.max(months.length, 1)} 100`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={points} fill="none" stroke="#fff" strokeDasharray="8 5" strokeWidth="7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <polyline points={points} fill="none" stroke="#1A1A1A" strokeDasharray="8 5" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          </div>
        </div>
      </figure>
      <aside className="forecast-readout panel glass" aria-live="polite">
        {month ? (
          <>
            <h3>{month.label}</h3>
            <p><i className="swatch" data-seg="actual-project" aria-hidden="true" /><span>Projects</span><b>{money(month.projects)}</b></p>
            <p><i className="swatch" data-seg="actual-retainer" aria-hidden="true" /><span>Retainers</span><b>{money(month.retainers)}</b></p>
            <p><i className="swatch swatch-dash" aria-hidden="true" /><span>Target</span><b>{money(month.target)}</b></p>
            <button type="button" className="readout-line" aria-pressed={pipelineOn} onClick={onToggle}><i className="swatch" data-seg="potential-75" aria-hidden="true" /><span>Pipeline</span><b>{worthCount(month.pipeline, month.pipelineCount)}</b></button>
            {month.stages.map((stage) => (
              <p key={stage.id} className={hover?.stageId === stage.id ? 'on' : undefined}><i className="swatch" data-seg={stage.id} aria-hidden="true" /><span>{stage.label}</span><b>{worthCount(stage.minor, stage.count)}</b></p>
            ))}
            <p className="forecast-standing"><b>{standingText(month)}</b></p>
          </>
        ) : <p className="sub">Tap a month.</p>}
        <span id={tipId} className="sr">{month ? standingText(month) : ''}</span>
      </aside>
    </div>
  );
}

function poundsInput(minor) {
  if (minor == null) return '';
  const pounds = minor / 100;
  return Number.isInteger(pounds) ? String(pounds) : String(Math.round(pounds * 100) / 100);
}

export function ForecastScreen() {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState({});
  const [pipelineOn, setPipelineOn] = useState(true);
  const [hover, setHover] = useState(null);
  const [past, setPast] = useState('12');
  const [future, setFuture] = useState('12');
  const [stageFilter, setStageFilter] = useState('all');
  const [closed, setClosed] = useState(() => new Set());
  const [adding, setAdding] = useState('');
  const [addDraft, setAddDraft] = useState({ name: '', source: '', work: '' });

  useEffect(() => {
    let cancel = false;
    fetch('/api/cockpit/forecast-plan').then(async (res) => {
      const body = await res.json().catch(() => ({}));
      if (cancel) return;
      if (!res.ok || !body.plan) {
        setPlan(null);
        setError(body.configured === false ? 'The private forecast Sheet is not connected from this server.' : 'The planning tab could not be read.');
        return;
      }
      setError('');
      setPlan(body.plan);
    }).catch(() => { if (!cancel) setError('The planning tab could not be read.'); });
    return () => { cancel = true; };
  }, []);

  async function save(cell, text) {
    const edit = pipelineInputEdit(cell.minor, text);
    if (edit.action === 'skip') return;
    const res = await fetch('/api/cockpit/forecast-plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(edit.action === 'clear'
        ? { a1: cell.a1, clear: true, stored: poundsInput(cell.minor) }
        : { a1: cell.a1, minor: edit.minor, stored: poundsInput(cell.minor) }),
    });
    const body = await res.json().catch(() => ({}));
    setNote(body.status === 'written' ? `${cell.a1} saved.` : body.status === 'conflict' ? `${cell.a1} changed in the Sheet. Not written.` : body.reason === 'formula' ? `${cell.a1} is a formula. Left unchanged.` : 'Not written.');
    if (body.status === 'written') {
      const next = await fetch('/api/cockpit/forecast-plan').then((item) => item.json()).catch(() => null);
      if (next?.plan) setPlan(next.plan);
    }
  }

  async function saveDeal(input) {
    const res = await fetch('/api/cockpit/forecast-plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'save-deal', ...input }),
    });
    const body = await res.json().catch(() => ({}));
    setNote(body.ok ? 'Deal saved.' : body.reason === 'stage_full' ? 'That stage has no empty line on the sheet.' : body.reason === 'name' ? 'A name is required.' : 'The deal was not saved.');
    if (body.ok) {
      const next = await fetch('/api/cockpit/forecast-plan').then((item) => item.json()).catch(() => null);
      if (next?.plan) setPlan(next.plan);
    }
  }

  if (error) return <section className="panel glass"><h2>Forecast</h2><p className="sub">{error}</p></section>;
  if (!plan) return <section className="panel glass"><h2>Forecast</h2><p className="sub">Reading the private planning tab.</p></section>;
  const focused = focusPlan(plan, { past, future });
  const chart = pipelineChart(focused);
  return (
    <section className="forecast-plan" aria-label="Forecast">
      <header className="toki-section-head">
        <h2>Forecast</h2>
        <p>{plan.tab}. Retainers and projects are the lines in those sections. Hosting is not in the stack. The dashed line is that month’s target.</p>
      </header>
      <div className="forecast-filters">
        <label>Past
          <select aria-label="Past" value={past} onChange={(event) => setPast(event.target.value)}>
            <option value="none">None</option>
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
            <option value="year">Last year</option>
          </select>
        </label>
        <label>Future
          <select aria-label="Future" value={future} onChange={(event) => setFuture(event.target.value)}>
            <option value="none">None</option>
            <option value="3">Next 3 months</option>
            <option value="6">Next 6 months</option>
            <option value="12">Next 12 months</option>
          </select>
        </label>
        <label>Stage
          <select aria-label="Stage" value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
            <option value="all">All</option>
            {PIPELINE_STAGES.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
          </select>
        </label>
      </div>
      {(stageFilter === 'radar' || stageFilter === 'dead') ? (
        <div className="panel glass">
          <h3>{stageFilter === 'radar' ? 'On Radar' : 'Dead'}</h3>
          {(plan.stages?.[stageFilter]?.deals || []).length ? (plan.stages[stageFilter].deals).map((deal) => (
            <p key={deal.row} className="sub">{deal.name}{deal.source ? ` · ${deal.source}` : ''}</p>
          )) : <p className="sub">No deals in this stage.</p>}
        </div>
      ) : null}
      <p className="sub">Totals for the months on the chart.</p>
      <div className="ov-tiles forecast-tiles">
        {chart.tiles.map((tile) => <div key={tile.label} className="ov-tile" role="group"><span>{tile.label}</span><b className="num">{money(tile.minor)}</b></div>)}
      </div>
      <div className="panel glass forecast-chart-card">
        {chart.months.length ? <PlanChart chart={chart} monthKeys={focused.monthKeys} pipelineOn={pipelineOn} stageFilter={stageFilter} onToggle={() => setPipelineOn((on) => !on)} hover={hover} onHover={setHover} /> : <p className="sub">None of the months fall in this range.</p>}
      </div>
      <div className="ledger glass ledger-scroll">
        <table className="forecast-table">
          <caption className="sub">{plan.tab}. A stage with no empty line cannot take another deal.</caption>
          <thead>
            <tr>
              <th>Line</th>
              <th>Source</th>
              <th>Total</th>
              {plan.months.map((month) => <th key={month}>{month}</th>)}
              <th>Stage</th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.flatMap((row) => {
              const open = !closed.has(row.sheetLabel);
              if (row.kind !== 'section' && row.section && closed.has(row.section)) return [];
              const stage = PIPELINE_STAGES.find((item) => item.id === row.stage);
              const nodes = [(
                <tr key={`${row.row}-${row.label}`} className={row.kind === 'section' || row.kind === 'summary' ? 'latest' : undefined}>
                  <td>
                    {row.kind === 'section' ? (
                      <button type="button" className="section-toggle" aria-expanded={open} onClick={() => setClosed((current) => {
                        const next = new Set(current);
                        if (next.has(row.sheetLabel)) next.delete(row.sheetLabel);
                        else next.add(row.sheetLabel);
                        return next;
                      })}>
                        {open ? '▾' : '▸'} {row.label}
                      </button>
                    ) : row.label}
                  </td>
                  <td>{row.source}</td>
                  <td className="num">{row.total.formula || row.total.minor == null ? money(row.total.minor) : money(row.total.minor)}</td>
                  {row.cells.map((cell) => (
                    <td key={cell.a1}>
                      {cell.input ? (
                        <input
                          aria-label={`${row.label} ${cell.header}`}
                          defaultValue={drafts[cell.a1] ?? poundsInput(cell.minor)}
                          onChange={(event) => setDrafts((current) => ({ ...current, [cell.a1]: event.target.value }))}
                          onBlur={(event) => save(cell, event.target.value)}
                        />
                      ) : <span className="num">{cell.minor == null ? '—' : money(cell.minor)}</span>}
                    </td>
                  ))}
                  <td>
                    {row.kind === 'line' && stage ? (
                      <select aria-label={`${row.label} stage`} value={row.stage} onChange={(event) => saveDeal({ row: row.row, name: row.sheetLabel, source: row.source, work: row.work, stage: event.target.value })}>
                        {PIPELINE_STAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                    ) : null}
                    {row.kind === 'section' && stage ? (
                      <button type="button" className="btn" onClick={() => { setAdding(row.stage); setAddDraft({ name: '', source: '', work: '' }); }}>Add deal</button>
                    ) : null}
                  </td>
                </tr>
              )];
              if (row.kind === 'section' && stage && adding === row.stage && open) {
                nodes.push(
                  <tr key={`add-${row.stage}`}>
                    <td><input aria-label="New deal name" value={addDraft.name} onChange={(event) => setAddDraft({ ...addDraft, name: event.target.value })} /></td>
                    <td><input aria-label="New deal source" value={addDraft.source} onChange={(event) => setAddDraft({ ...addDraft, source: event.target.value })} /></td>
                    <td><input aria-label="What we are doing" value={addDraft.work} onChange={(event) => setAddDraft({ ...addDraft, work: event.target.value })} /></td>
                    <td colSpan={plan.months.length} />
                    <td><button type="button" className="btn" onClick={() => { saveDeal({ ...addDraft, stage: row.stage }); setAdding(''); }}>Add</button></td>
                  </tr>,
                );
              }
              return nodes;
            })}
          </tbody>
        </table>
        {note ? <p className="caveat">{note}</p> : null}
      </div>
    </section>
  );
}
