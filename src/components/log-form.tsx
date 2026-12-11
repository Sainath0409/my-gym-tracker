"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Coffee,
  Dumbbell,
  Lightbulb,
  Plus,
  Save,
  Scale,
  Trash2,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  MUSCLE_GROUPS,
  type AttendanceStatus,
  type ExerciseEntry,
  type GymLogDTO,
  type WeightUnit,
} from "@/lib/gym-types";
import {
  MUSCLE_COMBOS,
  WORKOUT_TYPES,
  addDays,
  formatFullDate,
  getMuscleBadgeStyle,
  getTodayDateString,
  getTodayWorkoutSuggestion,
  isSundayDate,
  resolveLogMuscleGroups,
} from "@/lib/gym-utils";
import { useWeightUnit } from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

interface ExerciseDraft {
  name: string;
  sets: string;
  reps: string;
  load: string;
}

export function LogForm() {
  const searchParams = useSearchParams();
  const initialDateParam = searchParams.get("date");
  const initialMusclesParam = searchParams.get("muscles");

  const validParamDate =
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : "";

  const initialMusclesKey = initialMusclesParam ?? "";
  const prefilledMuscles = useMemo(
    () =>
      initialMusclesKey
        ? initialMusclesKey
            .split(",")
            .map((s) => s.trim())
            .filter((s) => (MUSCLE_GROUPS as readonly string[]).includes(s))
        : [],
    [initialMusclesKey]
  );

  return (
    <LogFormInner
      key={`${validParamDate || "today"}-${prefilledMuscles.join(",")}`}
      initialDate={validParamDate}
      prefilledMuscles={prefilledMuscles}
    />
  );
}

