import {
  MUSCLE_GROUPS,
  type AttendanceStatus,
  type GymLogDTO,
  type WeightUnit,
} from "@/lib/gym-types";

export const WORKOUT_TYPES = [
  "Push (Chest / Shoulders / Triceps)",
  "Pull (Back / Biceps)",
  "Legs (Quads / Hamstrings / Calves)",
  "Upper Body",
  "Lower Body",
  "Full Body",
  "Cardio & Conditioning",
  "Core & Mobility",
  "Other",
] as const;

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isSundayDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  return parseDateString(dateStr).getDay() === 0;
}

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseDateString(dateStr);
  dt.setDate(dt.getDate() + days);
  return toDateString(dt);
}

export function getWeekStartMonday(dateStr: string): string {
  const dt = parseDateString(dateStr);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return toDateString(dt);
}

export function formatShortDate(dateStr: string): string {
  const dt = parseDateString(dateStr);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatWeekdayShort(dateStr: string): string {
  const dt = parseDateString(dateStr);
  return dt.toLocaleDateString("en-US", { weekday: "short" });
}

export function formatFullDate(dateStr: string): string {
  const dt = parseDateString(dateStr);
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function convertWeight(
  weight: number,
  fromUnit: WeightUnit,
  toUnit: WeightUnit
): number {
  if (fromUnit === toUnit) return Number(weight.toFixed(2));
  if (fromUnit === "kg" && toUnit === "lbs") {
    return Number((weight * 2.20462).toFixed(2));
  }
  return Number((weight / 2.20462).toFixed(2));
}

export type DayCellState = AttendanceStatus | "unlogged" | "future";

export interface WeeklyDayCell {
  date: string;
  weekday: string;
  shortDate: string;
  state: DayCellState;
  log: GymLogDTO | null;
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  label: string;
  days: WeeklyDayCell[];
  attendedCount: number;
  explicitMissedCount: number;
  unloggedPastCount: number;
  notAttendedCount: number; // explicit missed + unlogged past days (excluding rest & future)
  restCount: number;
  elapsedDaysCount: number; // Mon..min(Sun, today)
  attendanceRate: number; // attended / max(1, elapsedDaysCount - restCount)
  avgWeight: number | null;
  weightDelta: number | null;
}

export function buildWeeklyReport(
  logs: GymLogDTO[],
  weekOffset: number,
  displayUnit: WeightUnit,
  todayStr?: string
): WeeklyReport {
  const today = todayStr || getTodayDateString();
  const currentMonday = getWeekStartMonday(today);
  const weekStart = addDays(currentMonday, weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);

  const byDate = new Map<string, GymLogDTO>();
  for (const log of logs) {
    byDate.set(log.date, log);
  }

  const days: WeeklyDayCell[] = [];
  let attendedCount = 0;
  let explicitMissedCount = 0;
  let unloggedPastCount = 0;
  let restCount = 0;
  let elapsedDaysCount = 0;
  const weights: number[] = [];

  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const log = byDate.get(date) ?? null;
    const isFuture = date > today;
    const isSunday = isSundayDate(date);

    if (!isFuture) {
      elapsedDaysCount += 1;
    }

    let state: DayCellState;
    if (log) {
      state = log.status;
      if (log.status === "attended") attendedCount += 1;
      else if (log.status === "missed") explicitMissedCount += 1;
      else if (log.status === "rest") restCount += 1;

      if (log.weight !== null && !Number.isNaN(log.weight)) {
        weights.push(convertWeight(log.weight, log.unit || "kg", displayUnit));
      }
    } else if (isSunday) {
      state = "rest";
      if (!isFuture) {
        restCount += 1;
      }
    } else if (isFuture) {
      state = "future";
    } else {
      state = "unlogged";
      unloggedPastCount += 1;
    }

    days.push({
      date,
      weekday: formatWeekdayShort(date),
      shortDate: formatShortDate(date),
      state,
      log,
    });
  }

  const notAttendedCount = explicitMissedCount + unloggedPastCount;
  const activeElapsed = Math.max(0, elapsedDaysCount - restCount);
  const attendanceRate =
    activeElapsed > 0 ? Math.round((attendedCount / activeElapsed) * 100) : 0;

  const avgWeight =
    weights.length > 0
      ? Number((weights.reduce((a, b) => a + b, 0) / weights.length).toFixed(2))
      : null;

  const weightDelta =
    weights.length >= 2
      ? Number((weights[weights.length - 1] - weights[0]).toFixed(2))
      : null;

  const label = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`;

  return {
    weekStart,
    weekEnd,
    label,
    days,
    attendedCount,
    explicitMissedCount,
    unloggedPastCount,
    notAttendedCount,
    restCount,
    elapsedDaysCount,
    attendanceRate,
    avgWeight,
    weightDelta,
  };
}

export interface WeightPoint {
  date: string;
  label: string;
  weight: number;
  movingAvg: number;
  status: AttendanceStatus;
  workoutType: string;
}

export function buildWeightSeries(
  logs: GymLogDTO[],
  displayUnit: WeightUnit,
  rangeDays: number | "all",
  todayStr?: string
): WeightPoint[] {
  const today = todayStr || getTodayDateString();
  const cutoff =
    rangeDays === "all" ? null : addDays(today, -(rangeDays - 1));

  const sorted = [...logs]
    .filter((l) => l.weight !== null && !Number.isNaN(l.weight))
    .filter((l) => (!cutoff ? true : l.date >= cutoff))
    .sort((a, b) => a.date.localeCompare(b.date));

  return sorted.map((log, idx) => {
    const converted = convertWeight(
      log.weight as number,
      log.unit || "kg",
      displayUnit
    );
    const windowStart = Math.max(0, idx - 6);
    const slice = sorted.slice(windowStart, idx + 1);
    const avg =
      slice.reduce(
        (sum, item) =>
          sum + convertWeight(item.weight as number, item.unit || "kg", displayUnit),
        0
      ) / slice.length;

    return {
      date: log.date,
      label: formatShortDate(log.date),
      weight: converted,
      movingAvg: Number(avg.toFixed(2)),
      status: log.status,
      workoutType: log.workoutType,
    };
  });
}

export interface WeeklyBarPoint {
  weekLabel: string;
  attended: number;
  missed: number;
  rest: number;
}

export function buildWeeklyAttendanceHistory(
  logs: GymLogDTO[],
  displayUnit: WeightUnit,
  weeksCount = 8,
  todayStr?: string
): WeeklyBarPoint[] {
  const points: WeeklyBarPoint[] = [];
  for (let offset = -(weeksCount - 1); offset <= 0; offset++) {
    const report = buildWeeklyReport(logs, offset, displayUnit, todayStr);
    points.push({
      weekLabel: formatShortDate(report.weekStart),
      attended: report.attendedCount,
      missed: report.notAttendedCount,
      rest: report.restCount,
    });
  }
  return points;
}

export function computeAttendanceStreak(
  logs: GymLogDTO[],
  todayStr?: string
): {
  currentStreak: number;
  bestStreak: number;
  totalAttended: number;
  totalMissed: number;
} {
  const today = todayStr || getTodayDateString();
  const byDate = new Map<string, GymLogDTO>();
  let totalAttended = 0;
  let totalMissed = 0;

  for (const log of logs) {
    byDate.set(log.date, log);
    if (log.status === "attended") totalAttended += 1;
    if (log.status === "missed") totalMissed += 1;
  }

  // Current streak: walk backwards from today (if today isn't logged yet, allow starting from yesterday)
  let currentStreak = 0;
  let cursor = byDate.has(today) ? today : addDays(today, -1);

  while (true) {
    const entry = byDate.get(cursor);
    if (!entry) {
      if (isSundayDate(cursor)) {
        cursor = addDays(cursor, -1);
        continue;
      }
      break;
    }
    if (entry.status === "attended") {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else if (entry.status === "rest") {
      // Rest day (or Sunday holiday) preserves streak without incrementing
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Best streak across all logged dates sorted ascending
  const datesAsc = [...byDate.keys()].sort((a, b) => a.localeCompare(b));
  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const d of datesAsc) {
    const entry = byDate.get(d)!;
    if (prevDate) {
      let gapCursor = addDays(prevDate, 1);
      let brokenByMissedWorkday = false;
      while (gapCursor < d) {
        if (!isSundayDate(gapCursor)) {
          brokenByMissedWorkday = true;
          break;
        }
        gapCursor = addDays(gapCursor, 1);
      }
      if (brokenByMissedWorkday) {
        running = 0;
      }
    }
    if (entry.status === "attended") {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (entry.status === "missed") {
      running = 0;
    }
    prevDate = d;
  }

  return { currentStreak, bestStreak, totalAttended, totalMissed };
}

export const MUSCLE_COMBOS: { label: string; muscles: string[] }[] = [
  { label: "Chest Day", muscles: ["Chest"] },
  { label: "Chest + Triceps", muscles: ["Chest", "Triceps"] },
  { label: "Back Day", muscles: ["Back"] },
  { label: "Back + Biceps", muscles: ["Back", "Biceps"] },
  { label: "Legs Day", muscles: ["Legs"] },
  { label: "Shoulders + Abs", muscles: ["Shoulders", "Abs & Core"] },
  { label: "Arms (Biceps + Triceps)", muscles: ["Biceps", "Triceps"] },
  { label: "Cardio + Core", muscles: ["Cardio", "Abs & Core"] },
  {
    label: "Full Body",
    muscles: ["Chest", "Back", "Shoulders", "Legs"],
  },
];

export const MUSCLE_COLOR_MAP: Record<
  string,
  { badge: string; dot: string; active: string }
> = {
  Chest: {
    badge:
      "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
    active:
      "border-rose-500 bg-rose-500/15 text-rose-700 ring-2 ring-rose-500/30 dark:text-rose-300",
  },
  Back: {
    badge:
      "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500",
    active:
      "border-blue-500 bg-blue-500/15 text-blue-700 ring-2 ring-blue-500/30 dark:text-blue-300",
  },
  Biceps: {
    badge:
      "border-indigo-500/30 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500",
    active:
      "border-indigo-500 bg-indigo-500/15 text-indigo-700 ring-2 ring-indigo-500/30 dark:text-indigo-300",
  },
  Triceps: {
    badge:
      "border-purple-500/30 bg-purple-500/12 text-purple-700 dark:text-purple-300",
    dot: "bg-purple-500",
    active:
      "border-purple-500 bg-purple-500/15 text-purple-700 ring-2 ring-purple-500/30 dark:text-purple-300",
  },
  Shoulders: {
    badge:
      "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    active:
      "border-amber-500 bg-amber-500/15 text-amber-700 ring-2 ring-amber-500/30 dark:text-amber-300",
  },
  Legs: {
    badge:
      "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    active:
      "border-emerald-500 bg-emerald-500/15 text-emerald-700 ring-2 ring-emerald-500/30 dark:text-emerald-300",
  },
  "Abs & Core": {
    badge:
      "border-teal-500/30 bg-teal-500/12 text-teal-700 dark:text-teal-300",
    dot: "bg-teal-500",
    active:
      "border-teal-500 bg-teal-500/15 text-teal-700 ring-2 ring-teal-500/30 dark:text-teal-300",
  },
  Cardio: {
    badge:
      "border-cyan-500/30 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    dot: "bg-cyan-500",
    active:
      "border-cyan-500 bg-cyan-500/15 text-cyan-700 ring-2 ring-cyan-500/30 dark:text-cyan-300",
  },
};

export function getMuscleBadgeStyle(muscle: string) {
  return (
    MUSCLE_COLOR_MAP[muscle] ?? {
      badge: "border-border bg-secondary text-secondary-foreground",
      dot: "bg-muted-foreground",
      active: "border-primary bg-primary/10 text-primary ring-2 ring-primary/30",
    }
  );
}

/**
 * Resolves muscle groups from explicit `log.muscleGroups` or infers them from
 * legacy `workoutType` / `summary` text so older records still integrate seamlessly.
 */
export function resolveLogMuscleGroups(log: GymLogDTO): string[] {
  if (Array.isArray(log.muscleGroups) && log.muscleGroups.length > 0) {
    return log.muscleGroups;
  }
  if (log.status !== "attended") return [];

  const text = `${log.workoutType || ""} ${log.summary || ""}`.toLowerCase();
  const inferred = new Set<string>();

  if (text.includes("push")) {
    inferred.add("Chest");
    inferred.add("Shoulders");
    inferred.add("Triceps");
  }
  if (text.includes("pull")) {
    inferred.add("Back");
    inferred.add("Biceps");
  }
  if (text.includes("upper")) {
    inferred.add("Chest");
    inferred.add("Back");
    inferred.add("Shoulders");
  }
  if (text.includes("lower") || text.includes("leg") || text.includes("squat")) {
    inferred.add("Legs");
  }
  if (text.includes("full body")) {
    inferred.add("Chest");
    inferred.add("Back");
    inferred.add("Legs");
    inferred.add("Shoulders");
  }
  if (text.includes("chest") || text.includes("bench")) inferred.add("Chest");
  if (text.includes("back") || text.includes("lat") || text.includes("row")) {
    inferred.add("Back");
  }
  if (text.includes("bicep") || text.includes("curl")) inferred.add("Biceps");
  if (text.includes("tricep") || text.includes("pushdown")) {
    inferred.add("Triceps");
  }
  if (text.includes("shoulder") || text.includes("overhead") || text.includes("lateral")) {
    inferred.add("Shoulders");
  }
  if (text.includes("core") || text.includes("ab") || text.includes("plank")) {
    inferred.add("Abs & Core");
  }
  if (text.includes("cardio") || text.includes("treadmill") || text.includes("run")) {
    inferred.add("Cardio");
  }

  return [...inferred];
}

export interface MuscleCoverageItem {
  muscle: string;
  count: number;
  dates: string[];
  covered: boolean;
}

export interface WeeklyMuscleCoverage {
  weekStart: string;
  weekEnd: string;
  label: string;
  items: MuscleCoverageItem[];
  coveredMuscles: string[];
  missedMuscles: string[];
  completionPercent: number;
}

export function getWeeklyMuscleCoverage(
  logs: GymLogDTO[],
  weekOffset: number,
  todayStr?: string
): WeeklyMuscleCoverage {
  const today = todayStr || getTodayDateString();
  const currentMonday = getWeekStartMonday(today);
  const weekStart = addDays(currentMonday, weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);

  const counts = new Map<string, string[]>();
  for (const m of MUSCLE_GROUPS) {
    counts.set(m, []);
  }

  for (const log of logs) {
    if (log.status !== "attended") continue;
    if (log.date < weekStart || log.date > weekEnd) continue;
    const muscles = resolveLogMuscleGroups(log);
    for (const m of muscles) {
      if (!counts.has(m)) counts.set(m, []);
      counts.get(m)!.push(log.date);
    }
  }

  const items: MuscleCoverageItem[] = MUSCLE_GROUPS.map((muscle) => {
    const dates = (counts.get(muscle) ?? []).sort();
    return {
      muscle,
      count: dates.length,
      dates,
      covered: dates.length > 0,
    };
  });

  const coveredMuscles = items.filter((i) => i.covered).map((i) => i.muscle);
  const missedMuscles = items.filter((i) => !i.covered).map((i) => i.muscle);
  const completionPercent = Math.round(
    (coveredMuscles.length / MUSCLE_GROUPS.length) * 100
  );

  return {
    weekStart,
    weekEnd,
    label: `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`,
    items,
    coveredMuscles,
    missedMuscles,
    completionPercent,
  };
}

export interface WorkoutSuggestion {
  alreadyLoggedToday: boolean;
  todayStatus: AttendanceStatus | null;
  headline: string;
  recommendedMuscles: string[];
  suggestedTitle: string;
  reason: string;
  missedMusclesThisWeek: string[];
  coveredMusclesThisWeek: string[];
  missedDaysThisWeek: number;
  tomorrowMuscles: string[];
  tomorrowHeadline: string;
}

const COMPOUND_PRIORITY = [
  "Chest",
  "Back",
  "Legs",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Abs & Core",
  "Cardio",
];

function pairSuggestedMuscles(
  primary: string,
  uncoveredPool: string[]
): string[] {
  const result = [primary];
  if (primary === "Chest" && uncoveredPool.includes("Triceps")) {
    result.push("Triceps");
  } else if (primary === "Back" && uncoveredPool.includes("Biceps")) {
    result.push("Biceps");
  } else if (primary === "Legs" && uncoveredPool.includes("Abs & Core")) {
    result.push("Abs & Core");
  } else if (primary === "Shoulders" && uncoveredPool.includes("Abs & Core")) {
    result.push("Abs & Core");
  } else if (primary === "Biceps" && uncoveredPool.includes("Triceps")) {
    result.push("Triceps");
  }
  return result;
}

function daysSinceLastTrained(
  muscle: string,
  logs: GymLogDTO[],
  referenceDate: string
): number {
  let latestDate: string | null = null;
  for (const log of logs) {
    if (log.status !== "attended" || log.date > referenceDate) continue;
    if (resolveLogMuscleGroups(log).includes(muscle)) {
      if (!latestDate || log.date > latestDate) latestDate = log.date;
    }
  }
  if (!latestDate) return 999;
  const diffMs =
    parseDateString(referenceDate).getTime() -
    parseDateString(latestDate).getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}

export function getTodayWorkoutSuggestion(
  logs: GymLogDTO[],
  todayStr?: string
): WorkoutSuggestion {
  const today = todayStr || getTodayDateString();
  const yesterday = addDays(today, -1);
  const weekReport = buildWeeklyReport(logs, 0, "kg", today);
  const coverage = getWeeklyMuscleCoverage(logs, 0, today);

  const byDate = new Map<string, GymLogDTO>();
  for (const log of logs) byDate.set(log.date, log);

  const todayLog = byDate.get(today) ?? null;
  const yesterdayLog = byDate.get(yesterday) ?? null;
  const yesterdayMuscles = yesterdayLog
    ? resolveLogMuscleGroups(yesterdayLog)
    : [];

  const uncovered = coverage.missedMuscles;
  const covered = coverage.coveredMuscles;

  // Pick next best muscles avoiding yesterday's fatigued groups when possible
  const pickNext = (pool: string[], avoid: string[]): string[] => {
    if (pool.length === 0) return ["Cardio", "Abs & Core"];
    const fresh = pool.filter((m) => !avoid.includes(m));
    const candidates = fresh.length > 0 ? fresh : pool;

    const sorted = [...candidates].sort((a, b) => {
      const daysA = daysSinceLastTrained(a, logs, today);
      const daysB = daysSinceLastTrained(b, logs, today);
      if (daysA !== daysB) return daysB - daysA;
      return COMPOUND_PRIORITY.indexOf(a) - COMPOUND_PRIORITY.indexOf(b);
    });

    return pairSuggestedMuscles(sorted[0], candidates);
  };

  if (todayLog && todayLog.status === "attended") {
    const todayMuscles = resolveLogMuscleGroups(todayLog);
    const nextPool = uncovered.filter((m) => !todayMuscles.includes(m));
    const tomorrowRec = pickNext(
      nextPool.length > 0 ? nextPool : [...MUSCLE_GROUPS],
      todayMuscles
    );
    const tomorrowTitle =
      tomorrowRec.length > 1
        ? `${tomorrowRec.join(" + ")}`
        : `${tomorrowRec[0]} Day`;
    const tomorrowIsSunday = isSundayDate(addDays(today, 1));

    return {
      alreadyLoggedToday: true,
      todayStatus: "attended",
      headline: "Great job! Today's workout is logged",
      recommendedMuscles: tomorrowRec,
      suggestedTitle: tomorrowTitle,
      reason: tomorrowIsSunday
        ? `You hit ${todayMuscles.join(", ") || "your session"} today. Tomorrow is Sunday — enjoy your weekly Rest Day!`
        : uncovered.length > 0
          ? `You hit ${todayMuscles.join(", ") || "your session"} today. Tomorrow you can go for ${tomorrowTitle} to cover what's left this week.`
          : "You've covered every muscle group this week! Tomorrow you can do Cardio, mobility, or start a fresh split.",
      missedMusclesThisWeek: uncovered,
      coveredMusclesThisWeek: covered,
      missedDaysThisWeek: weekReport.notAttendedCount,
      tomorrowMuscles: tomorrowRec,
      tomorrowHeadline: tomorrowIsSunday
        ? "Tomorrow: Sunday Rest Day"
        : `Tomorrow: ${tomorrowTitle}`,
    };
  }

  if (isSundayDate(today)) {
    const mondayRec = pickNext([...MUSCLE_GROUPS], []);
    const mondayTitle =
      mondayRec.length > 1
        ? `${mondayRec.join(" + ")}`
        : `${mondayRec[0]} Day`;

    return {
      alreadyLoggedToday: true,
      todayStatus: todayLog?.status ?? "rest",
      headline: "Happy Sunday! Today is your weekly Rest Day",
      recommendedMuscles: mondayRec,
      suggestedTitle: mondayTitle,
      reason:
        "All Sundays are scheduled rest holidays. Recover well today — Monday starts your 6-day Mon–Sat training plan.",
      missedMusclesThisWeek: uncovered,
      coveredMusclesThisWeek: covered,
      missedDaysThisWeek: weekReport.notAttendedCount,
      tomorrowMuscles: mondayRec,
      tomorrowHeadline: `Monday: ${mondayTitle}`,
    };
  }

  if (uncovered.length === 0) {
    return {
      alreadyLoggedToday: Boolean(todayLog),
      todayStatus: todayLog?.status ?? null,
      headline: "All weekly muscle groups covered! Go for Cardio & Core or Active Recovery",
      recommendedMuscles: ["Cardio", "Abs & Core"],
      suggestedTitle: "Cardio + Core",
      reason:
        "You already trained Chest, Back, Biceps, Triceps, Shoulders, and Legs this week. A conditioning session or light recovery keeps momentum without overtraining.",
      missedMusclesThisWeek: [],
      coveredMusclesThisWeek: covered,
      missedDaysThisWeek: weekReport.notAttendedCount,
      tomorrowMuscles: ["Chest", "Triceps"],
      tomorrowHeadline: "Next cycle: Chest + Triceps",
    };
  }

  const recommended = pickNext(uncovered, yesterdayMuscles);
  const suggestedTitle =
    recommended.length === 1
      ? `${recommended[0]} Day`
      : recommended.join(" + ");

  const remainingAfterToday = uncovered.filter(
    (m) => !recommended.includes(m)
  );
  const tomorrowRec = pickNext(
    remainingAfterToday.length > 0 ? remainingAfterToday : [...MUSCLE_GROUPS],
    recommended
  );
  const tomorrowTitle =
    tomorrowRec.length === 1
      ? `${tomorrowRec[0]} Day`
      : tomorrowRec.join(" + ");

  const parts: string[] = [];
  if (weekReport.notAttendedCount > 0) {
    parts.push(
      `You missed ${weekReport.notAttendedCount} ${weekReport.notAttendedCount === 1 ? "day" : "days"} so far this week.`
    );
  }
  if (yesterdayMuscles.length > 0) {
    parts.push(
      `Yesterday you trained ${yesterdayMuscles.join(" & ")}, so give those rest.`
    );
  } else if (covered.length > 0) {
    parts.push(`So far this week you covered ${covered.join(", ")}.`);
  }
  parts.push(
    `You still have ${uncovered.join(", ")} left this week — today you can go for ${suggestedTitle}.`
  );

  return {
    alreadyLoggedToday: Boolean(todayLog),
    todayStatus: todayLog?.status ?? null,
    headline: `Today you can go for ${suggestedTitle}`,
    recommendedMuscles: recommended,
    suggestedTitle,
    reason: parts.join(" "),
    missedMusclesThisWeek: uncovered,
    coveredMusclesThisWeek: covered,
    missedDaysThisWeek: weekReport.notAttendedCount,
    tomorrowMuscles: tomorrowRec,
    tomorrowHeadline: isSundayDate(addDays(today, 1))
      ? "Tomorrow: Sunday Rest Day"
      : `Next up: ${tomorrowTitle}`,
  };
}

