import { allocate } from "./money";
import { exchange } from "./rates";
import type { Currency, Expense, Member } from "./types";

/** What each member owes for an expense, in the smallest unit of its own currency. Adds up to the amount exactly. */
export function shares(expense: Pick<Expense, "amount" | "split">, members: readonly Member[]): Record<string, number> {
  const ids = members.map((member) => member.id);
  const known = (who: readonly string[]) => ids.filter((id) => who.includes(id));
  const { split, amount } = expense;
  let weights: number[];
  if (split.mode === "equal") {
    const among = known(split.among);
    weights = ids.map((id) => (!among.length || among.includes(id) ? 1 : 0));
  } else if (split.mode === "custom") weights = ids.map((id) => Math.max(0, split.amounts[id] ?? 0));
  else {
    weights = ids.map(() => 0);
    for (const item of split.items) {
      const who = known(item.who);
      const eaters = who.length ? who : ids;
      allocate(item.amount, eaters.map(() => 1)).forEach((part, i) => { weights[ids.indexOf(eaters[i]!)]! += part; });
    }
    weights = weights.map((weight) => Math.max(0, weight));
  }
  const parts = allocate(amount, weights);
  return Object.fromEntries(ids.map((id, i) => [id, parts[i]!]));
}

export const inBase = (expense: Pick<Expense, "amount" | "currency" | "rate">, base: Currency): number => exchange(expense.amount, expense.currency, base, expense.rate);

export type Standing = { id: string; paid: number; owes: number; /** Above zero: gets money back. */ balance: number };
/** Who paid how much and who used how much, in the base currency. The balances always add up to zero. */
export function standings(members: readonly Member[], expenses: readonly Expense[], base: Currency): Standing[] {
  const rows = new Map(members.map(({ id }) => [id, { id, paid: 0, owes: 0, balance: 0 }]));
  for (const expense of expenses) {
    const payer = rows.get(expense.paidBy);
    if (!payer) continue;
    const total = inBase(expense, base);
    const own = shares(expense, members);
    const parts = allocate(total, members.map(({ id }) => own[id]!));
    members.forEach(({ id }, i) => {
      const row = rows.get(id)!;
      row.balance -= parts[i]!;
      if (expense.kind === "expense") row.owes += parts[i]!;
    });
    payer.balance += total;
    if (expense.kind === "expense") payer.paid += total;
  }
  return [...rows.values()];
}

export type Transfer = { from: string; to: string; amount: number };
type Open = { id: string; left: number };

/** The largest debt pays the largest claim, until nothing is left. At most one transfer fewer than there are people. */
function greedy(open: readonly Open[]): Transfer[] {
  const owing = open.filter(({ left }) => left < 0).map(({ id, left }) => ({ id, left: -left }));
  const getting = open.filter(({ left }) => left > 0).map((row) => ({ ...row }));
  const transfers: Transfer[] = [];
  const largest = (rows: Open[]) => rows.reduce((best, row) => (row.left > best.left ? row : best));
  while (owing.length && getting.length) {
    const from = largest(owing);
    const to = largest(getting);
    const amount = Math.min(from.left, to.left);
    transfers.push({ from: from.id, to: to.id, amount });
    from.left -= amount;
    to.left -= amount;
    if (!from.left) owing.splice(owing.indexOf(from), 1);
    if (!to.left) getting.splice(getting.indexOf(to), 1);
  }
  return transfers;
}

/** Up to this many open balances, every way to group them is tried. That is 32,768 groups at most, a few milliseconds. */
const EXACT = 15;

/**
 * The fewest transfers that settle everything. A group of people whose balances cancel out among themselves needs one transfer
 * less than it has members, so the more such groups, the fewer transfers. Matching the largest with the largest misses some of them.
 */
export function settle(standing: readonly Pick<Standing, "id" | "balance">[]): Transfer[] {
  const open = standing.filter(({ balance }) => balance !== 0).map(({ id, balance }) => ({ id, left: balance }));
  const count = open.length;
  if (count > EXACT) return greedy(open);
  const full = (1 << count) - 1;
  const sums = new Float64Array(full + 1);
  // For each set of people: how many groups that cancel out it holds, and who was added last to reach that number.
  const groups = new Int8Array(full + 1);
  const added = new Int8Array(full + 1).fill(-1);
  for (let set = 1; set <= full; set++) {
    const low = 31 - Math.clz32(set & -set);
    sums[set] = sums[set & (set - 1)]! + open[low]!.left;
    let best = -1;
    for (let i = 0; i < count; i++) {
      if (!(set & (1 << i))) continue;
      const before = groups[set ^ (1 << i)]!;
      if (before > best) {
        best = before;
        added[set] = i;
      }
    }
    groups[set] = best + (sums[set] === 0 ? 1 : 0);
  }
  const transfers: Transfer[] = [];
  let set = full;
  let group: Open[] = [];
  while (set) {
    // Where the rest cancels out, everybody taken since the last such place forms a group of their own.
    if (sums[set] === 0 && group.length) {
      transfers.push(...greedy(group));
      group = [];
    }
    const i = added[set]!;
    group.push(open[i]!);
    set ^= 1 << i;
  }
  transfers.push(...greedy(group));
  return transfers.sort((a, b) => b.amount - a.amount);
}

/** What the trip cost, without the money that only went from one member to another. */
export const spent = (expenses: readonly Expense[], base: Currency): number => expenses.reduce((sum, expense) => (expense.kind === "expense" ? sum + inBase(expense, base) : sum), 0);
