import type { SceneState, TableObject } from "./types";

export const SAMPLE_OBJECTS: TableObject[] = [
  { id: "river", role: "river", label: "River", x: 0.07, y: 0.52, radius: 0.09, standIn: "blue cloth" },
  { id: "dam", role: "dam", label: "Dam", x: 0.3, y: 0.52, radius: 0.11, standIn: "spoon" },
  { id: "home-1", role: "home", label: "Home 1", x: 0.46, y: 0.3, radius: 0.035, standIn: "coin" },
  { id: "home-2", role: "home", label: "Home 2", x: 0.52, y: 0.48, radius: 0.035, standIn: "coin" },
  { id: "home-3", role: "home", label: "Home 3", x: 0.48, y: 0.66, radius: 0.035, standIn: "coin" },
  { id: "home-4", role: "home", label: "Home 4", x: 0.66, y: 0.38, radius: 0.035, standIn: "coin" },
  { id: "home-5", role: "home", label: "Home 5", x: 0.7, y: 0.6, radius: 0.035, standIn: "coin" },
  { id: "school", role: "school", label: "School", x: 0.84, y: 0.5, radius: 0.05, standIn: "book" },
];

export const SAMPLE_SCENE: SceneState = {
  objects: SAMPLE_OBJECTS,
  branch: { rain: "heavy", damOpen: false },
};

export const ROLE_DESCRIPTIONS: Record<TableObject["role"], string> = {
  river: "Water source. Flooding spreads from here.",
  dam: "Barrier. Drag it to change where the water goes.",
  home: "A household. Keep it dry if you can.",
  school: "Evacuation point. It must stay reachable.",
};
