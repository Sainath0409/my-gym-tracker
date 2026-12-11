import mongoose, { Schema, type Model, type Document } from "mongoose";
import type { AttendanceStatus, ExerciseEntry, WeightUnit } from "@/lib/gym-types";

export interface IGymLog extends Document {
  date: string;
  status: AttendanceStatus;
  weight: number | null;
  unit: WeightUnit;
  muscleGroups: string[];
  workoutType: string;
  summary: string;
  exercises: ExerciseEntry[];
  durationMinutes: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const ExerciseSchema = new Schema<ExerciseEntry>(
  {
    name: { type: String, required: true, trim: true },
    sets: { type: Number, default: null },
    reps: { type: String, trim: true, default: "" },
    load: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const GymLogSchema = new Schema<IGymLog>(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    status: {
      type: String,
      enum: ["attended", "missed", "rest"],
      required: true,
      default: "attended",
    },
    weight: {
      type: Number,
      default: null,
      min: 20,
      max: 500,
    },
    unit: {
      type: String,
      enum: ["kg", "lbs"],
      default: "kg",
    },
    muscleGroups: {
      type: [String],
      default: [],
    },
    workoutType: {
      type: String,
      trim: true,
      default: "",
    },
    summary: {
      type: String,
      trim: true,
      default: "",
    },
    exercises: {
      type: [ExerciseSchema],
      default: [],
    },
    durationMinutes: {
      type: Number,
      default: null,
      min: 0,
      max: 600,
    },
  },
  {
    timestamps: true,
  }
);

export const GymLog: Model<IGymLog> =
  mongoose.models.GymLog || mongoose.model<IGymLog>("GymLog", GymLogSchema);
