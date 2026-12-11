import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

// Load .env.local if present
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/gym-tracker";

const REAL_LOGS = [
  { date: "2026-09-15", status: "attended", weight: null, unit: "kg", muscleGroups: [], workoutType: "Gym Start", summary: "Started gym (15 Sep)." },
  { date: "2026-09-20", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-09-27", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-10-04", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-10-11", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-10-12", status: "attended", weight: 97.15, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-13", status: "attended", weight: 96.9, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-14", status: "attended", weight: 96.85, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-15", status: "attended", weight: 97.15, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-16", status: "attended", weight: 96.55, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-18", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-10-19", status: "attended", weight: 97.2, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-21", status: "attended", weight: 96.35, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-22", status: "attended", weight: 96.3, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-25", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-10-27", status: "attended", weight: 96.3, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-28", status: "attended", weight: 96.7, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-10-29", status: "attended", weight: 96.2, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-11-01", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-11-08", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-11-15", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-11-22", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-11-24", status: "attended", weight: 97.75, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-11-25", status: "attended", weight: 97.1, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-11-26", status: "attended", weight: 97.1, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-11-28", status: "attended", weight: 96.95, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-11-29", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-11-30", status: "attended", weight: 96.2, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-12-01", status: "attended", weight: 97.2, unit: "kg", muscleGroups: [], workoutType: "", summary: "" },
  { date: "2026-12-06", status: "rest", weight: null, unit: "kg", muscleGroups: [], workoutType: "Sunday Rest", summary: "Weekly holiday (Sunday rest day)." },
  { date: "2026-12-07", status: "attended", weight: 97.05, unit: "kg", muscleGroups: ["Biceps", "Triceps"], workoutType: "Biceps + Triceps", summary: "Monday: Biceps and Triceps." },
  { date: "2026-12-08", status: "attended", weight: 96.7, unit: "kg", muscleGroups: ["Shoulders"], workoutType: "Shoulders", summary: "Tuesday: Shoulders." },
  { date: "2026-12-09", status: "attended", weight: 97.6, unit: "kg", muscleGroups: ["Legs"], workoutType: "Legs", summary: "Wednesday: Legs." },
  { date: "2026-12-10", status: "missed", weight: null, unit: "kg", muscleGroups: [], workoutType: "", summary: "Thursday: Skipped gym." },
];

async function run() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    const db = mongoose.connection.db;
    const logsCol = db.collection("gymlogs");
    const metaCol = db.collection("gymmetas");

    await logsCol.deleteMany({});
    const now = new Date();
    await logsCol.insertMany(
      REAL_LOGS.map((entry) => ({
        ...entry,
        exercises: [],
        durationMinutes: null,
        createdAt: now,
        updatedAt: now,
      }))
    );

    await metaCol.updateOne(
      { key: "realDatasetSeededV1" },
      { $set: { key: "realDatasetSeededV1", value: true, updatedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );

    console.log(`Imported ${REAL_LOGS.length} real gym logs into MongoDB (${MONGODB_URI}).`);
    await mongoose.disconnect();
  } catch (err) {
    console.error("Failed to import data into MongoDB:", err.message);
    process.exit(1);
  }
}

run();
