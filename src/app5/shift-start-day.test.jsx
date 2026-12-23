// The day a plan was made for (2026-12-23).
//
// Someone plans a break on ppwellness.co for a shift that starts on a given day
// and opens the plan here, straight away or through Atlas Bod. Three things went
// wrong on that road, and these pin them:
//
//   1. nobody was told which day to pick, so on a night shift the 02:00 pause
//      could land a day late;
//   2. "Seated movement" was not on the sheet where the person decides;
//   3. the same plan could arrive by both doors and be added twice.
//
// Eight readers then tried to break the mend. What they found is pinned here too:
// a changed plan sent again, a repeating plan opened on a later day or put off,
// the evening after a night shift, and a card the person has restyled. So is what
// two more found: advice that would have cost a good card, one shift turned into
// every day, and sentences that were not true of every card.
//
// The clock is set in every test. A rule about dates that only holds on the day
// it was written is not a rule.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, screen, act, fireEvent } from '@testing-library/react';
import {
  setState, getState, setPendingShare, createRoutine, parseRoutineLink, routineToLink, routineItemsForSave,
  planStart, itemsForDate, addItemsToToday, updateRoutine, routineMeta, updateItem, setItemTime,
} from './store5.js';
import { transport, examine } from './connect/library.js';
import { dayLabel } from './daykey.js';
import App5 from './App5.jsx';
import SharedRoutineSheet from './screens/SharedRoutineSheet.jsx';
import SchedulePicker from './screens/SchedulePicker.jsx';

const LS = (k) => 'ppw5.' + k;
// Built here, not with routineToLink, so a change to the wire fails these tests.
const payload = (obj) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj))))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const at = (y, m, d, h = 12, min = 0) => vi.setSystemTime(new Date(y, m - 1, d, h, min));

