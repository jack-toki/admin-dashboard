'use client';
import { useEffect, useMemo, useState } from 'react';
import { deriveLedger } from '../../../lib/jrl/finance';
import { monthWindow } from '../../../lib/jrl/months';
import { MonthForm } from './JrlScreen';

// The hub that collects the month's figures. It lists each month that still
// needs figures (by month name), with the JRL ledger form inline and a jump
// into the Forecast for the Toki inputs.

export default function MonthlyFiguresScreen({ status, jrlEntries = [], jrlAuth, onSavedJrl, onOpenToki }) {
  const months = status?.months || [];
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
      {months.map((month) => (
        <section key={month.period} className="panel glass mf-month" id={`mf-${month.period}`}>
          <div className="mf-head">
            <h2>{month.label}{month.overdue ? ' · last month' : ' · this month'}</h2>
            <span className={month.done ? 'mf-pill done' : 'mf-pill todo'}>{month.done ? 'Complete' : 'Figures needed'}</span>
          </div>
          <div className="mf-grid">
            <div className="mf-col">
              <h3>Toki{month.tokiDone ? ' ✓' : ''}</h3>
              {month.tokiDone ? (
                <p className="sub">Forecast inputs for {month.label} are in.</p>
              ) : (
                <>
                  <p className="sub">{month.tokiMissing.length} input{month.tokiMissing.length === 1 ? '' : 's'} still blank: {month.tokiMissing.join(', ')}.</p>
                  <button type="button" className="btn" onClick={() => onOpenToki?.(month.period)}>Add Toki figures in Forecast</button>
                </>
              )}
            </div>
            <div className="mf-col">
              <h3>JRL{month.jrlDone ? ' ✓' : ''}</h3>
              {jrlAuth?.supabaseUser ? (
                <JrlMonthEntry period={jrlPeriod(month.period)} entries={jrlEntries} onSaved={onSavedJrl} done={month.jrlDone} />
              ) : (
                <p className="sub">Open JRL and sign in to the ledger to add {month.label}.</p>
              )}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

// JRL entries store periods as 'YYYY-MM-01'.
function jrlPeriod(period) {
  return /^\d{4}-\d{2}$/.test(period) ? `${period}-01` : period;
}

function JrlMonthEntry({ period, entries, onSaved, done }) {
  const [form, setForm] = useState({ tax_in: '', savings_in: '', hl_in: '', savings_out: '', hl_value: '' });
  const [note, setNote] = useState('');
  const window = useMemo(() => monthWindow(new Date()), []);
  const ledger = useMemo(() => deriveLedger(entries), [entries]);

  useEffect(() => {
    const row = (entries || []).find((item) => String(item.period) === period);
    setForm({
      tax_in: String(row?.tax_in ?? ''),
      savings_in: String(row?.savings_in ?? ''),
      hl_in: String(row?.hl_in ?? ''),
      savings_out: String(row?.savings_out ?? ''),
      hl_value: row?.hl_value == null ? '' : String(row.hl_value),
    });
  }, [period, entries]);

  async function onSave(event) {
    event.preventDefault();
    const res = await fetch('/api/cockpit/jrl/month', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ period, ...form }),
    });
    const body = await res.json().catch(() => ({}));
    if (body.saved) {
      setNote('Saved to the ledger.');
      onSaved?.();
    } else {
      setNote(body.error === 'supabase_user_required'
        ? 'Not saved. Sign in with the JRL account first.'
        : 'Not saved. The ledger was left unchanged.');
    }
  }

  // The period is pinned to this month here; the dropdown stays on it.
  return (
    <MonthForm
      form={form}
      setForm={setForm}
      period={period}
      setPeriod={() => {}}
      options={[period, ...window.options.filter((item) => item !== period)]}
      ledger={ledger}
      onSave={onSave}
      note={note}
    />
  );
}
