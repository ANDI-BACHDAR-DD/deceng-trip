/**
 * Holds back somebody who asks too often. Each server instance counts for itself, so this slows abuse down and does not end it.
 * The quota that is set for the key at Google is the real limit.
 */
export function limiter(most: number, windowMs: number) {
  const seen = new Map<string, number[]>();
  return (who: string, now = Date.now()): boolean => {
    const recent = (seen.get(who) ?? []).filter((at) => now - at < windowMs);
    const free = recent.length < most;
    if (free) recent.push(now);
    seen.delete(who);
    seen.set(who, recent);
    // The oldest go first, so that the list can't grow without end.
    if (seen.size > 5_000) seen.delete(seen.keys().next().value!);
    return free;
  };
}
