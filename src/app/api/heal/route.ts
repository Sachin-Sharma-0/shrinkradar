import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export const dynamic = "force-dynamic";

// NOTE: This route assumes a Node.js server runtime capable of spawning child processes.
// It will not work in edge/serverless runtimes. This is acceptable for local/demo use.

interface HealRequest {
  collectorId: string;
  url: string;
  description: string;
}

interface HealResponse {
  ok: boolean;
  previewResult?: unknown;
  error?: string;
}

export async function POST(req: Request): Promise<NextResponse<HealResponse>> {
  try {
    // Security check - same as /api/refresh
    const authHeader = req.headers.get("authorization");
    const expectedSecret = process.env.BRIGHTDATA_API_KEY;
    
    if (!expectedSecret) {
      return NextResponse.json(
        { ok: false, error: "Server missing BRIGHTDATA_API_KEY configuration." },
        { status: 500 }
      );
    }
    
    if (authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body: HealRequest = await req.json();
    const { collectorId, url, description } = body;

    if (!collectorId || !url || !description) {
      return NextResponse.json(
        { ok: false, error: "Missing required fields: collectorId, url, description" },
        { status: 400 }
      );
    }

    // Execute the bdata scraper heal command
    const command = `bdata scraper heal ${collectorId} "${description}" --url ${url}`;
    const { stdout, stderr } = await execAsync(command);

    if (stderr && !stdout) {
      return NextResponse.json(
        { ok: false, error: `Heal command failed: ${stderr}` },
        { status: 500 }
      );
    }

    // Parse the output to extract preview_result
    // The bdata CLI typically returns JSON or structured output
    let previewResult;
    try {
      previewResult = JSON.parse(stdout);
    } catch {
      // If output is not JSON, return it as-is
      previewResult = { rawOutput: stdout };
    }

    return NextResponse.json({
      ok: true,
      previewResult,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error during heal operation",
      },
      { status: 500 }
    );
  }
}