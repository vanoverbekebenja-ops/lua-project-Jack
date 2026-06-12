import { NextResponse } from "next/server";

export async function POST() {
  try {
    // In production this would trigger a BullMQ job
    // For now return a stub response
    return NextResponse.json({ ok: true, message: "HubSpot sync queued" });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
