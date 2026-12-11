"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Database,
  Dumbbell,
  Lightbulb,
  Pencil,
  PlusCircle,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GymLogDTO } from "@/lib/gym-types";
import {
  buildMonthCalendar,
  buildWeeklyReport,
  formatFullDate,
  formatShortDate,
  getMuscleBadgeStyle,
  getTodayDateString,
  getTodayWorkoutSuggestion,
  getWeeklyMuscleCoverage,
  resolveLogMuscleGroups,
} from "@/lib/gym-utils";
import { useWeightUnit } from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

export function PlannerView() {
  const [logs, setLogs] = useState<GymLogDTO[]>([]);
  const [today, setToday] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [displayUnit] = useWeightUnit();

  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    const resolvedToday = getTodayDateString();
    setToday(resolvedToday);
    setSelectedDate((prev) => prev || resolvedToday);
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
        const resolvedToday = getTodayDateString();
        setToday(resolvedToday);
        setSelectedDate((prev) => prev || resolvedToday);
        if (!res.ok) {
          setDbError(data.error || "Unable to load gym logs.");
        } else {
          setDbError(null);
          setLogs(Array.isArray(data.logs) ? data.logs : []);
        }
      } catch {
        if (active) {
          const resolvedToday = getTodayDateString();
          setToday(resolvedToday);
          setSelectedDate((prev) => prev || resolvedToday);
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

  const suggestion = useMemo(
    () => (today ? getTodayWorkoutSuggestion(logs, today) : null),
    [logs, today]
  );

  const weekReport = useMemo(
    () => (today ? buildWeeklyReport(logs, weekOffset, displayUnit, today) : null),
    [logs, weekOffset, displayUnit, today]
  );

  const weekCoverage = useMemo(
    () => (today ? getWeeklyMuscleCoverage(logs, weekOffset, today) : null),
    [logs, weekOffset, today]
  );

  const monthReport = useMemo(
    () => (today ? buildMonthCalendar(logs, monthOffset, today) : null),
    [logs, monthOffset, today]
  );

  const selectedCell = useMemo(() => {
    if (!monthReport || !selectedDate) return null;
    return monthReport.cells.find((c) => c.date === selectedDate) ?? null;
  }, [monthReport, selectedDate]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const suggestedQuery = suggestion?.recommendedMuscles.length
    ? `?muscles=${encodeURIComponent(suggestion.recommendedMuscles.join(","))}`
    : "";

  return (
    <div className="mx-auto max-w-6xl space-y-5 overflow-x-hidden px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Split &amp; Workout Planner
          </h1>
          <p className="text-sm text-muted-foreground">
            Week-wise and month-wise breakdown of Chest, Back, Biceps, Legs &amp;
            smart daily suggestions.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Tabs
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "week" | "month")}
            className="flex-1 sm:flex-none"
          >
            <TabsList className="grid h-9 w-full grid-cols-2 sm:inline-flex sm:w-auto">
              <TabsTrigger value="week" className="gap-1.5 px-3 text-xs sm:text-sm">
                <CalendarRange className="size-3.5" />
                Week-wise
              </TabsTrigger>
              <TabsTrigger value="month" className="gap-1.5 px-3 text-xs sm:text-sm">
                <CalendarDays className="size-3.5" />
                Month-wise
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button variant="outline" size="sm" onClick={fetchLogs} className="shrink-0">
            <RefreshCw className="size-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {dbError && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-amber-600 dark:text-amber-400">
              <Database className="size-4" />
              MongoDB Connection Needed
            </CardTitle>
            <CardDescription className="text-foreground/80">
              {dbError}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" onClick={fetchLogs}>
              <RefreshCw className="size-3.5" />
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Smart Today Suggestion Card */}
      {suggestion && (
        <Card className="border-emerald-500/35 bg-gradient-to-br from-emerald-500/10 via-background to-background">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-600">
                <Sparkles className="size-3.5" />
                Smart Coach Suggestion
              </Badge>
              <span className="text-xs font-medium text-muted-foreground">
                {suggestion.tomorrowHeadline}
              </span>
            </div>
            <CardTitle className="mt-2 flex items-start gap-2.5 text-xl sm:text-2xl">
              <Lightbulb className="mt-0.5 size-6 shrink-0 text-emerald-500" />
              <span>{suggestion.headline}</span>
            </CardTitle>
            <CardDescription className="text-sm text-foreground/85">
              {suggestion.reason}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Suggested focus:
              </span>
              {suggestion.recommendedMuscles.map((muscle) => (
                <Badge
                  key={muscle}
                  variant="outline"
                  className={cn(
                    "font-medium",
                    getMuscleBadgeStyle(muscle).badge
                  )}
                >
                  {muscle}
                </Badge>
              ))}
            </div>

            <div className="grid gap-3 rounded-xl border bg-background/70 p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Covered This Week ({suggestion.coveredMusclesThisWeek.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {suggestion.coveredMusclesThisWeek.length > 0 ? (
                    suggestion.coveredMusclesThisWeek.map((m) => (
                      <Badge
                        key={m}
                        variant="outline"
                        className={cn("text-xs", getMuscleBadgeStyle(m).badge)}
                      >
                        ✓ {m}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      None logged yet this week
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Still Pending / Missed This Week (
                  {suggestion.missedMusclesThisWeek.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {suggestion.missedMusclesThisWeek.length > 0 ? (
                    suggestion.missedMusclesThisWeek.map((m) => (
                      <Badge
                        key={m}
                        variant="outline"
                        className="border-dashed border-rose-500/40 bg-rose-500/5 text-xs text-rose-700 dark:text-rose-300"
                      >
                        {m}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400">
                      All muscle groups covered!
                    </span>
                  )}
                </div>
              </div>
            </div>

            {!suggestion.alreadyLoggedToday ? (
              <Button
                asChild
                size="lg"
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700 sm:w-auto"
              >
                <Link href={`/log${suggestedQuery}`}>
                  <PlusCircle className="size-4" />
                  Log {suggestion.suggestedTitle} Today
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link href={`/log?date=${today}`}>
                  <Pencil className="size-3.5" />
                  Edit Today&apos;s Workout
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* WEEK-WISE VIEW */}
      {viewMode === "week" && weekReport && weekCoverage && (
        <div className="space-y-6">
          {/* Weekly Muscle Coverage Tracker */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Dumbbell className="size-5 text-emerald-500" />
                  Weekly Muscle Coverage ({weekCoverage.completionPercent}%)
                </CardTitle>
                <CardDescription>
                  Make sure every muscle group is covered each week — tap any
                  missing muscle to log it.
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
                  className="flex-1 sm:min-w-[140px] sm:flex-none"
                >
                  {weekCoverage.label}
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

            <CardContent>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {weekCoverage.items.map((item) => {
                  const style = getMuscleBadgeStyle(item.muscle);
                  return (
                    <Link
                      key={item.muscle}
                      href={`/log?muscles=${encodeURIComponent(item.muscle)}`}
                      className={cn(
                        "flex flex-col justify-between rounded-xl border p-3 transition-all hover:shadow-xs",
                        item.covered
                          ? "border-emerald-500/35 bg-emerald-500/5"
                          : "border-dashed border-rose-500/35 bg-rose-500/5 hover:border-rose-500/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={cn("size-2.5 rounded-full", style.dot)} />
                          <span className="text-sm font-semibold">
                            {item.muscle}
                          </span>
                        </div>
                        {item.covered ? (
                          <CheckCircle2 className="size-4 text-emerald-500" />
                        ) : (
                          <AlertTriangle className="size-4 text-rose-500/80" />
                        )}
                      </div>

                      <div className="mt-2.5 text-xs text-muted-foreground">
                        {item.covered ? (
                          <span>
                            Done {item.count}× (
                            {item.dates.map(formatShortDate).join(", ")})
                          </span>
                        ) : (
                          <span className="font-medium text-rose-600 dark:text-rose-400">
                            Pending — tap to log
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Week Day-by-Day Split Cards */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Day-by-Day Split ({weekReport.label})
              </CardTitle>
              <CardDescription>
                What you did on each day of the week. Tap any day to add or edit.
              </CardDescription>
            </CardHeader>

            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {weekReport.days.map((day) => {
                const muscles = day.log ? resolveLogMuscleGroups(day.log) : [];
                const isToday = day.date === today;

                return (
                  <Link
                    key={day.date}
                    href={`/log?date=${day.date}`}
                    className={cn(
                      "flex flex-col justify-between rounded-xl border p-4 transition-all hover:bg-muted/30",
                      day.state === "attended" && "border-emerald-500/35",
                      day.state === "missed" && "border-rose-500/35 bg-rose-500/5",
                      day.state === "rest" && "border-amber-500/35 bg-amber-500/5",
                      day.state === "unlogged" && "border-dashed",
                      isToday && "ring-2 ring-emerald-500/60"
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-bold">
                            {day.weekday}
                          </span>
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            {day.shortDate}
                          </span>
                        </div>
                        {isToday && (
                          <Badge className="bg-emerald-600 text-[10px] text-white">
                            Today
                          </Badge>
                        )}
                      </div>

                      {muscles.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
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
                      ) : (
                        <div className="pt-1 text-xs font-medium text-muted-foreground">
                          {day.state === "attended"
                            ? day.log?.workoutType || "Attended Gym"
                            : day.state === "missed"
                              ? "Missed Gym"
                              : day.state === "rest"
                                ? "Rest Day"
                                : day.state === "unlogged"
                                  ? "Not Logged (Missed)"
                                  : "Upcoming"}
                        </div>
                      )}

                      {day.log?.summary && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {day.log.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                      <span>
                        {day.log?.weight ? `${day.log.weight} ${day.log.unit}` : "Tap to edit"}
                      </span>
                      {day.state === "attended" && (
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                      )}
                      {day.state === "missed" && (
                        <XCircle className="size-3.5 text-rose-500" />
                      )}
                      {day.state === "rest" && (
                        <Coffee className="size-3.5 text-amber-500" />
                      )}
                    </div>
                  </Link>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* MONTH-WISE VIEW */}
      {viewMode === "month" && monthReport && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarDays className="size-5 text-emerald-500" />
                  {monthReport.monthLabel}
                </CardTitle>
                <CardDescription>
                  Monthly overview of every muscle group and gym day. Tap any date
                  to inspect or edit.
                </CardDescription>
              </div>

              <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setMonthOffset((m) => m - 1)}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant={monthOffset === 0 ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setMonthOffset(0)}
                  className="flex-1 sm:min-w-[130px] sm:flex-none"
                >
                  {monthReport.monthLabel}
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
                  disabled={monthOffset >= 0}
                  aria-label="Next month"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Monthly stats + Muscle frequency pills */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-3 text-xs">
                <div className="flex flex-wrap gap-3">
                  <span>
                    Attended: <strong className="text-emerald-600 dark:text-emerald-400">{monthReport.attendedDays}d</strong>
                  </span>
                  <span>
                    Missed / Unlogged: <strong className="text-rose-600 dark:text-rose-400">{monthReport.missedDays}d</strong>
                  </span>
                  <span>
                    Rest: <strong className="text-amber-600 dark:text-amber-400">{monthReport.restDays}d</strong>
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {monthReport.muscleFrequency.map((mf) => (
                    <Badge
                      key={mf.muscle}
                      variant="outline"
                      className={cn(
                        "text-[11px]",
                        mf.count > 0
                          ? getMuscleBadgeStyle(mf.muscle).badge
                          : "opacity-60"
                      )}
                    >
                      {mf.muscle}: {mf.count}×
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Calendar Grid Header */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
                <div>Sun</div>
              </div>

              {/* Calendar Grid Cells */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {monthReport.cells.map((cell) => {
                  const isSelected = cell.date === selectedDate;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => setSelectedDate(cell.date)}
                      className={cn(
                        "flex min-h-[58px] sm:min-h-[96px] flex-col justify-between rounded-lg border p-1.5 sm:p-2 text-left transition-all",
                        !cell.inCurrentMonth && "opacity-35",
                        cell.state === "attended" &&
                          "border-emerald-500/35 bg-emerald-500/8",
                        cell.state === "missed" &&
                          "border-rose-500/35 bg-rose-500/8",
                        cell.state === "rest" &&
                          "border-amber-500/35 bg-amber-500/8",
                        cell.state === "unlogged" &&
                          "border-dashed border-muted-foreground/25",
                        cell.isToday && "ring-2 ring-emerald-500",
                        isSelected && "ring-2 ring-primary"
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            cell.isToday && "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {cell.dayNumber}
                        </span>
                        {cell.state === "attended" && (
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                        )}
                        {cell.state === "missed" && (
                          <span className="size-1.5 rounded-full bg-rose-500" />
                        )}
                        {cell.state === "rest" && (
                          <span className="size-1.5 rounded-full bg-amber-500" />
                        )}
                      </div>

                      {/* Desktop: muscle tags; Mobile: colored dots */}
                      <div className="mt-1">
                        <div className="flex flex-wrap gap-1 sm:hidden">
                          {cell.muscles.slice(0, 3).map((m) => (
                            <span
                              key={m}
                              className={cn(
                                "size-2 rounded-full",
                                getMuscleBadgeStyle(m).dot
                              )}
                              title={m}
                            />
                          ))}
                        </div>
                        <div className="hidden flex-col gap-0.5 sm:flex">
                          {cell.muscles.slice(0, 2).map((m) => (
                            <span
                              key={m}
                              className={cn(
                                "truncate rounded border px-1 py-0.2 text-[10px] font-medium",
                                getMuscleBadgeStyle(m).badge
                              )}
                            >
                              {m}
                            </span>
                          ))}
                          {cell.muscles.length > 2 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{cell.muscles.length - 2} more
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Detail Card (especially helpful on phone!) */}
              {selectedCell && (
                <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">
                        {formatFullDate(selectedCell.date)}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {selectedCell.state === "unlogged"
                          ? "Not Logged"
                          : selectedCell.state}
                      </Badge>
                      {selectedCell.log?.weight && (
                        <Badge variant="secondary" className="font-mono">
                          {selectedCell.log.weight} {selectedCell.log.unit}
                        </Badge>
                      )}
                    </div>

                    {selectedCell.muscles.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCell.muscles.map((m) => (
                          <Badge
                            key={m}
                            variant="outline"
                            className={cn(
                              "text-xs",
                              getMuscleBadgeStyle(m).badge
                            )}
                          >
                            {m}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <p className="text-sm text-muted-foreground">
                      {selectedCell.log?.summary ||
                        (selectedCell.state === "future"
                          ? "Upcoming day — plan or wait until this date."
                          : "No workout notes recorded for this date yet.")}
                    </p>
                  </div>

                  {!selectedCell.isFuture && (
                    <Button
                      asChild
                      size="sm"
                      className="shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Link href={`/log?date=${selectedCell.date}`}>
                        <Pencil className="size-3.5" />
                        {selectedCell.log ? "Edit Day" : "Log This Day"}
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
