'use client';
import { useEffect, useMemo, useState } from 'react';
import { deriveLedger } from '../../../lib/jrl/finance';
import { monthWindow } from '../../../lib/jrl/months';
import { MonthForm } from './JrlScreen';

// The hub that collects the month's figures. Each month is a collapsible panel:
// click the month to open or close everything it needs. Inside, the figures that
// are still needed are listed under Toki and under JRL. JRL types in right here;
// Toki figures are listed with a jump into the Forecast (they feed the forecast
// workbook, which has no single-cell save).

export default function MonthlyFiguresScreen({ status, jrlEntries = [], jrlAuth, onSavedJrl, onOpenToki }) {
  const months = status?.months || [];
  // First (most recent / overdue) month open by default; the rest collapsed.
  const [open, setOpen] = useState(() => new Set(months.length ? [months[0].period] : []));

  const toggle = (period) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(period)) next.delete(period); else next.add(period);
    return next;
  });

  if (!months.length) {
    return (
      <section className="panel glass">
        <h2>Monthly figures are up to date</h2>
        <p className="sub">Nothing is waiting. This view returns on the 30th, or whenever a month closes without its figures in.</p>
      </section>
    );
  }

  return (
    <div className="mf-stack">
      {months.map((month) => {
        const isOpen = open.has(month.period);
        return (
          <section key={month.period} className="panel glass mf-month" id={`mf-${month.period}`}>
            <button type="button" className="mf-acc-head" aria-expanded={isOpen} onClick={() => toggle(month.period)}>
              <span className="mf-acc-title">
                <span className={`mf-chev${isOpen ? ' open' : ''}`} aria-hidden="true">▸</span>
                {month.label}<span className="mf-when">{month.overdue ? 'last month' : 'this month'}</span>
              </span>
              <span className="mf-acc-status">
                <span className={month.tokiDone ? 'mf-tag done' : 'mf-tag todo'}>Toki {month.tokiDone ? '✓' : `${month.tokiMissing.length} to add`}</span>
                <span className={month.jrlDone ? 'mf-tag done' : 'mf-tag todo'}>JRL {month.jrlDone ? '✓' : 'to add'}</span>
              </span>
            </button>

            {isOpen && (
              <div className="mf-grid">
                <div className="mf-col">
                  <h3>Toki{month.tokiDone ? ' ✓' : ''}</h3>
                  {month.tokiDone ? (
                    <p className="sub">Forecast inputs for {month.label} are in.</p>
                  ) : (
                    <>
                      <p className="sub">Figures still needed for {month.label}:</p>
                      <ul className="mf-figs">
                        {month.tokiMissing.map((label) => (
                          <li key={label}><span>{label}</span></li>
                        ))}
                      </ul>
                      <button type="button" className="btn" onClick={() => onOpenToki?.(month.period)}>Add these in Forecast</button>
                    </>
                  )}
                </div>

                <div className="mf-col">
                  <h3>JRL{month.jrlDone ? ' ✓' : ''}</h3>
                  <JrlMonthEntry period={jrlPeriod(month.period)} entries={jrlEntries} onSaved={onSavedJrl} signedIn={!!jrlAuth?.supabaseUser} />
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// JRL entries store periods as 'YYYY-MM-01'.
function jrlPeriod(period) {
  return /^\d{4}-\d{2}$/.test(period) ? `${period}-01` : period;
}

const DRAFT_KEY = (period) => `mf-jrl-draft:${period}`;

function readDraft(period) {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY(period));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function writeDraft(period, form) {
  try { sessionStorage.setItem(DRAFT_KEY(period), JSON.stringify(form)); } catch { /* ignore */ }
}
function clearDraft(period) {
  try { sessionStorage.removeItem(DRAFT_KEY(period)); } catch { /* ignore */ }
}

function JrlMonthEntry({ period, entries, onSaved, signedIn }) {
  const [form, setForm] = useState({ tax_in: '', savings_in: '', hl_in: '', savings_out: '', hl_value: '' });
  const [note, setNote] = useState('');
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const window = useMemo(() => monthWindow(new Date()), []);
  const ledger = useMemo(() => deriveLedger(entries), [entries]);

  useEffect(() => {
    // A draft typed before signing in survives the round-trip and wins; else the
    // existing ledger entry; else blank.
    const draft = readDraft(period);
    if (draft) { setForm(draft); return; }
    const row = (entries || []).find((item) => String(item.period) === period);
    setForm({
      tax_in: String(row?.tax_in ?? ''),
      savings_in: String(row?.savings_in ?? ''),
      hl_in: String(row?.hl_in ?? ''),
      savings_out: String(row?.savings_out ?? ''),
      hl_value: row?.hl_value == null ? '' : String(row.hl_value),
    });
  }, [period, entries]);

  // Keep the typed numbers if a sign-in redirect is needed to save.
  const updateForm = (next) => { setForm(next); writeDraft(period, next); };

  async function onSave(event) {
    event.preventDefault();
    const res = await fetch('/api/cockpit/jrl/month', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ period, ...form }),
    });
    const body = await res.json().catch(() => ({}));
    if (body.saved) {
      clearDraft(period);
      setNeedsSignIn(false);
      setNote('Saved to the ledger.');
      onSaved?.();
    } else if (body.error === 'supabase_user_required') {
      writeDraft(period, form); // keep what they typed through the sign-in
      setNeedsSignIn(true);
      setNote('');
    } else {
      setNote('Not saved. The ledger was left unchanged.');
    }
  }

  return (
    <>
      <MonthForm
        form={form}
        setForm={updateForm}
        period={period}
        setPeriod={() => {}}
        options={[period, ...window.options.filter((item) => item !== period)]}
        ledger={ledger}
        onSave={onSave}
        note={note}
      />
      {needsSignIn && (
        <div className="mf-signin">
          <p className="sub">Your numbers are saved on this screen. Sign in to the JRL ledger to post them.</p>
          <a className="btn" href={`/jrl/login?return=${encodeURIComponent('/#figures')}`}>Sign in to the JRL ledger →</a>
        </div>
      )}
      {!signedIn && !needsSignIn && (
        <p className="sub mf-hint">Type the figures and hit save — you’ll sign in to the JRL ledger once to post them.</p>
      )}
    </>
  );
}
