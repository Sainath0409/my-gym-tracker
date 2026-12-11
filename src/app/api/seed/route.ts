import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { GymLog } from "@/models/GymLog";
import { GymMeta } from "@/models/GymMeta";
import { USER_REAL_GYM_LOGS } from "@/lib/real-gym-data";
import { ensureSundayRestDays } from "@/lib/sunday-sync";

export async function POST() {
  try {
    await connectToDatabase();

    // Remove any previous sample/custom data and store ONLY the user's real dataset
    await GymLog.deleteMany({});
    const inserted = await GymLog.insertMany(USER_REAL_GYM_LOGS);
    await ensureSundayRestDays(true);

    await GymMeta.findOneAndUpdate(
      { key: "realDatasetSeededV1" },
      { $set: { key: "realDatasetSeededV1", value: true } },
      { upsert: true }
    );

    return NextResponse.json({
      seeded: true,
      insertedCount: inserted.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to import your real gym logs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
