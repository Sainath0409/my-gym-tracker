export type AttendanceStatus = "attended" | "missed" | "rest";
export type WeightUnit = "kg" | "lbs";

export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Biceps",
  "Triceps",
  "Shoulders",
  "Legs",
  "Abs & Core",
  "Cardio",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export interface ExerciseEntry {
  name: string;
  sets?: number | null;
  reps?: string;
  load?: string;
}

export interface GymLogDTO {
  _id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  weight: number | null;
  unit: WeightUnit;
  muscleGroups: string[];
  workoutType: string;
  summary: string;
  exercises: ExerciseEntry[];
  durationMinutes: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface GymLogInput {
  date: string;
  status: AttendanceStatus;
  weight: number | null;
  unit: WeightUnit;
  muscleGroups: string[];
  workoutType: string;
  summary: string;
  exercises: ExerciseEntry[];
  durationMinutes: number | null;
}
