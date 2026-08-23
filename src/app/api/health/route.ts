import { NextResponse } from "next/server";
import { getCollectorId } from "@/lib/brightdata-env";
import { getCollectorHealth, getDataQualitySummary, getSnapshotCountForPlatform } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const d2cId = getCollectorId("d2c");
    const b2bId = getCollectorId("b2b");
    return NextResponse.json({
      ok: true,
      collectors: {
        d2c: getCollectorHealth("d2c", d2cId),
        b2b: getCollectorHealth("b2b", b2bId),
      },
      dataQuality: getDataQualitySummary(),
      existingSnapshots: {
        d2c: getSnapshotCountForPlatform("d2c"),
        b2b: getSnapshotCountForPlatform("b2b"),
      },
      configured: true,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load collector status." },
      { status: 500 }
    );
  }
}
