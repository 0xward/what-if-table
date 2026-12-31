export type ObjectRole = "river" | "dam" | "school" | "home";

export interface TableObject {
  id: string;
  role: ObjectRole;
  label: string;
  /** Center position in table coordinates, each axis in [0, 1]. */
  x: number;
  y: number;
  /** Footprint radius in table coordinates. */
  radius: number;
  /** Physical stand-in shown on the table, e.g. "spoon". */
  standIn: string;
}

export type RainLevel = "normal" | "heavy" | "extreme";

export interface FutureBranch {
  rain: RainLevel;
  damOpen: boolean;
}

export interface SceneState {
  objects: TableObject[];
  branch: FutureBranch;
}

export interface ObjectImpact {
  objectId: string;
  flooded: boolean;
  waterDepth: number;
}

export interface SimulationResult {
  cols: number;
  rows: number;
  /** Flooded depth per cell, row-major. Zero means dry. */
  depth: Float32Array;
  waterLevel: number;
  floodedCells: number;
  totalCells: number;
  impacts: ObjectImpact[];
  homesFlooded: number;
  homesTotal: number;
  schoolFlooded: boolean;
  /** Share of the table under water, in [0, 1]. */
  floodedShare: number;
}

export interface CompileAnalysis {
  summary: string;
  tradeoffs: string[];
  recommendation: string;
  source: "gemini" | "local-fallback";
  model?: string;
}
