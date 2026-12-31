import { NextResponse } from "next/server";
import { localAnalysis } from "@/lib/analysis";
import { simulate } from "@/lib/simulation";
import type { CompileAnalysis, SceneState } from "@/lib/types";

export const runtime = "nodejs";

interface CompileRequest {
  scene: SceneState;
  instruction?: string;
}

const DEFAULT_MODEL = "gemini-2.5-flash";

function buildPrompt(scene: SceneState, instruction: string): string {
  const result = simulate(scene);
  const objects = scene.objects
    .map(
      (object) =>
        `- ${object.label} (${object.role}, stand-in: ${object.standIn}) at ` +
        `x=${object.x.toFixed(2)}, y=${object.y.toFixed(2)}`,
    )
    .join("\n");

  return [
    "You are the reasoning core of What If Table, a tangible flood-planning simulator.",
    "A community placed everyday objects on a table and assigned them roles. A watershed simulation already ran; interpret it for non-experts.",
    "",
    "Scene objects:",
    objects,
    "",
    `Future branch: rain=${scene.branch.rain}, damOpen=${scene.branch.damOpen}.`,
    `Simulation outcome: ${result.homesFlooded}/${result.homesTotal} homes flooded, ` +
      `school flooded=${result.schoolFlooded}, flooded table share=` +
      `${Math.round(result.floodedShare * 100)}%.`,
    instruction ? `User instruction: ${instruction}` : "",
    "",
    "Reply with strict JSON only, no markdown fences:",
    '{"summary": "2-3 plain sentences", "tradeoffs": ["3 short trade-off statements"], "recommendation": "one concrete next move to try on the table"}',
  ]
    .filter(Boolean)
    .join("\n");
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
): Promise<CompileAnalysis | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    },
  );

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  try {
    const parsed = JSON.parse(text) as {
      summary?: string;
      tradeoffs?: string[];
      recommendation?: string;
    };
    if (!parsed.summary || !parsed.recommendation) return null;
    return {
      summary: parsed.summary,
      tradeoffs: Array.isArray(parsed.tradeoffs) ? parsed.tradeoffs.slice(0, 4) : [],
      recommendation: parsed.recommendation,
      source: "gemini",
      model,
    };
  } catch {
    return null;
  }
}

/**
 * POST /api/compile
 *
 * Runtime Gemini integration point. With GEMINI_API_KEY set, the scene and
 * simulation outcome are sent to the Gemini API and its structured analysis
 * is returned. Without a key (or on any Gemini failure) a deterministic
 * local analysis is returned and labeled source="local-fallback".
 */
export async function POST(request: Request) {
  let body: CompileRequest;
  try {
    body = (await request.json()) as CompileRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const scene = body.scene;
  if (!scene || !Array.isArray(scene.objects) || !scene.branch) {
    return NextResponse.json({ error: "Missing scene." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
    try {
      const analysis = await callGemini(
        apiKey,
        model,
        buildPrompt(scene, body.instruction?.trim() ?? ""),
      );
      if (analysis) return NextResponse.json(analysis);
    } catch {
      // Fall through to the labeled local analysis below.
    }
  }

  return NextResponse.json(localAnalysis(scene, simulate(scene)));
}