export interface MonthDayCell {
  date: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  state: DayCellState;
  muscles: string[];
  log: GymLogDTO | null;
}

export interface MonthCalendarReport {
  monthLabel: string;
  year: number;
  month: number;
  cells: MonthDayCell[];
  attendedDays: number;
  missedDays: number;
  restDays: number;
  muscleFrequency: { muscle: string; count: number }[];
}

export function buildMonthCalendar(
  logs: GymLogDTO[],
  monthOffset: number,
  todayStr?: string
): MonthCalendarReport {
  const today = todayStr || getTodayDateString();
  const base = parseDateString(today);
  const target = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);

  const year = target.getFullYear();
  const month = target.getMonth();
  const monthLabel = target.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstOfMonthStr = toDateString(new Date(year, month, 1));
  const lastOfMonth = new Date(year, month + 1, 0);
  const lastOfMonthStr = toDateString(lastOfMonth);

  const gridStart = getWeekStartMonday(firstOfMonthStr);
  const lastMonday = getWeekStartMonday(lastOfMonthStr);
  const gridEnd = addDays(lastMonday, 6);

  const byDate = new Map<string, GymLogDTO>();
  for (const log of logs) byDate.set(log.date, log);

  const freqMap = new Map<string, number>();
  for (const m of MUSCLE_GROUPS) freqMap.set(m, 0);

  const cells: MonthDayCell[] = [];
  let attendedDays = 0;
  let missedDays = 0;
  let restDays = 0;

  let cursor = gridStart;
  while (cursor <= gridEnd) {
    const dt = parseDateString(cursor);
    const inCurrentMonth = dt.getMonth() === month && dt.getFullYear() === year;
    const log = byDate.get(cursor) ?? null;
    const isToday = cursor === today;
    const isFuture = cursor > today;
    const muscles = log ? resolveLogMuscleGroups(log) : [];

    let state: DayCellState;
    if (log) {
      state = log.status;
    } else if (isSundayDate(cursor)) {
      state = "rest";
    } else if (isFuture) {
      state = "future";
    } else {
      state = "unlogged";
    }

    if (inCurrentMonth) {
      if (state === "attended") {
        attendedDays += 1;
        for (const m of muscles) {
          freqMap.set(m, (freqMap.get(m) ?? 0) + 1);
        }
      } else if (state === "missed" || state === "unlogged") {
        missedDays += 1;
      } else if (state === "rest" && !isFuture) {
        restDays += 1;
      }
    }

    cells.push({
      date: cursor,
      dayNumber: dt.getDate(),
      inCurrentMonth,
      isToday,
      isFuture,
      state,
      muscles,
      log,
    });

    cursor = addDays(cursor, 1);
  }

  const muscleFrequency = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    count: freqMap.get(muscle) ?? 0,
  }));

  return {
    monthLabel,
    year,
    month,
    cells,
    attendedDays,
    missedDays,
    restDays,
    muscleFrequency,
  };
}
