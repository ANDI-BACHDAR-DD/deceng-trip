/** A ticket with a torn edge that is also the tail of a plane. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M3 8a3 3 0 0 1 3-3h14v4.2a1.8 1.8 0 0 0 0 3.6v6.4a1.8 1.8 0 0 0 0 3.6V27H6a3 3 0 0 1-3-3Z" fill="var(--sky)" />
      <path d="M22.4 5H26a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3h-3.6v-4.2a1.8 1.8 0 0 0 0-3.6v-6.4a1.8 1.8 0 0 0 0-3.6Z" fill="var(--ink)" />
      <path d="m7 18.6 10-8.2-3.7 11.4-1.9-4Z" fill="var(--on)" />
    </svg>
  );
}
