"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Database,
  Dumbbell,
  Eye,
  Flame,
  Lightbulb,
  Pencil,
  PlusCircle,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AttendanceStatus, GymLogDTO, WeightUnit } from "@/lib/gym-types";
import {
  buildWeeklyAttendanceHistory,
  buildWeeklyReport,
  buildWeightSeries,
  computeAttendanceStreak,
  convertWeight,
  formatFullDate,
  getMuscleBadgeStyle,
  getTodayDateString,
  getTodayWorkoutSuggestion,
  resolveLogMuscleGroups,
} from "@/lib/gym-utils";
import { useWeightUnit } from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

const weightChartConfig = {
  weight: {
    label: "Daily Weight",
    color: "var(--chart-1)",
  },
  movingAvg: {
    label: "7-Day Trend",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

const attendanceChartConfig = {
  attended: {
    label: "Attended",
    color: "var(--chart-1)",
  },
  missed: {
    label: "Missed / Unlogged",
    color: "var(--chart-2)",
  },
  rest: {
    label: "Rest Day",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

export function DashboardView() {
  const [logs, setLogs] = useState<GymLogDTO[]>([]);
  const [today, setToday] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [displayUnit, setDisplayUnit] = useWeightUnit();
  const [weekOffset, setWeekOffset] = useState(0);
  const [weightRange, setWeightRange] = useState<"7" | "30" | "90" | "all">(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | AttendanceStatus
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [viewTarget, setViewTarget] = useState<GymLogDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GymLogDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleUnitChange = (unit: WeightUnit) => {
    setDisplayUnit(unit);
  };

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    setToday(getTodayDateString());
    try {
      const res = await fetch("/api/logs", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setDbError(data.error || "Unable to load gym logs.");
        return;
      }
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch {
      setDbError("Network error while fetching gym logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const res = await fetch("/api/logs", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;
        setToday(getTodayDateString());
        if (!res.ok) {
          setDbError(data.error || "Unable to load gym logs.");
        } else {
          setDbError(null);
          setLogs(Array.isArray(data.logs) ? data.logs : []);
        }
      } catch {
        if (active) {
          setToday(getTodayDateString());
          setDbError("Network error while fetching gym logs.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      if (res.ok) {
        await fetchLogs();
      } else {
        const data = await res.json();
        setDbError(data.error || "Failed to load sample data.");
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/logs/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setLogs((prev) => prev.filter((item) => item._id !== deleteTarget._id));
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  const todayLogged = today ? logs.some((l) => l.date === today) : false;

  const weeklyReport = useMemo(
    () =>
      today
        ? buildWeeklyReport(logs, weekOffset, displayUnit, today)
        : {
            weekStart: "",
            weekEnd: "",
            label: "",
            days: [],
            attendedCount: 0,
            explicitMissedCount: 0,
            unloggedPastCount: 0,
            notAttendedCount: 0,
            restCount: 0,
            elapsedDaysCount: 0,
            attendanceRate: 0,
            avgWeight: null,
            weightDelta: null,
          },
    [logs, weekOffset, displayUnit, today]
  );

  const weightSeries = useMemo(
    () =>
      today
        ? buildWeightSeries(
            logs,
            displayUnit,
            weightRange === "all" ? "all" : Number(weightRange),
            today
          )
        : [],
    [logs, displayUnit, weightRange, today]
  );

  const allWeightSeries = useMemo(
    () => (today ? buildWeightSeries(logs, displayUnit, "all", today) : []),
    [logs, displayUnit, today]
  );

  const weeklyBarData = useMemo(
    () =>
      today ? buildWeeklyAttendanceHistory(logs, displayUnit, 8, today) : [],
    [logs, displayUnit, today]
  );

  const streakStats = useMemo(
    () =>
      today
        ? computeAttendanceStreak(logs, today)
        : { currentStreak: 0, bestStreak: 0, totalAttended: 0, totalMissed: 0 },
    [logs, today]
  );

  const suggestion = useMemo(
    () => (today ? getTodayWorkoutSuggestion(logs, today) : null),
    [logs, today]
  );

  const weightSummary = useMemo(() => {
    if (allWeightSeries.length === 0) {
      return {
        current: null as number | null,
        start: null as number | null,
        delta: null as number | null,
        rangeDelta: null as number | null,
        min: null as number | null,
        max: null as number | null,
      };
    }
    const current = allWeightSeries[allWeightSeries.length - 1].weight;
    const start = allWeightSeries[0].weight;
    const delta = Number((current - start).toFixed(2));

    const rangeSource = weightSeries.length > 0 ? weightSeries : allWeightSeries;
    const rangeDelta =
      rangeSource.length >= 2
        ? Number(
            (
              rangeSource[rangeSource.length - 1].weight - rangeSource[0].weight
            ).toFixed(2)
          )
        : 0;
    const values = rangeSource.map((p) => p.weight);
    return {
      current,
      start,
      delta,
      rangeDelta,
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }, [allWeightSeries, weightSeries]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...logs]
      .filter((log) => {
        if (statusFilter !== "all" && log.status !== statusFilter) return false;
        if (!q) return true;
        const inSummary = log.summary.toLowerCase().includes(q);
        const inType = log.workoutType.toLowerCase().includes(q);
        const inDate = log.date.toLowerCase().includes(q);
        const inMuscles = resolveLogMuscleGroups(log).some((m) =>
          m.toLowerCase().includes(q)
        );
        const inExercises = log.exercises.some((ex) =>
          ex.name.toLowerCase().includes(q)
        );
        return inSummary || inType || inDate || inMuscles || inExercises;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [logs, statusFilter, searchQuery]);

  const PAGE_SIZE = 12;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, safePage]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-9 w-56 sm:w-64" />
          <Skeleton className="h-9 w-full sm:w-44" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl sm:h-32" />
          ))}
        </div>
        <Skeleton className="h-56 rounded-xl" />
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-xl sm:h-80 lg:col-span-7" />
          <Skeleton className="h-72 rounded-xl sm:h-80 lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 overflow-x-hidden px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Gym Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Weekly attendance reports, missed days, and daily gym weight results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            <Button
              type="button"
              variant={displayUnit === "kg" ? "secondary" : "ghost"}
              size="xs"
              onClick={() => handleUnitChange("kg")}
              className="px-2.5"
            >
              kg
            </Button>
            <Button
              type="button"
              variant={displayUnit === "lbs" ? "secondary" : "ghost"}
              size="xs"
              onClick={() => handleUnitChange("lbs")}
              className="px-2.5"
            >
              lbs
            </Button>
          </div>

          <Button variant="outline" size="sm" onClick={fetchLogs}>
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>

          <Button
            asChild
            size="sm"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Link href="/log">
              <PlusCircle className="size-4" />
              {todayLogged ? "Edit Today's Log" : "Log Today"}
            </Link>
          </Button>
        </div>
      </div>

      {/* MongoDB Connection Error Banner */}
      {dbError && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-amber-600 dark:text-amber-400">
              <Database className="size-4" />
              MongoDB Connection Needed
            </CardTitle>
            <CardDescription className="text-foreground/80">
              {dbError}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Start a local MongoDB server on{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                mongodb://127.0.0.1:27017/gym-tracker
              </code>{" "}
              or paste your MongoDB Atlas connection string into{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                .env.local
              </code>
              , then click Retry.
            </p>
            <Button size="sm" variant="outline" onClick={fetchLogs}>
              <RefreshCw className="size-3.5" />
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Empty State Prompt */}
      {!dbError && logs.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Dumbbell className="size-7" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-lg font-semibold">No gym logs recorded yet</h2>
              <p className="text-sm text-muted-foreground">
                Log today&apos;s date, gym weight, and what you trained to start
                generating your weekly attendance reports and weight progress
                charts.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Link href="/log">
                  <PlusCircle className="size-4" />
                  Add Your First Workout
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={handleSeedSample}
                disabled={seeding}
              >
                <Sparkles className="size-4" />
                {seeding ? "Importing Your Logs..." : "Import My Gym Logs (Sep–Dec)"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="gap-1.5 py-4 sm:gap-2 sm:py-5">
          <CardHeader className="flex flex-row items-center justify-between px-4 pb-1 sm:px-6">
            <CardDescription className="text-xs font-medium sm:text-sm">
              {weekOffset === 0 ? "Week Attended" : "Attended"}
            </CardDescription>
            <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums sm:text-2xl">
                {weeklyReport.attendedCount}
              </span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                / {weeklyReport.elapsedDaysCount} days
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
              {weeklyReport.attendanceRate}% consistency
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4 sm:gap-2 sm:py-5">
          <CardHeader className="flex flex-row items-center justify-between px-4 pb-1 sm:px-6">
            <CardDescription className="text-xs font-medium sm:text-sm">
              Days Missed
            </CardDescription>
            <AlertTriangle className="size-4 shrink-0 text-rose-500" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 sm:text-2xl">
                {weeklyReport.notAttendedCount}
              </span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                this week
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
              {weeklyReport.explicitMissedCount} skipped •{" "}
              {weeklyReport.unloggedPastCount} unlogged
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4 sm:gap-2 sm:py-5">
          <CardHeader className="flex flex-row items-center justify-between px-4 pb-1 sm:px-6">
            <CardDescription className="text-xs font-medium sm:text-sm">
              Gym Weight
            </CardDescription>
            <Scale className="size-4 shrink-0 text-blue-500" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums sm:text-2xl">
                {weightSummary.current !== null
                  ? `${weightSummary.current} ${displayUnit}`
                  : "—"}
              </span>
              {weightSummary.delta !== null && (
                <Badge
                  variant="secondary"
                  className={cn(
                    "gap-0.5 font-mono text-[10px] sm:text-[11px]",
                    weightSummary.delta <= 0
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  )}
                >
                  {weightSummary.delta <= 0 ? (
                    <TrendingDown className="size-3" />
                  ) : (
                    <TrendingUp className="size-3" />
                  )}
                  {weightSummary.delta > 0 ? "+" : ""}
                  {weightSummary.delta} {displayUnit}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
              {weightSummary.start !== null
                ? `Start: ${weightSummary.start} ${displayUnit}`
                : "Log weight to track"}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4 sm:gap-2 sm:py-5">
          <CardHeader className="flex flex-row items-center justify-between px-4 pb-1 sm:px-6">
            <CardDescription className="text-xs font-medium sm:text-sm">
              Gym Streak
            </CardDescription>
            <Flame className="size-4 shrink-0 text-amber-500" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums sm:text-2xl">
                {streakStats.currentStreak}
              </span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                {streakStats.currentStreak === 1 ? "day" : "days"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
              Best: {streakStats.bestStreak}d • {streakStats.totalAttended} total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Smart Today Suggestion Card */}
      {!dbError && suggestion && (
        <Card className="border-emerald-500/35 bg-gradient-to-r from-emerald-500/10 via-background to-background py-5">
          <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                  <Lightbulb className="size-4" />
                  Today&apos;s Suggestion
                </span>
                {suggestion.missedMusclesThisWeek.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    • {suggestion.missedMusclesThisWeek.length} muscle{" "}
                    {suggestion.missedMusclesThisWeek.length === 1
                      ? "group"
                      : "groups"}{" "}
                    remaining this week
                  </span>
                )}
              </div>

              <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                {suggestion.headline}
              </h2>
              <p className="max-w-2xl text-xs sm:text-sm text-muted-foreground">
                {suggestion.reason}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestion.recommendedMuscles.map((m) => (
                  <Badge
                    key={m}
                    variant="outline"
                    className={cn("text-xs", getMuscleBadgeStyle(m).badge)}
                  >
                    {m}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link href="/planner">
                  <CalendarRange className="size-4" />
                  Split Planner
                </Link>
              </Button>
              {!suggestion.alreadyLoggedToday && (
                <Button
                  asChild
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Link
                    href={`/log?muscles=${encodeURIComponent(suggestion.recommendedMuscles.join(","))}`}
                  >
                    <PlusCircle className="size-4" />
                    Log {suggestion.suggestedTitle}
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Weekly Report Grid */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarDays className="size-5 text-emerald-500" />
              Weekly Report
            </CardTitle>
            <CardDescription>
              Click any day to log or edit your gym attendance, weight, and
              workout notes.
            </CardDescription>
          </div>

          <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="Previous week"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant={weekOffset === 0 ? "secondary" : "outline"}
              size="sm"
              onClick={() => setWeekOffset(0)}
              className="flex-1 font-medium sm:min-w-[140px] sm:flex-none"
            >
              {weeklyReport.label}
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
              disabled={weekOffset >= 0}
              aria-label="Next week"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {weeklyReport.days.map((day, idx) => {
              const isToday = day.date === today;
              const weightValue =
                day.log?.weight !== null && day.log?.weight !== undefined
                  ? convertWeight(
                      day.log.weight,
                      day.log.unit || "kg",
                      displayUnit
                    )
                  : null;

              const stateStyles = {
                attended:
                  "border-emerald-500/35 bg-emerald-500/8 hover:border-emerald-500/60",
                missed:
                  "border-rose-500/35 bg-rose-500/8 hover:border-rose-500/60",
                rest: "border-amber-500/35 bg-amber-500/8 hover:border-amber-500/60",
                unlogged:
                  "border-dashed border-muted-foreground/30 bg-muted/25 hover:border-muted-foreground/60",
                future:
                  "border-border/60 bg-muted/10 opacity-65 hover:opacity-100",
              }[day.state];

              return (
                <Link
                  key={day.date}
                  href={`/log?date=${day.date}`}
                  className={cn(
                    "group flex flex-col justify-between rounded-xl border p-3 transition-all",
                    idx === 6 && "col-span-2 sm:col-span-1",
                    stateStyles,
                    isToday && "ring-2 ring-emerald-500/60"
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                          {day.weekday}
                        </span>
                        {isToday && (
                          <span className="rounded bg-emerald-600 px-1.5 py-0.2 text-[10px] font-semibold text-white">
                            Today
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {day.shortDate}
                      </span>
                    </div>

                    {day.state === "attended" && (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                    )}
                    {day.state === "missed" && (
                      <XCircle className="size-4 shrink-0 text-rose-500" />
                    )}
                    {day.state === "rest" && (
                      <Coffee className="size-4 shrink-0 text-amber-500" />
                    )}
                    {day.state === "unlogged" && (
                      <AlertTriangle className="size-4 shrink-0 text-muted-foreground/70" />
                    )}
                    {day.state === "future" && (
                      <Clock className="size-4 shrink-0 text-muted-foreground/50" />
                    )}
                  </div>

                  <div className="mt-3 space-y-1">
                    <div className="text-xs font-medium capitalize">
                      {day.state === "attended"
                        ? "Attended"
                        : day.state === "missed"
                          ? "Missed"
                          : day.state === "rest"
                            ? "Rest Day"
                            : day.state === "unlogged"
                              ? "Not Logged"
                              : "Upcoming"}
                    </div>

                    {weightValue !== null ? (
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {weightValue} {displayUnit}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted-foreground">
                        No weight
                      </div>
                    )}

                    {day.log && resolveLogMuscleGroups(day.log).length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {resolveLogMuscleGroups(day.log)
                          .slice(0, 2)
                          .map((m) => (
                            <span
                              key={m}
                              className={cn(
                                "rounded border px-1.5 py-0.2 text-[10px] font-medium",
                                getMuscleBadgeStyle(m).badge
                              )}
                            >
                              {m}
                            </span>
                          ))}
                      </div>
                    ) : day.log?.workoutType ? (
                      <div className="truncate text-[11px] text-muted-foreground">
                        {day.log.workoutType.split(" (")[0]}
                      </div>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Weekly Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/40 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-emerald-500" />
                Attended: <strong>{weeklyReport.attendedCount}d</strong>
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-rose-500" />
                Missed / Not Attended:{" "}
                <strong>{weeklyReport.notAttendedCount}d</strong>
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="size-2 rounded-full bg-amber-500" />
                Rest: <strong>{weeklyReport.restCount}d</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
              <span>
                Week Avg Weight:{" "}
                <strong className="font-mono text-foreground">
                  {weeklyReport.avgWeight !== null
                    ? `${weeklyReport.avgWeight} ${displayUnit}`
                    : "—"}
                </strong>
              </span>
              {weeklyReport.weightDelta !== null && (
                <span>
                  Week Change:{" "}
                  <strong
                    className={cn(
                      "font-mono",
                      weeklyReport.weightDelta <= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {weeklyReport.weightDelta > 0 ? "+" : ""}
                    {weeklyReport.weightDelta} {displayUnit}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charts Grid */}
      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Daily Gym Weight Progress Chart */}
        <Card className="min-w-0 overflow-hidden lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Activity className="size-5 text-emerald-500" />
                Gym Weight &amp; Results
              </CardTitle>
              <CardDescription>
                Daily weigh-in results ({displayUnit}) with 7-day trend average.
              </CardDescription>
            </div>

            <Tabs
              value={weightRange}
              onValueChange={(val) =>
                setWeightRange(val as "7" | "30" | "90" | "all")
              }
              className="w-full sm:w-auto"
            >
              <TabsList className="grid h-8 w-full grid-cols-4 sm:inline-flex sm:w-auto">
                <TabsTrigger value="7" className="px-2.5 text-xs">
                  7D
                </TabsTrigger>
                <TabsTrigger value="30" className="px-2.5 text-xs">
                  30D
                </TabsTrigger>
                <TabsTrigger value="90" className="px-2.5 text-xs">
                  90D
                </TabsTrigger>
                <TabsTrigger value="all" className="px-2.5 text-xs">
                  All
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="space-y-4">
            {weightSeries.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed text-center text-sm text-muted-foreground sm:h-64">
                <Scale className="mb-2 size-7 opacity-40" />
                <p>No weight entries in this timeframe yet.</p>
                <Link
                  href="/log"
                  className="mt-2 font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Log today&apos;s weight →
                </Link>
              </div>
            ) : (
              <>
                <ChartContainer
                  config={weightChartConfig}
                  className="aspect-auto h-60 w-full min-w-0 sm:h-64"
                >
                  <ComposedChart
                    data={weightSeries}
                    margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="weightFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--color-weight)"
                          stopOpacity={0.32}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--color-weight)"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      minTickGap={28}
                      fontSize={11}
                    />
                    <YAxis
                      width={40}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={4}
                      fontSize={11}
                      domain={["dataMin - 1.5", "dataMax + 1.5"]}
                      tickFormatter={(v) => `${v}`}
                    />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload;
                            return point ? formatFullDate(point.date) : "";
                          }}
                        />
                      }
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Area
                      type="monotone"
                      dataKey="weight"
                      stroke="var(--color-weight)"
                      strokeWidth={2.5}
                      fill="url(#weightFill)"
                      dot={{ r: 3, fill: "var(--color-weight)" }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="movingAvg"
                      stroke="var(--color-movingAvg)"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </ComposedChart>
                </ChartContainer>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-3 text-center text-xs">
                  <div>
                    <span className="block text-muted-foreground">
                      Range Low
                    </span>
                    <span className="font-mono font-semibold">
                      {weightSummary.min} {displayUnit}
                    </span>
                  </div>
                  <div>
                    <span className="block text-muted-foreground">
                      Range High
                    </span>
                    <span className="font-mono font-semibold">
                      {weightSummary.max} {displayUnit}
                    </span>
                  </div>
                  <div>
                    <span className="block text-muted-foreground">
                      Period Result
                    </span>
                    <span
                      className={cn(
                        "font-mono font-semibold",
                        (weightSummary.rangeDelta ?? 0) <= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {(weightSummary.rangeDelta ?? 0) > 0 ? "+" : ""}
                      {weightSummary.rangeDelta} {displayUnit}
                    </span>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Weekly Attendance Comparison Bar Chart */}
        <Card className="min-w-0 overflow-hidden lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-lg">8-Week Attendance</CardTitle>
            <CardDescription>
              Days went vs missed / unlogged across the last 8 weeks.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ChartContainer
              config={attendanceChartConfig}
              className="aspect-auto h-64 w-full min-w-0 sm:h-72"
            >
              <BarChart
                data={weeklyBarData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="weekLabel"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={14}
                  fontSize={10}
                />
                <YAxis
                  width={26}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={4}
                  fontSize={11}
                  allowDecimals={false}
                  domain={[0, 7]}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="attended"
                  stackId="a"
                  fill="var(--color-attended)"
                  radius={[0, 0, 4, 4]}
                />
                <Bar
                  dataKey="rest"
                  stackId="a"
                  fill="var(--color-rest)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="missed"
                  stackId="a"
                  fill="var(--color-missed)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Gym Logs Table */}
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">
                Workout &amp; Daily Weight Log
              </CardTitle>
              <CardDescription>
                Sorted newest first — view, edit, or delete any entry (12 rows
                per page).
              </CardDescription>
            </div>
            <Badge variant="outline" className="w-fit font-mono text-xs">
              {filteredLogs.length}{" "}
              {filteredLogs.length === 1 ? "entry" : "entries"}
            </Badge>
          </div>

          {/* Filter & Search Bar Above Table */}
          <div className="flex flex-col gap-2.5 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val as "all" | AttendanceStatus);
                setCurrentPage(1);
              }}
              className="w-full sm:w-auto"
            >
              <TabsList className="grid h-9 w-full grid-cols-4 sm:inline-flex sm:w-auto">
                <TabsTrigger value="all" className="text-xs">
                  All
                </TabsTrigger>
                <TabsTrigger value="attended" className="text-xs">
                  Attended
                </TabsTrigger>
                <TabsTrigger value="missed" className="text-xs">
                  Missed
                </TabsTrigger>
                <TabsTrigger value="rest" className="text-xs">
                  Rest
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search date, muscle, notes..."
                className="h-9 w-full pl-8"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {filteredLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              {logs.length === 0
                ? "Your logged gym days will appear here."
                : "No logs match your current filter."}
            </div>
          ) : (
            <>
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Weight</TableHead>
                      <TableHead className="hidden md:table-cell">
                        Muscles / Split
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Notes
                      </TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedLogs.map((log) => {
                      const displayW =
                        log.weight !== null && log.weight !== undefined
                          ? convertWeight(
                              log.weight,
                              log.unit || "kg",
                              displayUnit
                            )
                          : null;
                      const muscles = resolveLogMuscleGroups(log);

                      return (
                        <TableRow key={log._id}>
                          <TableCell className="font-medium whitespace-nowrap">
                            <div className="text-xs sm:text-sm">
                              {formatFullDate(log.date)}
                            </div>
                            {/* Compact muscle preview on phone screens */}
                            {muscles.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1 md:hidden">
                                {muscles.slice(0, 2).map((m) => (
                                  <span
                                    key={m}
                                    className={cn(
                                      "rounded border px-1 py-0.2 text-[10px]",
                                      getMuscleBadgeStyle(m).badge
                                    )}
                                  >
                                    {m}
                                  </span>
                                ))}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="whitespace-nowrap">
                            {log.status === "attended" && (
                              <Badge className="bg-emerald-600 text-[11px] text-white hover:bg-emerald-600">
                                Attended
                              </Badge>
                            )}
                            {log.status === "missed" && (
                              <Badge
                                variant="destructive"
                                className="text-[11px]"
                              >
                                Missed
                              </Badge>
                            )}
                            {log.status === "rest" && (
                              <Badge
                                variant="secondary"
                                className="bg-amber-500/15 text-[11px] text-amber-700 dark:text-amber-300"
                              >
                                Rest Day
                              </Badge>
                            )}
                          </TableCell>

                          <TableCell className="font-mono text-xs whitespace-nowrap sm:text-sm">
                            {displayW !== null
                              ? `${displayW} ${displayUnit}`
                              : "—"}
                          </TableCell>

                          <TableCell className="hidden md:table-cell">
                            {muscles.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {muscles.map((m) => (
                                  <Badge
                                    key={m}
                                    variant="outline"
                                    className={cn(
                                      "text-[11px]",
                                      getMuscleBadgeStyle(m).badge
                                    )}
                                  >
                                    {m}
                                  </Badge>
                                ))}
                              </div>
                            ) : log.workoutType ? (
                              <span className="text-xs text-muted-foreground">
                                {log.workoutType}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="hidden max-w-[240px] lg:table-cell">
                            <p className="truncate text-xs text-muted-foreground">
                              {log.summary || "—"}
                            </p>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setViewTarget(log)}
                                aria-label={`View log for ${log.date}`}
                                title="View full details"
                              >
                                <Eye className="size-4" />
                              </Button>
                              <Button
                                asChild
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Edit log for ${log.date}`}
                                title="Edit entry"
                              >
                                <Link href={`/log?date=${log.date}`}>
                                  <Pencil className="size-4" />
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() => setDeleteTarget(log)}
                                aria-label={`Delete log for ${log.date}`}
                                title="Delete entry"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Controls (12 rows per page) */}
              <div className="flex flex-col items-center justify-between gap-3 pt-1 text-xs text-muted-foreground sm:flex-row">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredLogs.length)} of{" "}
                  {filteredLogs.length} entries
                </span>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="size-4" />
                    Prev
                  </Button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (pageNum) => (
                      <Button
                        key={pageNum}
                        type="button"
                        variant={pageNum === safePage ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => setCurrentPage(pageNum)}
                        className="min-w-8 px-2"
                      >
                        {pageNum}
                      </Button>
                    )
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                  >
                    Next
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* View Day Details Dialog */}
      <Dialog
        open={Boolean(viewTarget)}
        onOpenChange={(open) => {
          if (!open) setViewTarget(null);
        }}
      >
        <DialogContent className="max-w-lg">
          {viewTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>{formatFullDate(viewTarget.date)}</span>
                  {viewTarget.status === "attended" && (
                    <Badge className="bg-emerald-600 text-white">
                      Attended
                    </Badge>
                  )}
                  {viewTarget.status === "missed" && (
                    <Badge variant="destructive">Missed</Badge>
                  )}
                  {viewTarget.status === "rest" && (
                    <Badge
                      variant="secondary"
                      className="bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    >
                      Rest Day
                    </Badge>
                  )}
                </DialogTitle>
                <DialogDescription className="font-mono text-xs">
                  Entry Date: {viewTarget.date}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
                  <div>
                    <span className="block text-xs text-muted-foreground">
                      Gym Weight
                    </span>
                    <span className="font-mono font-semibold">
                      {viewTarget.weight !== null &&
                      viewTarget.weight !== undefined
                        ? `${convertWeight(
                            viewTarget.weight,
                            viewTarget.unit || "kg",
                            displayUnit
                          )} ${displayUnit}`
                        : "Not recorded"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-muted-foreground">
                      Duration
                    </span>
                    <span className="font-mono font-semibold">
                      {viewTarget.durationMinutes
                        ? `${viewTarget.durationMinutes} min`
                        : "—"}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Muscles / Split
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {resolveLogMuscleGroups(viewTarget).length > 0 ? (
                      resolveLogMuscleGroups(viewTarget).map((m) => (
                        <Badge
                          key={m}
                          variant="outline"
                          className={cn(getMuscleBadgeStyle(m).badge)}
                        >
                          {m}
                        </Badge>
                      ))
                    ) : viewTarget.workoutType ? (
                      <Badge variant="secondary">
                        {viewTarget.workoutType}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No muscle groups tagged
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    What I Did Today / Notes
                  </span>
                  <p className="rounded-lg border bg-background p-3 text-sm whitespace-pre-wrap">
                    {viewTarget.summary || "No notes recorded for this day."}
                  </p>
                </div>

                {viewTarget.exercises && viewTarget.exercises.length > 0 && (
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                      Exercises ({viewTarget.exercises.length})
                    </span>
                    <div className="space-y-1.5">
                      {viewTarget.exercises.map((ex, idx) => (
                        <div
                          key={`${viewTarget._id}-view-ex-${idx}`}
                          className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-foreground">
                            {ex.name}
                          </span>
                          <span className="font-mono text-muted-foreground">
                            {[
                              ex.sets ? `${ex.sets} sets` : "",
                              ex.reps ? `× ${ex.reps}` : "",
                              ex.load ? `@ ${ex.load}` : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const target = viewTarget;
                    setViewTarget(null);
                    setDeleteTarget(target);
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setViewTarget(null)}
                  >
                    Close
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Link href={`/log?date=${viewTarget.date}`}>
                      <Pencil className="size-3.5" />
                      Edit Entry
                    </Link>
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete gym log?</DialogTitle>
            <DialogDescription>
              This will permanently remove your entry for{" "}
              <strong>
                {deleteTarget ? formatFullDate(deleteTarget.date) : ""}
              </strong>{" "}
              from MongoDB.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
