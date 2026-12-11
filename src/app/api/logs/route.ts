import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { GymLog } from "@/models/GymLog";
import { GymMeta } from "@/models/GymMeta";
import { USER_REAL_GYM_LOGS } from "@/lib/real-gym-data";
import { ensureSundayRestDays } from "@/lib/sunday-sync";
import type { GymLogInput } from "@/lib/gym-types";

function isDbConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  const name = error.name.toLowerCase();
  return (
    name.includes("mongoserverselectionerror") ||
    name.includes("mongonetworktimeouterror") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("enotfound") ||
    msg.includes("timed out") ||
    msg.includes("server selection") ||
    msg.includes("mongoserverselectionerror") ||
    msg.includes("failed to connect") ||
    msg.includes("topology was destroyed")
  );
}

function dbErrorResponse(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Database operation failed";
  if (isDbConnectionError(error)) {
    return NextResponse.json(
      {
        error:
          "Could not connect to MongoDB. Make sure MongoDB is running or update MONGODB_URI in .env.local.",
        details: message,
        code: "DB_UNAVAILABLE",
      },
      { status: 503 }
    );
  }
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const metaFlag = await GymMeta.findOne({ key: "realDatasetSeededV1" }).lean();
    if (!metaFlag) {
      const existingCount = await GymLog.countDocuments();
      if (existingCount === 0) {
        await GymLog.insertMany(USER_REAL_GYM_LOGS);
      }
      await GymMeta.findOneAndUpdate(
        { key: "realDatasetSeededV1" },
        { $set: { key: "realDatasetSeededV1", value: true } },
        { upsert: true }
      );
    }

    await ensureSundayRestDays();

    const { searchParams } = request.nextUrl;
    const date = searchParams.get("date");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    if (date) {
      const log = await GymLog.findOne({ date }).lean();
      return NextResponse.json({ log: log ?? null });
    }

    const query: Record<string, unknown> = {};
    if (from || to) {
      query.date = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      };
    }

    const logs = await GymLog.find(query).sort({ date: -1 }).lean();
    return NextResponse.json({ logs });
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<GymLogInput>;

    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      return NextResponse.json(
        { error: "Please provide a valid date in YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    const status = body.status ?? "attended";
    if (!["attended", "missed", "rest"].includes(status)) {
      return NextResponse.json(
        { error: "Status must be 'attended', 'missed', or 'rest'." },
        { status: 400 }
      );
    }

    let parsedWeight: number | null = null;
    if (
      body.weight !== undefined &&
      body.weight !== null &&
      String(body.weight).trim() !== ""
    ) {
      const num = Number(body.weight);
      if (Number.isNaN(num) || num < 20 || num > 500) {
        return NextResponse.json(
          { error: "Weight must be a number between 20 and 500." },
          { status: 400 }
        );
      }
      parsedWeight = Number(num.toFixed(2));
    }

    let parsedDuration: number | null = null;
    if (
      body.durationMinutes !== undefined &&
      body.durationMinutes !== null &&
      String(body.durationMinutes).trim() !== ""
    ) {
      const dur = Number(body.durationMinutes);
      if (Number.isNaN(dur) || dur < 0 || dur > 600) {
        return NextResponse.json(
          { error: "Duration must be between 0 and 600 minutes." },
          { status: 400 }
        );
      }
      parsedDuration = Math.round(dur);
    }

    const exercises = Array.isArray(body.exercises)
      ? body.exercises
          .filter((ex) => ex && typeof ex.name === "string" && ex.name.trim())
          .map((ex) => ({
            name: ex.name.trim(),
            sets:
              ex.sets !== undefined && ex.sets !== null && Number(ex.sets) > 0
                ? Number(ex.sets)
                : null,
            reps: typeof ex.reps === "string" ? ex.reps.trim() : "",
            load: typeof ex.load === "string" ? ex.load.trim() : "",
          }))
      : [];

    const muscleGroups = Array.isArray(body.muscleGroups)
      ? Array.from(
          new Set(
            body.muscleGroups
              .filter((m): m is string => typeof m === "string" && m.trim() !== "")
              .map((m) => m.trim())
          )
        )
      : [];

    await connectToDatabase();

    const log = await GymLog.findOneAndUpdate(
      { date: body.date },
      {
        $set: {
          date: body.date,
          status,
          weight: parsedWeight,
          unit: body.unit === "lbs" ? "lbs" : "kg",
          muscleGroups: status === "missed" ? [] : muscleGroups,
          workoutType:
            typeof body.workoutType === "string" ? body.workoutType.trim() : "",
          summary: typeof body.summary === "string" ? body.summary.trim() : "",
          exercises,
          durationMinutes: parsedDuration,
        },
      },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    return dbErrorResponse(error);
  }
}
