import { NextResponse } from "next/server";
import { computeBrandShrinkScores } from "@/lib/drift";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  console.log(`[leaderboard] Starting leaderboard API call`);
  
  try {
    const scores = computeBrandShrinkScores();
    console.log(`[leaderboard] Computed ${scores.length} brand shrink scores`);
    
    // Log each brand's score for debugging
    scores.forEach((score, index) => {
      console.log(`[leaderboard] Brand ${index + 1}: ${score.brand}, shrinkScore: ${score.shrinkScore}, productCount: ${score.productCount}`);
    });
    
    // Sort worst offenders first (largest positive shrink score first)
    // The computeBrandShrinkScores function already sorts them, but let's 
    // guarantee the order: highest positive drift -> lower -> null
    // It's already done in drift.ts: "return bScore - aScore;"
    
    console.log(`[leaderboard] Returning ${scores.length} brand scores to frontend`);
    
    return NextResponse.json({
      ok: true,
      data: scores,
    });
  } catch (error) {
    console.error(`[leaderboard] Error computing brand shrink scores:`, error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
