import type { CheckinCalendarResponse, CheckinCaptchaResponse, CheckinResponse, YiYiApiError } from "@yiyi/portal-sdk";
import { Flame, Loader2, Sparkles } from "lucide-react";
import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { SakuraBlossomIcon } from "./SakuraBackdrop";

export interface CheckinStampCalendarProps {
  calendar: CheckinCalendarResponse | null;
  captcha: CheckinCaptchaResponse | null;
  submitting: boolean;
  error: YiYiApiError | null;
  onLoadCaptcha: () => Promise<CheckinCaptchaResponse | null>;
  onSubmit: (answer: string) => Promise<CheckinResponse | null>;
  onAfterCheckin: (res: CheckinResponse) => Promise<void>;
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

const CONFETTI_PIECES = [
  { tx: "-72px", ty: "-58px", color: "#ec4899" },
  { tx: "-42px", ty: "-82px", color: "#8b5cf6" },
  { tx: "-12px", ty: "-92px", color: "#fb923c" },
  { tx: "22px", ty: "-88px", color: "#10b981" },
  { tx: "54px", ty: "-72px", color: "#f472b6" },
  { tx: "76px", ty: "-44px", color: "#a78bfa" },
  { tx: "-64px", ty: "-22px", color: "#fbbf24" },
  { tx: "68px", ty: "-14px", color: "#38bdf8" },
  { tx: "-32px", ty: "-48px", color: "#fb7185" },
  { tx: "36px", ty: "-52px", color: "#c084fc" },
];

function computeStreak(days: Array<{ date: string }>): number {
  if (!days || days.length === 0) return 0;
  const set = new Set(days.map((d) => d.date));
  const cursor = new Date();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  if (!set.has(fmt(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (set.has(fmt(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function CheckinStampCalendar({
  calendar,
  captcha,
  submitting,
  error,
  onLoadCaptcha,
  onSubmit,
  onAfterCheckin,
}: CheckinStampCalendarProps) {
  const [answer, setAnswer] = useState("");
  const [confettiKey, setConfettiKey] = useState(0);
  const [justStamped, setJustStamped] = useState(false);

  const now = new Date();
  const year = calendar?.year ?? now.getFullYear();
  const month = calendar?.month ?? now.getMonth() + 1;
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const dayMap = useMemo(() => {
    const map = new Map<string, { reward: number }>();
    for (const d of calendar?.days ?? []) {
      map.set(d.date, { reward: d.reward });
    }
    return map;
  }, [calendar?.days]);

  const streak = useMemo(() => computeStreak(calendar?.days ?? []), [calendar?.days]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const totalDays = new Date(year, month, 0).getDate();
    const result: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      result.push({ day: null, dateStr: null });
    }
    for (let day = 1; day <= totalDays; day += 1) {
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      result.push({ day, dateStr });
    }
    return result;
  }, [year, month]);

  if (!calendar?.enabled) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onSubmit(answer);
    if (res) {
      setAnswer("");
      setConfettiKey((k) => k + 1);
      setJustStamped(true);
      setTimeout(() => setJustStamped(false), 1200);
      await onAfterCheckin(res);
    }
  };

  return (
    <section className="sakura-card p-6 space-y-5 relative overflow-hidden">
      {/* Header with Streak Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <SakuraBlossomIcon className="w-5 h-5 text-sakura-500" />
            <h3 className="text-base font-bold text-ink">
              {year} 年 {month} 月 · 樱花签到印章册
            </h3>
          </div>
          <p className="text-xs text-ink-muted">
            每日打卡随机掉落 <strong className="text-sakura-600">{calendar.rewardMin}~{calendar.rewardMax}</strong> 樱花积分
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-100 to-pink-100 border border-pink-200/70 px-3 py-1 text-xs font-bold text-rose-600">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            连续 {streak} 天
          </span>
          <span className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-full bg-wisteria-50 border border-wisteria-100 px-3 py-1 text-xs font-bold text-wisteria-600">
            余额 {calendar.balance} 分
          </span>
        </div>
      </div>

      {/* Visual Stamp Calendar Grid */}
      <div className="rounded-2xl bg-sakura-50/70 border border-pink-100 p-3.5">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-ink-soft mb-2">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.dateStr) {
              return <div key={`empty-${idx}`} className="h-10" />;
            }
            const stamped = dayMap.get(cell.dateStr);
            const isToday = cell.dateStr === todayStr;
            return (
              <div
                key={cell.dateStr}
                title={stamped ? `${cell.dateStr} 已签到 +${stamped.reward}` : cell.dateStr}
                className={`relative h-10 rounded-xl flex flex-col items-center justify-center text-xs transition ${
                  stamped
                    ? "bg-gradient-to-br from-pink-100 to-violet-100 border border-pink-300/70 text-sakura-600 font-bold"
                    : isToday
                      ? "bg-white border-2 border-dashed border-sakura-400 text-sakura-600 font-bold"
                      : "bg-white/60 text-ink-muted"
                }`}
              >
                {stamped ? (
                  <div className={`flex flex-col items-center leading-none ${isToday && justStamped ? "sakura-stamp-anim" : ""}`}>
                    <SakuraBlossomIcon className="w-4 h-4 text-sakura-500" />
                    <span className="text-[9px] font-bold text-wisteria-600">+{stamped.reward}</span>
                  </div>
                ) : (
                  <span>{cell.day}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Area with Confetti Pop */}
      <div className="relative">
        {confettiKey > 0 && (
          <div key={confettiKey} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-20">
            {CONFETTI_PIECES.map((piece, i) => (
              <span
                key={i}
                className="sakura-confetti-piece"
                style={
                  {
                    backgroundColor: piece.color,
                    "--tx": piece.tx,
                    "--ty": piece.ty,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}

        {error && <p className="text-xs text-rose-600 mb-2">{error.message}</p>}

        {calendar.checkedInToday ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-700 flex items-center justify-between">
            <span>今日樱花印章已盖好啦！（获得 +{calendar.todayReward ?? 0} 积分）</span>
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
        ) : !captcha ? (
          <button type="button" className="sakura-btn w-full" onClick={() => void onLoadCaptcha()}>
            <Sparkles className="w-4 h-4" />
            盖下今天的樱花印章
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
            <span className="rounded-2xl bg-wisteria-50 border border-wisteria-100 px-3.5 py-2.5 font-mono text-sm font-bold text-wisteria-600">
              {captcha.question}
            </span>
            <input
              className="sakura-input w-28 font-mono text-center"
              placeholder="答案"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              autoFocus
              required
            />
            <button type="submit" className="sakura-btn flex-1 min-w-[110px]" disabled={submitting}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              盖章领积分
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
