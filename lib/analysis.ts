import type { CompileAnalysis, SceneState, SimulationResult } from "./types";

/**
 * Deterministic local analysis used when no Gemini API key is configured or
 * the Gemini request fails. It is always labeled as a fallback in the UI so
 * judges can tell exactly which path produced the text.
 */
export function localAnalysis(
  scene: SceneState,
  result: SimulationResult,
): CompileAnalysis {
  const rainLabel =
    scene.branch.rain === "normal"
      ? "normal rain"
      : scene.branch.rain === "heavy"
        ? "heavy rain"
        : "extreme rain";
  const damLabel = scene.branch.damOpen ? "dam open" : "dam closed";
  const floodedPercent = Math.round(result.floodedShare * 100);

  const summary =
    `Under ${rainLabel} with the ${damLabel}, water covers about ` +
    `${floodedPercent}% of the table. ${result.homesFlooded} of ` +
    `${result.homesTotal} homes are flooded, and the school is ` +
    `${result.schoolFlooded ? "cut off by water" : "still dry and reachable"}.`;

  const tradeoffs: string[] = [];
  if (result.homesFlooded === 0) {
    tradeoffs.push("Every home stays dry in this branch. The current dam position is doing its job.");
  } else if (result.homesFlooded === result.homesTotal) {
    tradeoffs.push("Every home floods in this branch. Moving the dam or opening it earlier is worth testing.");
  } else {
    tradeoffs.push(
      `The dam protects ${result.homesTotal - result.homesFlooded} homes but leaves ` +
        `${result.homesFlooded} exposed. Protection here is a trade-off, not a free win.`,
    );
  }
  tradeoffs.push(
    scene.branch.damOpen
      ? "An open dam lowers the wall to a spillway: less pressure upstream, more water downstream."
      : "A closed dam holds water back, but extreme rain can overtop it and flood everything at once.",
  );
  tradeoffs.push(
    result.schoolFlooded
      ? "The evacuation point floods, which breaks the emergency plan even if homes survive."
      : "The school stays dry, so the evacuation route remains usable in this branch.",
  );

  const recommendation = result.schoolFlooded
    ? "Move the dam toward the river or shift it to shield the school first, then re-run this branch."
    : result.homesFlooded > 0
      ? "Try sliding the dam a little toward the flooded homes, or compare the dam-open branch before deciding."
      : "This branch holds. Stress-test it with extreme rain before trusting the layout.";

  return { summary, tradeoffs, recommendation, source: "local-fallback" };
}
