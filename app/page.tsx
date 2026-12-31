"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Tabletop from "@/components/Tabletop";
import { ROLE_DESCRIPTIONS, SAMPLE_SCENE } from "@/lib/scene";
import { simulate } from "@/lib/simulation";
import type {
  CompileAnalysis,
  RainLevel,
  SceneState,
} from "@/lib/types";

const RAIN_OPTIONS: Array<{ value: RainLevel; label: string }> = [
  { value: "normal", label: "Normal rain" },
  { value: "heavy", label: "Heavy rain" },
  { value: "extreme", label: "Extreme rain" },
];

export default function Home() {
  const [scene, setScene] = useState<SceneState>(SAMPLE_SCENE);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<CompileAnalysis | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [instruction, setInstruction] = useState("");
  const compileTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const result = useMemo(() => simulate(scene), [scene]);

  const compile = useCallback(async (nextScene: SceneState, text: string) => {
    setCompiling(true);
    try {
      const response = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene: nextScene, instruction: text }),
      });
      if (response.ok) {
        setAnalysis((await response.json()) as CompileAnalysis);
      }
    } catch {
      // Keep the previous analysis; the simulation itself never depends on it.
    } finally {
      setCompiling(false);
    }
  }, []);

  useEffect(() => {
    if (compileTimer.current) clearTimeout(compileTimer.current);
    compileTimer.current = setTimeout(() => {
      void compile(scene, instruction);
    }, 650);
    return () => {
      if (compileTimer.current) clearTimeout(compileTimer.current);
    };
  }, [scene, instruction, compile]);

  const moveObject = useCallback((id: string, x: number, y: number) => {
    setScene((current) => ({
      ...current,
      objects: current.objects.map((object) =>
        object.id === id ? { ...object, x, y } : object,
      ),
    }));
  }, []);

  const setRain = (rain: RainLevel) =>
    setScene((current) => ({ ...current, branch: { ...current.branch, rain } }));

  const toggleDam = () =>
    setScene((current) => ({
      ...current,
      branch: { ...current.branch, damOpen: !current.branch.damOpen },
    }));

  const resetScene = () => {
    setScene(SAMPLE_SCENE);
    setInstruction("");
  };

  const floodedPercent = Math.round(result.floodedShare * 100);

  return (
    <main className="page">
      <header className="masthead">
        <p className="eyebrow">Google DeepMind · Gemini API Hackathon</p>
        <h1>What If Table</h1>
        <p className="lede">
          Turn any table into a living simulator. Place everyday objects, tell
          Gemini what they represent, move them, and watch the future change.
        </p>
      </header>

      <section className="stage">
        <Tabletop
          objects={scene.objects}
          result={result}
          cameraOn={cameraOn}
          onMove={moveObject}
          onCameraError={(message) => {
            setCameraError(message);
            setCameraOn(false);
          }}
        />

        <aside className="panel">
          <div className="panel-block">
            <h2>Future branch</h2>
            <div className="segmented" role="group" aria-label="Rain level">
              {RAIN_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={scene.branch.rain === option.value ? "active" : ""}
                  onClick={() => setRain(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" className="dam-toggle" onClick={toggleDam}>
              Dam is {scene.branch.damOpen ? "open" : "closed"}
              <span>{scene.branch.damOpen ? "Tap to close" : "Tap to open"}</span>
            </button>
            <div className="row-actions">
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setCameraError(null);
                  setCameraOn((on) => !on);
                }}
              >
                {cameraOn ? "Use sample table" : "Use my camera"}
              </button>
              <button type="button" className="ghost" onClick={resetScene}>
                Reset table
              </button>
            </div>
            {cameraError && <p className="notice">{cameraError}</p>}
          </div>

          <div className="panel-block impact">
            <h2>Impact</h2>
            <dl>
              <div>
                <dt>Homes flooded</dt>
                <dd>
                  {result.homesFlooded}
                  <span> / {result.homesTotal}</span>
                </dd>
              </div>
              <div>
                <dt>School</dt>
                <dd className={result.schoolFlooded ? "danger" : "safe"}>
                  {result.schoolFlooded ? "Cut off" : "Dry"}
                </dd>
              </div>
              <div>
                <dt>Table under water</dt>
                <dd>
                  {floodedPercent}
                  <span>%</span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="panel-block compile">
            <h2>
              Compiler reading
              <span className={`source source-${analysis?.source ?? "pending"}`}>
                {compiling
                  ? "compiling…"
                  : analysis?.source === "gemini"
                    ? `Gemini · ${analysis.model ?? "API"}`
                    : analysis
                      ? "local fallback"
                      : "waiting"}
              </span>
            </h2>
            {analysis ? (
              <>
                <p className="summary">{analysis.summary}</p>
                <ul>
                  {analysis.tradeoffs.map((tradeoff) => (
                    <li key={tradeoff}>{tradeoff}</li>
                  ))}
                </ul>
                <p className="recommendation">{analysis.recommendation}</p>
                {analysis.source === "local-fallback" && (
                  <p className="notice">
                    No Gemini API key is configured on this deployment, so this
                    reading comes from the built-in local analyzer. Set
                    GEMINI_API_KEY to compile with Gemini at runtime.
                  </p>
                )}
              </>
            ) : (
              <p className="summary">Compiling the first reading of this table…</p>
            )}
            <label className="instruction">
              <span>Tell the compiler what to watch</span>
              <input
                value={instruction}
                onChange={(event) => setInstruction(event.target.value)}
                placeholder="e.g. Protect the school first"
              />
            </label>
          </div>

          <div className="panel-block legend">
            <h2>Roles on the table</h2>
            <ul>
              {(Object.keys(ROLE_DESCRIPTIONS) as Array<keyof typeof ROLE_DESCRIPTIONS>).map(
                (role) => (
                  <li key={role}>
                    <strong>{role}</strong>
                    <span>{ROLE_DESCRIPTIONS[role]}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </aside>
      </section>

      <footer className="footer">
        <p>
          Phase 1 prototype: sample table, draggable role tokens, watershed
          flood simulation, future branches, and a Gemini compile route with a
          labeled local fallback. Camera object recognition and voice role
          assignment are the next phase.
        </p>
        <p className="footer-note">
          An exploration tool for community planning conversations, not an
          official flood prediction.
        </p>
      </footer>
    </main>
  );
}