function LogFormInner({
  initialDate,
  prefilledMuscles,
}: {
  initialDate: string;
  prefilledMuscles: string[];
}) {
  const router = useRouter();
  const [today, setToday] = useState<string>("");
  const yesterday = today ? addDays(today, -1) : "";

  const [preferredUnit, setPreferredUnit] = useWeightUnit();
  const [date, setDate] = useState<string>(initialDate);
  const [status, setStatus] = useState<AttendanceStatus>("attended");
  const [weight, setWeight] = useState<string>("");
  const [unit, setUnit] = useState<WeightUnit>(preferredUnit);
  const [muscleGroups, setMuscleGroups] = useState<string[]>(prefilledMuscles);
  const [workoutType, setWorkoutType] = useState<string>(
    prefilledMuscles.length > 0 ? prefilledMuscles.join(" + ") : ""
  );
  const [summary, setSummary] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<string>("");
  const [exercises, setExercises] = useState<ExerciseDraft[]>([]);

  const [allLogs, setAllLogs] = useState<GymLogDTO[]>([]);
  const [existingRecord, setExistingRecord] = useState<boolean>(false);
  const [loadedDate, setLoadedDate] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadingEntry = !date || loadedDate !== date;

  useEffect(() => {
    let active = true;
    async function loadExistingForDate() {
      const resolvedToday = getTodayDateString();
      const targetDate = date || resolvedToday;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return;

      try {
        const [entryRes, allRes] = await Promise.all([
          fetch(`/api/logs?date=${encodeURIComponent(targetDate)}`, {
            cache: "no-store",
          }),
          fetch("/api/logs", { cache: "no-store" }),
        ]);
        if (!active) return;

        setToday(resolvedToday);
        if (!date) setDate(targetDate);

        if (allRes.ok) {
          const allData = (await allRes.json()) as { logs?: GymLogDTO[] };
          if (active && Array.isArray(allData.logs)) {
            setAllLogs(allData.logs);
          }
        }

        if (!entryRes.ok) {
          setExistingRecord(false);
          setLoadedDate(targetDate);
          return;
        }
        const data = (await entryRes.json()) as { log: GymLogDTO | null };
        if (!active) return;

        setErrorMsg(null);
        setSuccessMsg(null);
        if (data.log) {
          setExistingRecord(true);
          setStatus(data.log.status);
          setWeight(
            data.log.weight !== null && data.log.weight !== undefined
              ? String(data.log.weight)
              : ""
          );
          setUnit(data.log.unit || preferredUnit);
          setMuscleGroups(resolveLogMuscleGroups(data.log));
          setWorkoutType(data.log.workoutType || "");
          setSummary(data.log.summary || "");
          setDurationMinutes(
            data.log.durationMinutes !== null &&
              data.log.durationMinutes !== undefined
              ? String(data.log.durationMinutes)
              : ""
          );
          setExercises(
            Array.isArray(data.log.exercises)
              ? data.log.exercises.map((ex: ExerciseEntry) => ({
                  name: ex.name,
                  sets: ex.sets ? String(ex.sets) : "",
                  reps: ex.reps || "",
                  load: ex.load || "",
                }))
              : []
          );
        } else {
          const isSun = isSundayDate(targetDate);
          setExistingRecord(false);
          setStatus(isSun ? "rest" : "attended");
          setWeight("");
          setMuscleGroups(isSun ? [] : prefilledMuscles);
          setWorkoutType(
            isSun
              ? "Sunday Rest"
              : prefilledMuscles.length > 0
                ? prefilledMuscles.join(" + ")
                : ""
          );
          setSummary(isSun ? "Weekly holiday (Sunday rest day)." : "");
          setDurationMinutes("");
          setExercises([]);
        }
        setLoadedDate(targetDate);
      } catch {
        if (active) {
          setToday(resolvedToday);
          if (!date) setDate(targetDate);
          setLoadedDate(targetDate);
        }
      }
    }

    loadExistingForDate();
    return () => {
      active = false;
    };
  }, [date, preferredUnit, prefilledMuscles]);

  const suggestion =
    today && allLogs.length >= 0
      ? getTodayWorkoutSuggestion(allLogs, today)
      : null;

  const toggleMuscle = (muscle: string) => {
    setMuscleGroups((prev) => {
      const next = prev.includes(muscle)
        ? prev.filter((m) => m !== muscle)
        : [...prev, muscle];
      return next;
    });
  };

  const applyCombo = (combo: { label: string; muscles: string[] }) => {
    setMuscleGroups(combo.muscles);
    setWorkoutType(combo.label);
  };

  const addExerciseRow = () => {
    setExercises((prev) => [...prev, { name: "", sets: "", reps: "", load: "" }]);
  };

  const updateExerciseRow = (
    idx: number,
    field: keyof ExerciseDraft,
    value: string
  ) => {
    setExercises((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const removeExerciseRow = (idx: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      status === "attended" &&
      muscleGroups.length === 0 &&
      !summary.trim() &&
      exercises.length === 0
    ) {
      setErrorMsg(
        "Please tap at least one muscle group (e.g. Chest, Back) or write what you did today."
      );
      return;
    }

    setSaving(true);
    try {
      const autoWorkoutType =
        workoutType.trim() ||
        (muscleGroups.length > 0 ? muscleGroups.join(" + ") : "");

      const payload = {
        date,
        status,
        weight: weight.trim() === "" ? null : Number(weight),
        unit,
        muscleGroups: status === "missed" ? [] : muscleGroups,
        workoutType: status === "missed" ? "" : autoWorkoutType,
        summary,
        durationMinutes:
          durationMinutes.trim() === "" ? null : Number(durationMinutes),
        exercises: exercises
          .filter((ex) => ex.name.trim() !== "")
          .map((ex) => ({
            name: ex.name.trim(),
            sets: ex.sets.trim() ? Number(ex.sets) : null,
            reps: ex.reps.trim(),
            load: ex.load.trim(),
          })),
      };

      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save your gym entry.");
        return;
      }

      setPreferredUnit(unit);
      setExistingRecord(true);
      setSuccessMsg(`Saved entry for ${formatFullDate(date)}!`);
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Network error while saving your entry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {existingRecord ? "Update Gym Log" : "Log Today's Gym"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Tap your muscle groups, enter today&apos;s gym weight, and save in
            seconds.
          </p>
        </div>

        {existingRecord && (
          <Badge variant="secondary" className="h-fit px-3 py-1 text-xs">
            Editing saved entry for {date}
          </Badge>
        )}
      </div>

      {/* Inline Coach Suggestion Helper on /log */}
      {suggestion && !existingRecord && !suggestion.alreadyLoggedToday && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 p-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-emerald-500" />
            <div className="text-sm">
              <div className="font-semibold text-foreground">
                Suggestion: {suggestion.suggestedTitle}
              </div>
              <p className="text-xs text-muted-foreground">
                {suggestion.reason}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="shrink-0"
            onClick={() => {
              setStatus("attended");
              setMuscleGroups(suggestion.recommendedMuscles);
              setWorkoutType(suggestion.suggestedTitle);
            }}
          >
            Use Suggestion
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Dumbbell className="size-5 text-emerald-500" />
            Daily Entry Form
          </CardTitle>
          <CardDescription>
            {loadingEntry || !date
              ? "Checking saved entry for this date..."
              : `Entry date: ${formatFullDate(date)}`}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Date Picker + Quick Select */}
            <div className="space-y-2">
              <Label htmlFor="log-date" className="flex items-center gap-1.5">
                <Calendar className="size-4 text-muted-foreground" />
                Date
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="log-date"
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-11 w-full sm:h-10 sm:w-48"
                  required
                />
                <Button
                  type="button"
                  variant={today && date === today ? "secondary" : "outline"}
                  className="h-11 flex-1 sm:h-9 sm:flex-none"
                  disabled={!today}
                  onClick={() => today && setDate(today)}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant={yesterday && date === yesterday ? "secondary" : "outline"}
                  className="h-11 flex-1 sm:h-9 sm:flex-none"
                  disabled={!yesterday}
                  onClick={() => yesterday && setDate(yesterday)}
                >
                  Yesterday
                </Button>
              </div>
            </div>

            {/* Attendance Status (Large Phone-Friendly Tap Cards) */}
            <div className="space-y-2">
              <Label>Gym Attendance</Label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setStatus("attended")}
                  className={cn(
                    "flex min-h-[56px] items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                    status === "attended"
                      ? "border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30"
                      : "hover:bg-muted/40"
                  )}
                >
                  <CheckCircle2
                    className={cn(
                      "size-5 shrink-0",
                      status === "attended"
                        ? "text-emerald-500"
                        : "text-muted-foreground"
                    )}
                  />
                  <div>
                    <div className="text-sm font-semibold">Attended Gym</div>
                    <div className="text-xs text-muted-foreground">
                      Completed a session
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setStatus("missed")}
                  className={cn(
                    "flex min-h-[56px] items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                    status === "missed"
                      ? "border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30"
                      : "hover:bg-muted/40"
                  )}
                >
                  <XCircle
                    className={cn(
                      "size-5 shrink-0",
                      status === "missed"
                        ? "text-rose-500"
                        : "text-muted-foreground"
                    )}
                  />
                  <div>
                    <div className="text-sm font-semibold">Missed / Skipped</div>
                    <div className="text-xs text-muted-foreground">
                      Didn&apos;t go today
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setStatus("rest")}
                  className={cn(
                    "flex min-h-[56px] items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                    status === "rest"
                      ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30"
                      : "hover:bg-muted/40"
                  )}
                >
                  <Coffee
                    className={cn(
                      "size-5 shrink-0",
                      status === "rest"
                        ? "text-amber-500"
                        : "text-muted-foreground"
                    )}
                  />
                  <div>
                    <div className="text-sm font-semibold">Rest Day</div>
                    <div className="text-xs text-muted-foreground">
                      Planned recovery
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Muscle Groups Multi-Select (Chest, Back, Biceps, Triceps, Shoulders, Legs, etc.) */}
            {status === "attended" && (
              <div className="space-y-3">
                <div>
                  <Label>What muscles did you train today?</Label>
                  <p className="text-xs text-muted-foreground">
                    Tap one or more — used for your Week/Month planner &amp;
                    next-day suggestions.
                  </p>
                </div>

                {/* Quick Combos */}
                <div className="flex flex-wrap gap-1.5">
                  {MUSCLE_COMBOS.map((combo) => {
                    const isMatch =
                      combo.muscles.length === muscleGroups.length &&
                      combo.muscles.every((m) => muscleGroups.includes(m));
                    return (
                      <button
                        key={combo.label}
                        type="button"
                        onClick={() => applyCombo(combo)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                          isMatch
                            ? "border-emerald-500 bg-emerald-600 text-white"
                            : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {combo.label}
                      </button>
                    );
                  })}
                </div>

                {/* Individual Muscle Toggles (44px+ phone tap targets) */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MUSCLE_GROUPS.map((muscle) => {
                    const selected = muscleGroups.includes(muscle);
                    const style = getMuscleBadgeStyle(muscle);
                    return (
                      <button
                        key={muscle}
                        type="button"
                        onClick={() => toggleMuscle(muscle)}
                        className={cn(
                          "flex min-h-[46px] items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-medium transition-all",
                          selected
                            ? style.active
                            : "bg-background hover:bg-muted/40"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span className={cn("size-2.5 rounded-full", style.dot)} />
                          {muscle}
                        </span>
                        {selected && <Check className="size-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <Separator />

            {/* Weight + Duration (numeric mobile keypads) */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="gym-weight" className="flex items-center gap-1.5">
                  <Scale className="size-4 text-muted-foreground" />
                  Today&apos;s Gym Weight
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="gym-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="20"
                    max="500"
                    placeholder={unit === "kg" ? "e.g. 76.5" : "e.g. 168.5"}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="h-11 font-mono text-base sm:h-10 sm:text-sm"
                  />
                  <Select
                    value={unit}
                    onValueChange={(v) => setUnit(v as WeightUnit)}
                  >
                    <SelectTrigger className="h-11 w-24 sm:h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="kg">kg</SelectItem>
                      <SelectItem value="lbs">lbs</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  Plotted on your everyday weight progress graph.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Session Duration (minutes)</Label>
                <Input
                  id="duration"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="600"
                  placeholder="e.g. 60"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="h-11 font-mono text-base sm:h-10 sm:text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Optional — how long you trained.
                </p>
              </div>
            </div>

            {/* Optional Workout Label / Split */}
            {status !== "missed" && (
              <div className="space-y-2">
                <Label htmlFor="workout-type">Workout Split Label (Optional)</Label>
                <Select value={workoutType} onValueChange={setWorkoutType}>
                  <SelectTrigger id="workout-type" className="h-11 w-full sm:h-10">
                    <SelectValue placeholder="Auto-filled from muscles or pick a split" />
                  </SelectTrigger>
                  <SelectContent>
                    {WORKOUT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* What I did today */}
            <div className="space-y-2">
              <Label htmlFor="summary">
                {status === "missed"
                  ? "Reason / Note (optional)"
                  : status === "rest"
                    ? "Recovery Notes (optional)"
                    : "What did you do today? (optional notes)"}
              </Label>
              <Textarea
                id="summary"
                rows={3}
                placeholder={
                  status === "missed"
                    ? "e.g., Late work shift, back tomorrow."
                    : status === "rest"
                      ? "e.g., 8,000 steps, stretching, and mobility."
                      : "e.g., Bench press 4x8 @ 75kg, incline dumbbell press, cable flyes..."
                }
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="text-base sm:text-sm"
              />
            </div>

            {/* Optional Structured Exercises */}
            {status === "attended" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Exercises Breakdown (Optional)</Label>
                    <p className="text-xs text-muted-foreground">
                      Add specific lifts, sets, reps, and weights.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addExerciseRow}
                  >
                    <Plus className="size-4" />
                    Add Exercise
                  </Button>
                </div>

                {exercises.length > 0 && (
                  <div className="space-y-2.5">
                    {exercises.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-12"
                      >
                        <div className="col-span-2 sm:col-span-5">
                          <Input
                            placeholder="Exercise (e.g. Bench Press)"
                            value={row.name}
                            onChange={(e) =>
                              updateExerciseRow(idx, "name", e.target.value)
                            }
                            className="h-10"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <Input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            placeholder="Sets"
                            value={row.sets}
                            onChange={(e) =>
                              updateExerciseRow(idx, "sets", e.target.value)
                            }
                            className="h-10"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <Input
                            placeholder="Reps (8-10)"
                            value={row.reps}
                            onChange={(e) =>
                              updateExerciseRow(idx, "reps", e.target.value)
                            }
                            className="h-10"
                          />
                        </div>
                        <div className="col-span-2 flex gap-1.5 sm:col-span-3">
                          <Input
                            placeholder="Load (80 kg)"
                            value={row.load}
                            onChange={(e) =>
                              updateExerciseRow(idx, "load", e.target.value)
                            }
                            className="h-10"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeExerciseRow(idx)}
                            className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label="Remove exercise"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                {successMsg}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <Button
                asChild
                variant="outline"
                disabled={saving}
                className="h-11 sm:h-10"
              >
                <Link href="/">Cancel</Link>
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-12 bg-emerald-600 text-base font-semibold text-white hover:bg-emerald-700 sm:h-10 sm:text-sm"
              >
                <Save className="size-4" />
                {saving
                  ? "Saving..."
                  : existingRecord
                    ? "Update Entry"
                    : "Save Entry"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
