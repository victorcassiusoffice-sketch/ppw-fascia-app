// SchedulePicker — Library "Add to Stack" calendar window (Vic item 2).
//
// Tapping Add on a Routine / Media / Protocol row opens this: a compact month
// grid; picking a day schedules the item (or the whole routine) onto that
// date's stack. Routines fan out via applyRoutineToDate; single items land as
// repeat-once anchored stacks.
//
// A routine that names the day it was made for (2026-12-23) offers that day
// first. One whose steps run past midnight, or over days, but names no day says
// that the day to pick is the one it starts on.

import React, { useState } from 'react';
import { useStore5, closeSchedule, addItemToDate, applyRoutineToDate, todayKey, planStart } from '../store5.js';
import { dayLabel } from '../daykey.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const keyOf = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();

export default function SchedulePicker() {
  const { scheduleTarget } = useStore5();
  return scheduleTarget ? <DayDialog key={scheduleTarget.id || scheduleTarget.item?.title} t={scheduleTarget} /> : null;
}

function DayDialog({ t }) {
  const [monthOff, setMonthOff] = useState(0);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState('');
  const locked = React.useRef(false);
  const dialog = React.useRef(null);
  React.useEffect(() => {
    const el = dialog.current;
    const prior = document.activeElement;
    el.focus({ preventScroll: true });
    return () => { if (prior?.isConnected) prior.focus({ preventScroll: true }); };
  }, []);
  React.useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(closeSchedule, 1400);
    return () => clearTimeout(timer);
  }, [msg]);
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); closeSchedule(); return; }
    if (e.key !== 'Tab') return;
    const controls = Array.from(dialog.current.querySelectorAll('button:not(:disabled)'));
    const i = controls.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === controls.length - 1)) {
      e.preventDefault();
      controls[e.shiftKey ? controls.length - 1 : 0]?.focus();
    }
  };

  const today = new Date();
  const view = new Date(today.getFullYear(), today.getMonth() + monthOff, 1);
  const y = view.getFullYear(), mo = view.getMonth();
  const firstDow = (new Date(y, mo, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, mo + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const todayK = todayKey();
  const tomorrowK = keyOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));

  const { routines } = useStore5();
  const routine = t.type === 'routine' ? routines.find((r) => r.id === t.id) : null;
  const own = planStart(routine);
  // A plan that is over has no day of its own left. Offer the one its sheet named.
  const start = own && !own.open ? own.next : own;
  const follows = !!routine?.items?.some((it) => (it?.dayOffset ?? it?._day) > 0);

  const title = t.type === 'routine' ? (t.name || 'Routine') : (t.item && t.item.title) || 'Stack';

  const pick = (dateKey) => {
    if (locked.current) return;
    locked.current = true;
    setError('');
    let res;
    if (t.type === 'routine') res = applyRoutineToDate(t.id, dateKey, true);
    else res = addItemToDate(t.item, dateKey);
    if (res.upsell) { closeSchedule(); return; }
    if (res.ok) {
      const label = dateKey === todayK ? 'today' : dayLabel(dateKey);
      setMsg(`Added ${follows ? 'from' : 'to'} ${label}`);
      dialog.current.focus({ preventScroll: true });
    } else {
      locked.current = false;
      setError(res.storageError
        ? 'Could not save this day. Check browser storage and try again.'
        : 'This routine is no longer available. Reopen it from your Library.');
    }
  };

  const chev = (d) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
      <div onClick={closeSchedule} style={{ position: 'absolute', inset: 0, background: 'rgba(20,26,38,.5)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', animation: 'ppwFade .3s ease both' }} />
      <div ref={dialog} role="dialog" aria-modal="true" tabIndex={-1} aria-label="Choose a day" onKeyDown={onKey} style={{ position: 'relative', outline: 'none', maxHeight: '100%', overflowY: 'auto', width: '100%', maxWidth: 360, borderRadius: 26, padding: '18px 16px 16px', background: 'var(--surface-strong)', backdropFilter: 'var(--blur-heavy)', WebkitBackdropFilter: 'var(--blur-heavy)', border: '1px solid var(--rim)', boxShadow: 'var(--elev-hi)', animation: 'ppwSheetIn .4s cubic-bezier(.3,1.3,.4,1) both' }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink)', textShadow: 'var(--emboss)' }}>Choose a day</div>
        <div style={{ marginTop: 4, fontSize: 17, fontWeight: 600, letterSpacing: '.015em', textShadow: 'var(--emboss)', overflowWrap: 'anywhere' }}>{title}</div>
        {start && (
          <button disabled={!!msg} onClick={() => pick(start.key)} style={{ width: '100%', marginTop: 14, padding: '10px 12px', borderRadius: 14, border: '1px solid var(--acc-rim)', background: '#b9eee2', color: '#112b34', fontSize: 16, fontWeight: 700, lineHeight: 1.35, letterSpacing: '.025em' }}>
            {dayLabel(start.key)}
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{own.open ? 'This plan’s day' + (start.away === 0 ? ', today' : '') : start.away === 0 ? 'Today. There is still time.' : 'Next day with time for it'}</span>
          </button>
        )}
        {follows && <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.45, color: 'var(--ink)' }}>Pick the day it starts. Later steps land on the days after.</p>}
        <div style={{ display: 'flex', gap: 8, marginTop: start ? 8 : 14 }}>
          {[[todayK, 'Today'], [tomorrowK, 'Tomorrow']].filter(([key]) => key !== start?.key).map(([key, label]) => (
            <button key={key} disabled={!!msg} onClick={() => pick(key)} style={{ flex: 1, minHeight: 44, borderRadius: 14, border: '1px solid var(--acc-rim)', background: start ? 'transparent' : '#b9eee2', color: start ? 'var(--ink)' : '#112b34', fontSize: 14, fontWeight: 700, letterSpacing: '.025em' }}>{label}</button>
          ))}
        </div>
        {error && <div role="alert" style={{ marginTop: 10, color: 'var(--ink)', fontSize: 14 }}>{error}</div>}
        <div role="status" style={{ minHeight: 20, marginTop: 8, fontSize: 14, fontWeight: 650, color: 'var(--ink)', textAlign: 'center' }}>{msg || 'Or pick a date below'}</div>

        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 14.5, fontWeight: 700, textShadow: 'var(--emboss)' }}>{MONTHS[mo]} {y}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button disabled={!!msg} onClick={() => setMonthOff((m) => m - 1)} aria-label="Previous month" style={{ width: 36, height: 36, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--disc)', border: '1px solid var(--rim)', color: 'var(--ink)' }}>{chev('M15 6l-6 6 6 6')}</button>
            <button disabled={!!msg} onClick={() => setMonthOff((m) => m + 1)} aria-label="Next month" style={{ width: 36, height: 36, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--disc)', border: '1px solid var(--rim)', color: 'var(--ink)' }}>{chev('M9 6l6 6-6 6')}</button>
          </div>
        </div>

        <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, fontSize: 10, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--dim)', textAlign: 'center' }}>
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div style={{ marginTop: 4, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
          {cells.map((d, i) => {
            if (d === null) return <div key={'b' + i} style={{ height: 40 }} />;
            const k = y + '-' + (mo + 1) + '-' + d;
            const isToday = k === todayK;
            return (
              <button key={k} disabled={!!msg} aria-current={isToday ? 'date' : undefined} aria-label={new Date(y, mo, d).toLocaleDateString(undefined, { dateStyle: 'full' })} onClick={() => pick(k)} style={{ height: 40, borderRadius: 12, border: `1px solid ${isToday ? 'var(--acc-rim)' : 'transparent'}`, background: isToday ? '#b9eee2' : 'transparent', color: isToday ? '#112b34' : 'var(--ink)', fontSize: 13.5, fontWeight: isToday ? 800 : 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{d}</button>
            );
          })}
        </div>

        <button onClick={closeSchedule} style={{ marginTop: 10, width: '100%', height: 44, background: 'none', border: 'none', color: 'var(--ink)', fontSize: 14, fontWeight: 600 }}>{msg ? 'Done' : 'Cancel'}</button>
      </div>
    </div>
  );
}
