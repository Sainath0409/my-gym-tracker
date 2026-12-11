import { GymLog } from "@/models/GymLog";
import { GymMeta } from "@/models/GymMeta";
import { addDays, getTodayDateString, isSundayDate } from "@/lib/gym-utils";

const START_TRACKING_DATE = "2026-09-15";

export function getSundaysInRange(fromDate: string, toDate: string): string[] {
  const sundays: string[] = [];
  let cursor = fromDate;
  while (cursor <= toDate) {
    if (isSundayDate(cursor)) {
      sundays.push(cursor);
    }
    cursor = addDays(cursor, 1);
  }
  return sundays;
}

/**
 * Ensures every Sunday from gym start (2026-09-15) up to today exists in MongoDB
 * as a Rest Day (`status: "rest"`), without overwriting any existing entries.
 */
export async function ensureSundayRestDays(force = false): Promise<void> {
  const today = getTodayDateString();
  const sundays = getSundaysInRange(START_TRACKING_DATE, today);
  if (sundays.length === 0) return;

  const latestSunday = sundays[sundays.length - 1];
  const metaKey = `sundayRestSynced:${latestSunday}`;

  if (!force) {
    const alreadySynced = await GymMeta.findOne({ key: metaKey }).lean();
    if (alreadySynced) return;
  }

  await GymLog.bulkWrite(
    sundays.map((sundayDate) => ({
      updateOne: {
        filter: { date: sundayDate },
        update: {
          $setOnInsert: {
            date: sundayDate,
            status: "rest",
            weight: null,
            unit: "kg",
            muscleGroups: [],
            workoutType: "Sunday Rest",
            summary: "Weekly holiday (Sunday rest day).",
            exercises: [],
            durationMinutes: null,
          },
        },
        upsert: true,
      },
    }))
  );

  await GymMeta.findOneAndUpdate(
    { key: metaKey },
    { $set: { key: metaKey, value: true } },
    { upsert: true }
  );
}
