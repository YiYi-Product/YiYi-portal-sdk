import type { CSSProperties } from "react";

export function SakuraBlossomIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 4c2.4 0 4.5 3.2 4.1 6.2-.3 2-1.8 3.6-4.1 4.8-2.3-1.2-3.8-2.8-4.1-4.8C11.5 7.2 13.6 4 16 4Z"
        fill="currentColor"
        opacity="0.92"
      />
      <path
        d="M27.4 12.3c.7 2.3-1.6 5.2-4.6 5.8-2 .4-4-.5-5.8-2.3.4-2.5 1.6-4.4 3.5-5.3 2.8-1.3 6.2-.5 6.9 1.8Z"
        fill="currentColor"
        opacity="0.82"
      />
      <path
        d="M23 25.8c-1.9 1.4-5.5.1-7-2.5-1-1.7-1-3.9 0-6.3 2.5-.4 4.7.2 6.2 1.6 2.1 2 2.7 5.8.8 7.2Z"
        fill="currentColor"
        opacity="0.76"
      />
      <path
        d="M9 25.8c-1.9-1.4-1.3-5.2.8-7.2 1.5-1.4 3.7-2 6.2-1.6 1 2.4 1 4.6 0 6.3-1.5 2.6-5.1 3.9-7 2.5Z"
        fill="currentColor"
        opacity="0.85"
      />
      <path
        d="M4.6 12.3c.7-2.3 4.1-3.1 6.9-1.8 1.9.9 3.1 2.8 3.5 5.3-1.8 1.8-3.8 2.7-5.8 2.3-3-.6-5.3-3.5-4.6-5.8Z"
        fill="currentColor"
        opacity="0.88"
      />
      <circle cx="16" cy="16" r="2.6" fill="#fef08a" />
    </svg>
  );
}

const PETALS = [
  { left: "7%", size: 14, dur: "15s", delay: "-2s" },
  { left: "22%", size: 11, dur: "18s", delay: "-7s" },
  { left: "41%", size: 16, dur: "16s", delay: "-4s" },
  { left: "63%", size: 12, dur: "19s", delay: "-11s" },
  { left: "81%", size: 15, dur: "14s", delay: "-5s" },
  { left: "92%", size: 11, dur: "17s", delay: "-9s" },
];

export function SakuraBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <div className="sakura-orb absolute -top-20 -left-16 w-72 h-72 rounded-full bg-pink-200/40 blur-3xl" />
      <div
        className="sakura-orb absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl"
        style={{ animationDelay: "-4s" }}
      />
      <div
        className="sakura-orb absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-amber-100/45 blur-3xl"
        style={{ animationDelay: "-7s" }}
      />

      {PETALS.map((petal, idx) => (
        <svg
          key={idx}
          viewBox="0 0 20 20"
          className="sakura-petal absolute top-0 text-pink-300/65"
          style={
            {
              left: petal.left,
              width: petal.size,
              height: petal.size,
              "--dur": petal.dur,
              "--delay": petal.delay,
            } as CSSProperties
          }
        >
          <path d="M10 1C13 4 17 8 15 14C13.5 18 10 19 10 19C10 19 6.5 18 5 14C3 8 7 4 10 1Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}
