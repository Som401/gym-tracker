import { DAYS } from '../data/dates.ts';
import { many } from '../data/logic.ts';
import type { Routine } from '../data/types.ts';

/* "5 days: Mon, Tue, Wed, Fri, Sat", or "6 days: Mon to Sat" when there is no gap */
export function daysText(r: Routine) {
  const on = r.days.map((d) => d.weekday);
  const short = on.map((d) => DAYS[d].slice(0, 3));
  const inRow = on.length > 3 && on[on.length - 1] - on[0] === on.length - 1;
  return `${many(on.length, 'day')}: ${inRow ? `${short[0]} to ${short[short.length - 1]}` : short.join(', ')}`;
}
