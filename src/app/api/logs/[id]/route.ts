import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { GymLog } from "@/models/GymLog";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectToDatabase();

    const log = mongoose.Types.ObjectId.isValid(id)
      ? await GymLog.findById(id).lean()
      : await GymLog.findOne({ date: id }).lean();

    if (!log) {
      return NextResponse.json({ error: "Log not found." }, { status: 404 });
    }

    return NextResponse.json({ log });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load gym log.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectToDatabase();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid log ID." }, { status: 400 });
    }

    const deleted = await GymLog.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Log not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete gym log.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
