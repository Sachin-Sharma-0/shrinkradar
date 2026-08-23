import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export const dynamic = "force-dynamic";

// NOTE: This route assumes a Node.js server runtime capable of spawning child processes.
// It will not work in edge/serverless runtimes. This is acceptable for local/demo use.

interface ApproveRequest {
  collectorId: string;
  url: string;
}

interface ApproveResponse {
  ok: boolean;
  result?: unknown;
  error?: string;
}

export async function POST(req: Request): Promise<NextResponse<ApproveResponse>> {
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

    const body: ApproveRequest = await req.json();
    const { collectorId, url } = body;

    if (!collectorId || !url) {
      return NextResponse.json(
        { ok: false, error: "Missing required fields: collectorId, url" },
        { status: 400 }
      );
    }

    // Execute the bdata scraper approve command
    const command = `bdata scraper approve ${collectorId} --url ${url}`;
    const { stdout, stderr } = await execAsync(command);

    if (stderr && !stdout) {
      return NextResponse.json(
        { ok: false, error: `Approve command failed: ${stderr}` },
        { status: 500 }
      );
    }

    // Parse the output
    let result;
    try {
      result = JSON.parse(stdout);
    } catch {
      // If output is not JSON, return it as-is
      result = { rawOutput: stdout };
    }

    return NextResponse.json({
      ok: true,
      result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error during approve operation",
      },
      { status: 500 }
    );
  }
}