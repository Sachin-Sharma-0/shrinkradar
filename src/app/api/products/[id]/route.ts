import { NextResponse } from "next/server";
import { getProductById, getSnapshotsForProduct, getBaselineSnapshot, getLatestSnapshot } from "@/lib/db";
import { computeDrift } from "@/lib/drift";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id } = await params;

    const product = getProductById(id);
    if (!product) {
      return NextResponse.json(
        { ok: false, error: "Product not found" },
        { status: 404 }
      );
    }
    
    const history = getSnapshotsForProduct(id);
    const baseline = getBaselineSnapshot(id);
    const current = getLatestSnapshot(id);
    
    let drift = null;
    if (baseline && current) {
      drift = computeDrift(baseline, current);
    }

    return NextResponse.json({
      ok: true,
      data: {
        product,
        baseline,
        current,
        drift,
        history,
      }
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