// A hotel shift, 22:00 on Wednesday to 06:00 on Thursday, taken seated.
const NIGHT = {
  p: 'ppwr', v: 2, n: 'My working day · Wed 23 Dec', a: 'Peak Performance Wellness', s: '2026-12-23',
  i: [
    { t: 'Take a quiet moment to notice your surroundings', k: 'note', h: '23:30', r: 'once' },
    { t: 'Seated office routine', m: 'Seated movement', u: 'https://www.youtube.com/watch?v=wOrF6dagTbE', h: '02:00', r: 'once', d: 1 },
  ],
};
const DAY = { ...NIGHT, i: [{ ...NIGHT.i[1], h: '10:30', d: undefined }] };
const held = (wire) => { const r = parseRoutineLink('#r=' + payload(wire)); setPendingShare(r); return r; };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at(2026, 12, 23, 15);
  localStorage.clear(); sessionStorage.clear();
  if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};
  if (!window.scrollTo) window.scrollTo = () => {};
  window.history.replaceState({}, '', '/');
  setState({
    pendingShare: null, shareError: null, shareHidden: false,
    screen: 'stack', viewDate: null, coach: null, journalOpen: false, hint: null,
    guide: { q: {}, welcomed: 1 }, hints: {}, hintsOff: true,
    onboarded: true, firstRunChoice: true, termsOk: true, signedIn: false, premium: true,
    addOpen: false, aiOpen: false, termsOpen: false, accountOpen: false, completedOpen: false, connectTab: null,
    playerItem: null, scheduleTarget: null, repeatId: null, premiumUpsell: null,
    routines: [], deckItems: [], selectedIds: [], doneByDate: {},
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('the start day on the wire', () => {
  it('is read as a day key, and a padded date is the same day', () => {
    expect(parseRoutineLink(payload(NIGHT)).start).toBe('2026-12-23');
    expect(parseRoutineLink(payload({ ...NIGHT, s: '2027-01-04' })).start).toBe('2027-1-4');
  });

  it.each([['2026-02-31'], ['23/12/2026'], ['2026-12-23T22:00'], [20261223], [''], [null], [{ y: 2026 }], [['2026-12-23']]])(
    'ignores %j and still opens the plan', (s) => {
      const r = parseRoutineLink(payload({ ...NIGHT, s }));
      expect(r.ok).toBe(true);
      expect(r.items.length).toBe(2);
      expect(r.start).toBeNull();
    });

  it('stays with the plan: held, on disk, saved, sent on and moved to another device', () => {
    const r = held(NIGHT);
    expect(getState().pendingShare.start).toBe('2026-12-23');
    expect(JSON.parse(localStorage.getItem(LS('pendingShare'))).start).toBe('2026-12-23');
    const saved = createRoutine(r.name, routineItemsForSave(r.items), routineMeta(getState().pendingShare), true);
    expect(saved.start).toBe('2026-12-23');
    const link = routineToLink(saved);
    expect(JSON.parse(atob(link.split('#r=')[1].replace(/-/g, '+').replace(/_/g, '/'))).s).toBe('2026-12-23');
    const wire = transport(saved);
    expect(wire).toBeTruthy();
    expect(examine(wire, []).incoming.start).toBe('2026-12-23');
    // The Studio rewrites author, goal and version. The day is not its to lose.
    updateRoutine(saved.id, { author: 'Victor', ...routineMeta({ version: 2 }) });
    expect(getState().routines[0].start).toBe('2026-12-23');
  });

  it('is written padded, the way ppwellness.co writes it', () => {
    const link = routineToLink({ name: 'x', start: '2027-1-4', items: [{ title: 'a', time: '09:00' }] });
    expect(atob(link.split('#r=')[1].replace(/-/g, '+').replace(/_/g, '/'))).toContain('"s":"2027-01-04"');
  });

  it('is absent from a routine that has none', () => {
    const link = routineToLink({ name: 'x', items: [{ title: 'a', time: '09:00' }] });
    expect(atob(link.split('#r=')[1].replace(/-/g, '+').replace(/_/g, '/'))).not.toContain('"s"');
    expect(planStart({ items: [{ title: 'a' }] })).toBeNull();
    expect(planStart(null)).toBeNull();
  });
});

describe('a shift whose first pause is after midnight', () => {
  // 22:00 on Wednesday to 06:00 on Thursday, and nothing before 02:00.
  const LATE = { ...NIGHT, i: [{ ...NIGHT.i[1] }, { ...NIGHT.i[0], h: '02:01', d: 1 }] };

  it('counts from the first day that holds a step', () => {
    const r = held(LATE);
    expect(r.start).toBe('2026-12-24');
    expect(r.items.map((x) => x._day || 0)).toEqual([0, 0]);
    // and says the same when it is sent on
    const again = parseRoutineLink(routineToLink(r));
    expect([again.start, ...again.items.map((x) => x._day || 0)]).toEqual(['2026-12-24', 0, 0]);
  });

  it('names Thursday on the button and in the answer, and opens it', () => {
    held(LATE);
    render(<SharedRoutineSheet />);
    expect(screen.getByText(/starts Thu 24 Dec/)).toBeTruthy();
    fireEvent.click(screen.getByText('Add to Thu 24 Dec'));
    expect(screen.getByText('2 stacks added to Thu 24 Dec')).toBeTruthy();
    expect(screen.getByText('They are on your Stack, each at its own time.')).toBeTruthy();
    fireEvent.click(screen.getByText('Open Thu 24 Dec'));
    expect(itemsForDate(getState().viewDate).map((x) => x.time)).toEqual(['02:00', '02:01']);
  });

  it('leaves a link without a start day exactly as it was', () => {
    const r = held({ ...LATE, s: undefined });
    expect(r.start).toBeNull();
    expect(r.items.map((x) => x._day)).toEqual([1, 1]);
  });
});

describe('which day that is, seen from today', () => {
  const plan = (start, repeat, offsets = [0]) => ({ start, items: offsets.map((d) => ({ title: 'a', repeat, _day: d })) });

  it('keeps a shift that began yesterday while a step still falls today', () => {
    at(2026, 12, 24, 0, 30);
    expect(planStart(plan('2026-12-23', 'once', [0, 1]))).toMatchObject({ key: '2026-12-23', away: -1, open: true, spans: true });
    expect(planStart(plan('2026-12-23', 'once', [0]))).toMatchObject({ open: false, spans: false });
  });

  it('moves a repeating plan on in its own rhythm, never to another weekday', () => {
    at(2027, 1, 9);                                   // a Saturday
    expect(planStart(plan('2026-12-23', 'weekly'))).toMatchObject({ key: '2027-1-13', away: 4, open: true });
    expect(planStart(plan('2026-12-23', 'daily'))).toMatchObject({ key: '2027-1-9', away: 0, open: true });
    expect(planStart(plan('2026-12-23', '3'))).toMatchObject({ key: '2027-1-10', open: true });
    // Weekly nights: the shift that began last night is still the current one.
    at(2027, 1, 14, 1);
    expect(planStart(plan('2026-12-23', 'weekly', [0, 1]))).toMatchObject({ key: '2027-1-13', away: -1, open: true });
  });

  // No single move keeps such steps in time with each other. Left on a first day
  // long gone, the one-off step would be added to the past.
  it('is over once its first day is, when its steps repeat differently', () => {
    const mixed = { start: '2026-12-23', items: [{ title: 'a', repeat: 'weekly', time: '10:30' }, { title: 'b', repeat: 'once', time: '12:30' }] };
    at(2026, 12, 23, 23, 30);                         // late the same evening is still that day
    expect(planStart(mixed)).toMatchObject({ key: '2026-12-23', away: 0, open: true });
    at(2027, 1, 9, 8);
    expect(planStart(mixed)).toMatchObject({ key: '2026-12-23', open: false, next: { key: '2027-1-9', away: 0, spans: true } });
    // A step still to come does not keep it open: the one-off would land three days back.
    at(2026, 12, 26, 8);
    expect(planStart({ start: '2026-12-23', items: [{ title: 'a', time: '09:00' }, { title: 'b', repeat: 'daily', time: '09:00', _day: 4 }] }))
      .toMatchObject({ open: false, next: { key: '2026-12-26' } });
  });

  it('is over half a day after its last step, not at the turn of the date', () => {
    const pause = (time, start = '2026-12-23') => ({ start, items: [{ title: 'a', time }] });
    at(2026, 12, 23, 15);
    expect(planStart(pause('10:30')).open).toBe(true);           // a few hours late is still that day
    expect(planStart(pause(undefined)).open).toBe(true);
    at(2026, 12, 23, 13, 59);
    expect(planStart(pause('02:00')).open).toBe(true);
    at(2026, 12, 23, 14);
    expect(planStart(pause('02:00')).open).toBe(false);          // last night's shift
  });

  it('names the next day that still has time for a plan that is over', () => {
    at(2026, 12, 28, 12);
    const over = (time, d) => planStart({ start: '2026-12-23', items: [{ title: 'a', time, _day: d }] }).next;
    expect(over('23:30')).toMatchObject({ key: '2026-12-28', away: 0 });
    expect(over('10:30')).toMatchObject({ key: '2026-12-29', away: 1 });
    expect(over('02:00', 1)).toMatchObject({ key: '2026-12-28', away: 0 });
    expect(over(undefined)).toMatchObject({ key: '2026-12-29', away: 1 });      // it would land at 09:00
  });

  it('names the year only when it is not this one', () => {
    expect(dayLabel('2026-12-23')).toBe('Wed 23 Dec');
    expect(dayLabel('2027-1-4')).toBe('Mon 4 Jan 2027');
  });
});

describe('the sheet for a plan with its own day', () => {
  it('shows how the person takes part, and real dates past midnight', () => {
    held(NIGHT);
    render(<SharedRoutineSheet />);
    expect(screen.getByText('Seated movement')).toBeTruthy();
    expect(screen.getByText('23:30 · Just once · Wed 23 Dec')).toBeTruthy();
    expect(screen.getByText('02:00 · Just once · Thu 24 Dec')).toBeTruthy();
    expect(screen.getByText('2 stacks · starts today, Wed 23 Dec')).toBeTruthy();
    expect(screen.queryByText('Add all to today')).toBeNull();
  });

  // The fault itself. At half past midnight "today" is Thursday, and the pause
  // used to land on Friday.
  it('puts a night shift on the right days, opened after midnight', () => {
    at(2026, 12, 24, 0, 30);
    held(NIGHT);
    render(<SharedRoutineSheet />);
    expect(screen.getByText('2 stacks · started Wed 23 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText('Add from Wed 23 Dec'));
    expect(getState().deckItems.map((x) => [x.time, x.anchor])).toEqual([['23:30', '2026-12-23'], ['02:00', '2026-12-24']]);
    expect(itemsForDate('2026-12-24').map((x) => x.meta)).toEqual(['Seated movement']);
    expect(itemsForDate('2026-12-25')).toEqual([]);
    expect(screen.getByText('2 stacks added from Wed 23 Dec')).toBeTruthy();
    expect(screen.getByText('They are on your Stack, each on its own day, at its own time.')).toBeTruthy();
    expect(getState().pendingShare).toBeNull();
    // On disk before anyone is told, not on a timer.
    expect(JSON.parse(localStorage.getItem(LS('stacks'))).d.length).toBe(2);
  });

  it('says so when the plan is already there, and adds only what is new', () => {
    held(DAY);
    const first = render(<SharedRoutineSheet />);
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    expect(screen.getByText('1 stack added to Wed 23 Dec')).toBeTruthy();
    expect(screen.getByText('It is on your Stack today, at 10:30.')).toBeTruthy();
    first.unmount();

    held(DAY);
    const second = render(<SharedRoutineSheet />);
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(getState().deckItems.length).toBe(1);
    second.unmount();

    held({ ...DAY, i: [...DAY.i, { t: 'Check your meal', k: 'note', h: '12:00', r: 'once' }] });
    render(<SharedRoutineSheet />);
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    expect(screen.getByText('1 stack added to Wed 23 Dec')).toBeTruthy();
    expect(screen.getByText(/1 already there\./)).toBeTruthy();
    expect(getState().deckItems.length).toBe(2);
  });

  it('opens a day still to come, so the plan can be seen there', () => {
    at(2026, 12, 21);
    held(DAY);
    render(<SharedRoutineSheet />);
    expect(screen.getByText('1 stack · starts Wed 23 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    expect(screen.getByText('It is on your Stack for Wed 23 Dec, at 10:30.')).toBeTruthy();
    fireEvent.click(screen.getByText('Open Wed 23 Dec'));
    expect(getState().viewDate).toBe('2026-12-23');
    expect(getState().screen).toBe('stack');
  });

  it('says when the day has passed, and offers the next one that has time for it', () => {
    at(2026, 12, 28);
    held(NIGHT);
    render(<SharedRoutineSheet />);
    expect(screen.getByText('2 stacks · was for Wed 23 Dec')).toBeTruthy();
    expect(screen.getByText('That time has passed. Save the plan to use again, or start it on Mon 28 Dec.')).toBeTruthy();
    fireEvent.click(screen.getByText('Add from Mon 28 Dec'));
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-28', '2026-12-29']);
    // It used to add "each on the day it was sent for", which was no longer so.
    expect(screen.getByText('They are on your Stack, each on its own day, at its own time.')).toBeTruthy();
  });

  it('starts a plan with mixed repeats afresh once its first day has passed', () => {
    at(2027, 1, 9, 8);
    held({ ...DAY, i: [{ ...DAY.i[0], r: 'daily' }, { ...DAY.i[0], h: '12:30' }] });
    render(<SharedRoutineSheet />);
    expect(screen.getByText('2 stacks · started Wed 23 Dec 2026')).toBeTruthy();
    expect(screen.getByText('Its first day has passed. Save the plan to use again, or start it on Sat 9 Jan.')).toBeTruthy();
    fireEvent.click(screen.getByText('Add from Sat 9 Jan'));
    expect(itemsForDate('2027-1-9').map((x) => x.time)).toEqual(['10:30', '12:30']);
  });

  // Seven in the evening after the shift. The date of the 02:00 pause is still
  // today's, so the sheet used to offer the finished shift as if it lay ahead.
  it('gives the evening after a night shift the night to come', () => {
    at(2026, 12, 24, 19);
    held(NIGHT);
    const two = render(<SharedRoutineSheet />);
    expect(screen.getByText('2 stacks · was for Wed 23 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText('Add from Thu 24 Dec'));
    expect(getState().deckItems.map((x) => [x.time, x.anchor])).toEqual([['23:30', '2026-12-24'], ['02:00', '2026-12-25']]);
    two.unmount();

    setState({ deckItems: [] });
    held({ ...NIGHT, i: [NIGHT.i[1]] });
    render(<SharedRoutineSheet />);
    expect(screen.getByText('1 stack · was for Thu 24 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText('Add to Fri 25 Dec'));
    expect(getState().deckItems.map((x) => [x.time, x.anchor])).toEqual([['02:00', '2026-12-25']]);
    expect(screen.getByText('Open Fri 25 Dec')).toBeTruthy();
  });

  it('keeps a weekly plan on its weekday', () => {
    at(2026, 12, 26);
    held({ ...DAY, i: DAY.i.map((x) => ({ ...x, r: 'weekly' })) });
    render(<SharedRoutineSheet />);
    expect(screen.getByText('10:30 · Weekly · from Wed 30 Dec')).toBeTruthy();
    // Its name says "from Wed 23 Dec". A second "starts" beside that made two first days.
    expect(screen.getByText('1 stack · next one Wed 30 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText('Add from Wed 30 Dec'));
    expect(getState().deckItems[0]).toMatchObject({ anchor: '2026-12-30', repeat: 'weekly' });
  });

  it('keeps the plan when the device cannot save it', () => {
    held(DAY);
    render(<SharedRoutineSheet />);
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (k, v) {
      if (k === LS('stacks')) throw new Error('full');
      return real.call(this, k, v);
    });
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    expect(screen.getByText(/could not save the plan/)).toBeTruthy();
    expect(getState().deckItems).toEqual([]);
    expect(getState().pendingShare).toBeTruthy();
  });

  it('carries "Seated movement" onto the day itself, from the link to the card', async () => {
    window.history.replaceState({}, '', '/#r=' + payload(DAY));
    await act(async () => { render(<App5 />); });
    expect(window.location.hash).toBe('');
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    fireEvent.click(screen.getByText('Done'));
    expect(screen.getByText('Seated office routine')).toBeTruthy();
    expect(screen.getByText('Seated movement')).toBeTruthy();
  });

  // A newcomer added the plan and the welcome opened over the answer 700ms later,
  // so nobody new ever read that it had landed.
  it('lets a newcomer read that the plan landed before the welcome opens', async () => {
    setState({ guide: { q: {} } });
    held(DAY);
    await act(async () => { render(<App5 />); });
    fireEvent.click(screen.getByText('Add to Wed 23 Dec'));
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    expect(screen.getByText('1 stack added to Wed 23 Dec')).toBeTruthy();
    expect(screen.queryByText('Your Stack — the real one.')).toBeNull();
    fireEvent.click(screen.getByText('Done'));
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    expect(screen.getByText('Your Stack — the real one.')).toBeTruthy();
  });
});

describe('the same plan, opened again', () => {
  const take = (wire, button) => { cleanup(); held(wire); render(<SharedRoutineSheet />); fireEvent.click(screen.getByText(button)); };
  const every = (r, s = DAY.s) => ({ ...DAY, s, i: DAY.i.map((x) => ({ ...x, r })) });
  const taking = (m) => ({ ...DAY, i: [{ ...DAY.i[0], m }] });

  // The planner sends one neutral title whichever way someone takes part. Going
  // from seated to watching was thrown away as "already there".
  it('puts a changed way of taking part on the card that is there', () => {
    const own = { id: 'own', title: 'My own walk', time: '10:30', anchor: '2026-12-23', repeat: 'once', meta: 'slowly' };
    setState({ deckItems: [own] });
    take(DAY, 'Add to Wed 23 Dec');
    const id = getState().deckItems[1].id;
    take(taking('Watch or imagine'), 'Add to Wed 23 Dec');
    expect(screen.getByText('1 stack updated')).toBeTruthy();
    expect(screen.getByText('It now matches this plan. Nothing was added twice.')).toBeTruthy();
    expect(getState().deckItems[0]).toEqual(own);
    expect(getState().deckItems.slice(1).map((x) => [x.id, x.meta])).toEqual([[id, 'Watch or imagine']]);
    expect(JSON.parse(localStorage.getItem(LS('stacks'))).d.map((x) => x.meta)).toEqual(['slowly', 'Watch or imagine']);
    // and the same plan once more changes nothing
    take(taking('Watch or imagine'), 'Add to Wed 23 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
  });

  it('keeps what a card says when the plan says nothing about it', () => {
    take(DAY, 'Add to Wed 23 Dec');
    take(taking(undefined), 'Add to Wed 23 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(getState().deckItems.map((x) => x.meta)).toEqual(['Seated movement']);
  });

  it.each([['daily', 24, 'Thu 24 Dec'], ['weekly', 30, 'Wed 30 Dec']])('does not double a %s plan opened on a later day', (r, date, day) => {
    take(every(r), 'Add from Wed 23 Dec');
    at(2026, 12, date, 7);
    take(every(r), 'Add from ' + day);
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(getState().deckItems.length).toBe(1);
    expect(itemsForDate('2026-12-' + date).length).toBe(1);
  });

  // The planner moves a saved daily plan to today by itself. The answer used to say
  // how to start again from there: delete the card, and its ticks with it.
  it('leaves a running plan alone when the planner has moved it on', () => {
    take(every('daily'), 'Add from Wed 23 Dec');
    at(2026, 12, 24, 7);
    take(every('daily', '2026-12-24'), 'Add from Thu 24 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(screen.getByText('You have it every day from Wed 23 Dec. Nothing was added twice.')).toBeTruthy();
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-23']);
  });

  // One shift first, then every day: that was two cards for one pause.
  it('makes one card of a plan tried once and then repeated', () => {
    take(DAY, 'Add to Wed 23 Dec');
    const { id } = getState().deckItems[0];
    setState({ doneByDate: { '2026-12-23': [{ id, at: '10:35' }] } });
    take(every('weekly'), 'Add from Wed 23 Dec');
    take(every('daily'), 'Add from Wed 23 Dec');
    expect(screen.getByText('1 stack updated')).toBeTruthy();
    expect(screen.getByText('It now matches this plan. Nothing was added twice.')).toBeTruthy();
    expect(getState().deckItems.map((x) => [x.id, x.anchor, x.repeat])).toEqual([[id, '2026-12-23', 'daily']]);
    expect(getState().doneByDate['2026-12-23'].map((x) => x.id)).toEqual([id]);
    // Fewer days take none away. The answer says how it runs.
    for (const [r, button] of [['weekly', 'Add from Wed 23 Dec'], ['once', 'Add to Wed 23 Dec']]) {
      take(every(r), button);
      expect(screen.getByText('Already on your Stack')).toBeTruthy();
      expect(screen.getByText('You have it every day from Wed 23 Dec. Nothing was added twice.')).toBeTruthy();
    }
    expect(getState().deckItems.length).toBe(1);
  });

  it('keeps a daily card as it is when one shift is taken another way', () => {
    take(every('daily'), 'Add from Wed 23 Dec');
    take({ ...taking('Watch or imagine'), s: '2026-12-25' }, 'Add to Fri 25 Dec');
    expect(getState().deckItems.map((x) => [x.repeat, x.anchor, x.meta])).toEqual([
      ['daily', '2026-12-23', 'Seated movement'], ['once', '2026-12-25', 'Watch or imagine'],
    ]);
    expect(screen.getByText('It is on your Stack for Fri 25 Dec, at 10:30. You also have it every day from Wed 23 Dec, at 10:30.')).toBeTruthy();
  });

  it('says that the old day or time stays when a plan is moved', () => {
    const eleven = { ...DAY, i: [{ ...DAY.i[0], h: '11:00' }] };
    take(DAY, 'Add to Wed 23 Dec');
    expect(screen.queryByText(/still there|also have/)).toBeNull();
    take(eleven, 'Add to Wed 23 Dec');
    expect(screen.getByText('It is on your Stack today, at 11:00. You also have it today, at 10:30.')).toBeTruthy();
    // Moved back again. Nothing is new, and the other time is still named.
    take(DAY, 'Add to Wed 23 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(screen.getByText('You also have it today, at 11:00. Nothing was added twice.')).toBeTruthy();
    take(every('daily'), 'Add from Wed 23 Dec');
    expect(screen.getByText('It now matches this plan. You also have it today, at 11:00. Nothing was added twice.')).toBeTruthy();
    // On two other times or days there is no one card to name.
    take({ ...eleven, s: '2026-12-25' }, 'Add to Fri 25 Dec');
    expect(screen.getByText('It is on your Stack for Fri 25 Dec, at 11:00. What you added for other times or days is still there.')).toBeTruthy();
    // Two that run alike are told apart by their times.
    setState({ deckItems: [] });
    take(every('daily'), 'Add from Wed 23 Dec');
    take({ ...eleven, i: [{ ...eleven.i[0], r: 'daily' }] }, 'Add from Wed 23 Dec');
    at(2026, 12, 24, 7);
    take({ ...eleven, i: [{ ...eleven.i[0], r: 'daily' }], s: '2026-12-24' }, 'Add from Thu 24 Dec');
    expect(screen.getByText('You have it every day from Wed 23 Dec, at 11:00. You also have it every day from Wed 23 Dec, at 10:30. Nothing was added twice.')).toBeTruthy();
    // A shift that is over is not in anyone's way.
    setState({ deckItems: [] });
    take(every('once', '2026-12-24'), 'Add to Thu 24 Dec');
    at(2027, 1, 6);
    take(every('once', '2027-01-06'), 'Add to Wed 6 Jan');
    expect(screen.queryByText(/still there|also have/)).toBeNull();
  });

  // The planner sets the prompts of one break a minute apart, always in the same
  // order. One prompt more moved the others along, and each came in a second time.
  describe('with one prompt more or less', () => {
    const PROMPTS = { move: 'Pause safely and notice one familiar movement', calm: 'Take a quiet moment to notice your surroundings', words: 'I can pause and choose my next step' };
    const pause = (names, r = 'once', extra = []) => ({ ...DAY, i: [...names.split(' ').map((g, i) => ({ t: PROMPTS[g], k: 'note', h: '12:3' + i, r })), ...extra] });
    const cards = () => getState().deckItems.map((x) => [x.time, Object.keys(PROMPTS).find((g) => PROMPTS[g] === x.title) || x.title, x.repeat]).sort();

    it('moves the others along instead of adding them again', () => {
      take(pause('calm words'), 'Add to Wed 23 Dec');
      const ids = getState().deckItems.map((x) => x.id);
      take(pause('move calm words'), 'Add to Wed 23 Dec');
      expect(cards()).toEqual([['12:30', 'move', 'once'], ['12:31', 'calm', 'once'], ['12:32', 'words', 'once']]);
      expect(getState().deckItems.slice(0, 2).map((x) => x.id)).toEqual(ids);
      expect(screen.getByText('It is on your Stack today, at 12:30. 2 updated.')).toBeTruthy();
      take(pause('move calm words'), 'Add to Wed 23 Dec');
      expect(screen.getByText('Already on your Stack')).toBeTruthy();
      // One taken off again: the rest close up. Its own card is the person's to delete.
      take(pause('calm words'), 'Add to Wed 23 Dec');
      expect(cards()).toEqual([['12:30', 'calm', 'once'], ['12:30', 'move', 'once'], ['12:31', 'words', 'once']]);
      expect(screen.getByText('They now match this plan. Nothing was added twice.')).toBeTruthy();
    });

    it('finds a prompt again that was taken off and put back', () => {
      for (const names of ['move calm words', 'move calm', 'calm', 'calm words']) take(pause(names), 'Add to Wed 23 Dec');
      expect(cards()).toEqual([['12:30', 'calm', 'once'], ['12:30', 'move', 'once'], ['12:31', 'words', 'once']]);
    });

    it('does so for a plan that runs, also on a later day', () => {
      take(pause('calm words', 'daily'), 'Add from Wed 23 Dec');
      at(2026, 12, 24, 7);
      take({ ...pause('move calm words', 'daily'), s: '2026-12-24' }, 'Add from Thu 24 Dec');
      expect(cards()).toEqual([['12:30', 'move', 'daily'], ['12:31', 'calm', 'daily'], ['12:32', 'words', 'daily']]);
      expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-23', '2026-12-23', '2026-12-24']);
    });

    it('leaves a daily card at its minute when one shift has a prompt more', () => {
      take(pause('calm', 'daily'), 'Add from Wed 23 Dec');
      for (let i = 0; i < 2; i += 1) take(pause('move calm'), 'Add to Wed 23 Dec');
      expect(cards()).toEqual([['12:30', 'calm', 'daily'], ['12:30', 'move', 'once']]);
    });

    it('takes a time the person chose for a time of its own', () => {
      take(pause('calm'), 'Add to Wed 23 Dec');
      take({ ...DAY, i: [{ t: PROMPTS.calm, k: 'note', h: '12:35', r: 'once' }] }, 'Add to Wed 23 Dec');
      expect(cards().map((x) => x[0])).toEqual(['12:30', '12:35']);
      // So is a time agreed with a clinician. An extra reminder is safer than a missing one.
      const care = (h) => [{ t: 'Check your personal plan at the agreed time', k: 'note', h, r: 'once' }];
      setState({ deckItems: [] });
      take(pause('move', 'once', care('15:00')), 'Add to Wed 23 Dec');
      take(pause('move', 'once', care('15:05')), 'Add to Wed 23 Dec');
      expect(cards().map((x) => x[0])).toEqual(['12:30', '15:00', '15:05']);
      // Also when both stand close to the break.
      setState({ deckItems: [] });
      take(pause('move', 'once', care('12:38')), 'Add to Wed 23 Dec');
      take(pause('move', 'once', care('12:31')), 'Add to Wed 23 Dec');
      expect(cards().map((x) => x[0])).toEqual(['12:30', '12:31', '12:38']);
    });

    it('leaves a card that the person moved by hand', () => {
      const plan = pause('calm words', 'daily');
      take(plan, 'Add from Wed 23 Dec');
      const [calm, words] = getState().deckItems;
      setItemTime(calm.id, '12:36');
      take(plan, 'Add from Wed 23 Dec');
      expect(getState().deckItems.find((x) => x.id === calm.id).time).toBe('12:36');
      expect(cards()).toEqual([['12:30', 'calm', 'daily'], ['12:31', 'words', 'daily'], ['12:36', 'calm', 'daily']]);
      expect(screen.getByText('It is on your Stack from today, at 12:30. 1 already there. What you added for other times or days is still there.')).toBeTruthy();
      // The same for the last one of the break, and with a prompt more on a later day.
      setItemTime(words.id, '12:25');
      at(2026, 12, 24, 7);
      take({ ...pause('move calm words', 'daily'), s: '2026-12-24' }, 'Add from Thu 24 Dec');
      expect(getState().deckItems.find((x) => x.id === words.id).time).toBe('12:25');
      expect(getState().deckItems.find((x) => x.id === calm.id).time).toBe('12:36');
      expect(cards().map((x) => x[0])).toEqual(['12:25', '12:30', '12:31', '12:32', '12:36']);
    });
  });

  it('does not give one first day to cards that began on two', () => {
    const both = (m) => ({ ...DAY, s: '2026-12-28', i: [{ ...DAY.i[0], r: 'daily', m }, { t: 'Notice three sounds', k: 'note', h: '11:00', r: 'daily' }] });
    take(every('daily'), 'Add from Wed 23 Dec');
    take(both('Seated movement'), 'Add from Mon 28 Dec');
    expect(screen.getByText('It is on your Stack from Mon 28 Dec, at 11:00. 1 already there, every day from Wed 23 Dec.')).toBeTruthy();
    take(both('Seated movement'), 'Add from Mon 28 Dec');
    expect(screen.getByText('They run on different days. Nothing was added twice.')).toBeTruthy();
  });

  it('nor one rhythm to cards that run in two', () => {
    const both = { ...DAY, i: [{ ...DAY.i[0], r: 'weekly' }, { t: 'Notice three sounds', k: 'note', h: '11:00', r: 'weekly' }] };
    take(both, 'Add from Wed 23 Dec');
    take(both, 'Add from Wed 23 Dec');
    expect(screen.getByText('Nothing was added twice.')).toBeTruthy();
    setState({ deckItems: getState().deckItems.map((x, i) => (i ? x : { ...x, repeat: 'daily' })) });
    take(both, 'Add from Wed 23 Dec');
    expect(screen.getByText('They run on different days. Nothing was added twice.')).toBeTruthy();
  });

  it('says "it" for one changed card out of two', () => {
    const both = (m) => ({ ...DAY, i: [{ ...DAY.i[0], m }, { t: 'Notice three sounds', k: 'note', h: '11:00', r: 'once' }] });
    take(both('Seated movement'), 'Add to Wed 23 Dec');
    take(both('Watch or imagine'), 'Add to Wed 23 Dec');
    expect(screen.getByText('1 stack updated')).toBeTruthy();
    expect(screen.getByText('It now matches this plan. Nothing was added twice.')).toBeTruthy();
  });

  // Put off to Monday, it was answered "This plan starts Mon 28 Dec" while the
  // pauses went on every day from Wednesday.
  it('says a plan already runs when it is put off to a later day', () => {
    take(every('daily'), 'Add from Wed 23 Dec');
    take(every('daily', '2026-12-28'), 'Add from Mon 28 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(screen.getByText('You have it every day from Wed 23 Dec. Nothing was added twice.')).toBeTruthy();
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-23']);
    // the same when the way of taking part changed too
    take({ ...every('daily', '2026-12-28'), i: [{ ...DAY.i[0], r: 'daily', m: 'Watch or imagine' }] }, 'Add from Mon 28 Dec');
    expect(screen.getByText('1 stack updated')).toBeTruthy();
    expect(screen.getByText('You have it every day from Wed 23 Dec. Nothing was added twice.')).toBeTruthy();
  });

  it('says from when a weekly plan runs, between two of its days', () => {
    take(every('weekly'), 'Add from Wed 23 Dec');
    at(2026, 12, 25);
    take(every('weekly'), 'Add from Wed 30 Dec');
    expect(screen.getByText('You have it weekly from Wed 23 Dec. Nothing was added twice.')).toBeTruthy();
    expect(getState().deckItems.length).toBe(1);
  });

  it('puts the change on both cards the old version left, and moves one', () => {
    const twin = (id, anchor) => ({ id, title: DAY.i[0].t, url: DAY.i[0].u, time: '10:30', repeat: 'daily', anchor, meta: 'Seated movement' });
    setState({ deckItems: [twin('a', '2026-12-25'), twin('b', '2026-12-27')] });
    take({ ...every('daily'), i: [{ ...DAY.i[0], r: 'daily', m: 'Watch or imagine' }] }, 'Add from Wed 23 Dec');
    expect(getState().deckItems.map((x) => [x.id, x.anchor, x.meta])).toEqual([
      ['a', '2026-12-23', 'Watch or imagine'], ['b', '2026-12-27', 'Watch or imagine'],
    ]);
    // A look the person picked for one of them does not hold the other back.
    setState({ deckItems: [{ ...twin('a', '2026-12-23'), meta: 'Text · Pulse' }, twin('b', '2026-12-23')] });
    take({ ...every('daily'), i: [{ ...DAY.i[0], r: 'daily', m: 'Watch or imagine' }] }, 'Add from Wed 23 Dec');
    expect(getState().deckItems.map((x) => x.meta)).toEqual(['Text · Pulse', 'Watch or imagine']);
  });

  // The edit sheet writes the look someone picked in the same place as "Seated movement".
  it('leaves a card the person has restyled as it is', () => {
    take(DAY, 'Add to Wed 23 Dec');
    updateItem(getState().deckItems[0].id, { noteAnim: 'pulse', meta: 'Text · Pulse' });
    take(DAY, 'Add to Wed 23 Dec');
    expect(screen.getByText('Already on your Stack')).toBeTruthy();
    expect(getState().deckItems.map((x) => [x.meta, x.noteAnim])).toEqual([['Text · Pulse', 'pulse']]);
  });

  it('starts a repeating plan sooner instead of doubling it', () => {
    take(every('daily', '2026-12-25'), 'Add from Fri 25 Dec');
    take(every('daily'), 'Add from Wed 23 Dec');
    expect(screen.getByText('1 stack updated')).toBeTruthy();
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-23']);
  });

  it('still takes a one-off on two days, and weekly on two weekdays', () => {
    take(DAY, 'Add to Wed 23 Dec');
    take(every('once', '2026-12-25'), 'Add to Fri 25 Dec');
    expect(getState().deckItems.map((x) => [x.repeat, x.anchor])).toEqual([['once', '2026-12-23'], ['once', '2026-12-25']]);
    setState({ deckItems: [] });
    take(every('weekly'), 'Add from Wed 23 Dec');
    take(every('weekly', '2026-12-25'), 'Add from Fri 25 Dec');
    expect(getState().deckItems.map((x) => [x.repeat, x.anchor])).toEqual([['weekly', '2026-12-23'], ['weekly', '2026-12-25']]);
  });

  it('does not say a plan starts when it already has', () => {
    at(2026, 12, 24, 0, 30);
    take(NIGHT, 'Add from Wed 23 Dec');
    take(NIGHT, 'Add from Wed 23 Dec');
    expect(screen.getByText('Nothing was added twice.')).toBeTruthy();
    expect(screen.queryByText(/This plan starts/)).toBeNull();
  });
});

describe('a saved plan that is edited', () => {
  it('still moves to another device once its first-day step is taken out', () => {
    const r = parseRoutineLink(payload(NIGHT));
    const saved = createRoutine(r.name, routineItemsForSave(r.items), routineMeta(r), true);
    updateRoutine(saved.id, { items: getState().routines[0].items.slice(1) });
    const wire = transport(getState().routines[0]);
    expect(parseRoutineLink(wire)).toMatchObject({ ok: true, start: '2026-12-24' });
    expect(examine(wire, getState().routines).match).toBeTruthy();
  });
});

describe('choosing a day for a saved plan', () => {
  const choose = (wire) => {
    const r = parseRoutineLink(payload(wire));
    const saved = createRoutine(r.name, routineItemsForSave(r.items), routineMeta(r), true);
    setState({ scheduleTarget: { type: 'routine', id: saved.id, name: saved.name } });
    render(<SchedulePicker />);
  };

  it('offers the plan’s own day first, after midnight too', () => {
    at(2026, 12, 24, 0, 30);
    choose(NIGHT);
    expect(screen.getByText('Today')).toBeTruthy();
    fireEvent.click(screen.getByText('This plan’s day'));
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-23', '2026-12-24']);
    expect(screen.getByText('Added from Wed 23 Dec')).toBeTruthy();
  });

  it('does not offer the same day twice when it is today', () => {
    choose(DAY);
    expect(screen.getByText('This plan’s day, today')).toBeTruthy();
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
  });

  it('offers no passed day', () => {
    at(2026, 12, 28);
    choose(DAY);
    expect(screen.queryByText(/This plan’s day/)).toBeNull();
    expect(screen.getByText('Today')).toBeTruthy();
  });

  // "Today" was the bright button here, and put a 02:00 pause seventeen hours back.
  it('offers the evening after a night shift the night to come', () => {
    at(2026, 12, 24, 19);
    choose({ ...NIGHT, i: [NIGHT.i[1]] });
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.queryByText('Tomorrow')).toBeNull();
    fireEvent.click(screen.getByText('Next day with time for it'));
    expect(getState().deckItems.map((x) => [x.anchor, x.time])).toEqual([['2026-12-25', '02:00']]);
    expect(screen.getByText('Added to Fri 25 Dec')).toBeTruthy();
  });

  it('says so when the next day with time for it is today', () => {
    at(2026, 12, 28, 8);
    choose(DAY);
    fireEvent.click(screen.getByText('Today. There is still time.'));
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-28']);
  });

  // Lifestyle's own shift planner makes these: a step past midnight, no day named.
  it('says which day to pick when later steps follow the first day', () => {
    choose({ ...NIGHT, s: undefined });
    expect(screen.getByText('Pick the day it starts. Later steps land on the days after.')).toBeTruthy();
    cleanup();
    choose({ ...DAY, s: undefined });
    expect(screen.queryByText(/Pick the day it starts/)).toBeNull();
  });
});

describe('adding without a start day', () => {
  it('is unchanged, twice over', () => {
    addItemsToToday([{ title: 'a', time: '09:00', _day: 1 }]);
    addItemsToToday([{ title: 'a', time: '09:00', _day: 1 }]);
    expect(getState().deckItems.map((x) => x.anchor)).toEqual(['2026-12-24', '2026-12-24']);
  });

  it('says where the one card is, and keeps the old sentence for more', () => {
    held({ ...DAY, s: undefined });
    render(<SharedRoutineSheet />);
    fireEvent.click(screen.getByText('Add all to today'));
    expect(screen.getByText('1 stack added to today')).toBeTruthy();
    expect(screen.getByText('It is on your Stack today, at 10:30.')).toBeTruthy();
    cleanup();
    held({ ...NIGHT, s: undefined });
    render(<SharedRoutineSheet />);
    fireEvent.click(screen.getByText('Add all to today'));
    expect(screen.getByText('They are on your Stack now, each on the day and time it was sent for.')).toBeTruthy();
  });
});
