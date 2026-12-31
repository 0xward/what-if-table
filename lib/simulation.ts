import type {
  ObjectImpact,
  RainLevel,
  SceneState,
  SimulationResult,
  TableObject,
} from "./types";

export const GRID_COLS = 72;
export const GRID_ROWS = 48;

const RAIN_WATER_LEVEL: Record<RainLevel, number> = {
  normal: 0.34,
  heavy: 0.46,
  extreme: 0.58,
};

/**
 * Deterministic terrain for the sample table. Elevation rises away from the
 * left edge with gentle noise, so the flood behaves like a shallow valley.
 * Values are roughly in [0, 1].
 */
function buildTerrain(cols: number, rows: number): Float32Array {
  const elevation = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const u = col / (cols - 1);
      const v = row / (rows - 1);
      const valley = 1.6 * (v - 0.52) ** 2;
      const ridge = (center: number) =>
        0.2 * Math.exp(-(((v - center) / 0.055) ** 2));
      const levees = ridge(0.22) + ridge(0.78);
      const noise =
        0.02 * Math.sin(col * 0.55 + row * 0.31) +
        0.014 * Math.cos(row * 0.83 - col * 0.17);
      elevation[row * cols + col] = 0.05 + 0.62 * u + valley + levees + noise;
    }
  }
  return elevation;
}

const TERRAIN = buildTerrain(GRID_COLS, GRID_ROWS);

function cellIndex(col: number, row: number): number {
  return row * GRID_COLS + col;
}

function toCell(object: TableObject): { col: number; row: number } {
  return {
    col: Math.min(GRID_COLS - 1, Math.max(0, Math.round(object.x * (GRID_COLS - 1)))),
    row: Math.min(GRID_ROWS - 1, Math.max(0, Math.round(object.y * (GRID_ROWS - 1)))),
  };
}

/**
 * Elevation field with the dam raised as a barrier wall. The dam is a
 * vertical segment centred on the dam object; opening it lowers the wall to
 * a controlled spillway instead of removing it.
 */
function buildElevation(scene: SceneState): Float32Array {
  const elevation = new Float32Array(TERRAIN);
  const dam = scene.objects.find((object) => object.role === "dam");
  if (!dam) return elevation;

  const { col, row } = toCell(dam);
  const halfLength = Math.round(dam.radius * GRID_ROWS * 2.3);
  const wallHeight = scene.branch.damOpen ? 0.42 : 0.95;

  for (let r = row - halfLength; r <= row + halfLength; r += 1) {
    if (r < 0 || r >= GRID_ROWS) continue;
    for (let c = col - 1; c <= col + 1; c += 1) {
      if (c < 0 || c >= GRID_COLS) continue;
      const index = cellIndex(c, r);
      elevation[index] = Math.max(elevation[index], wallHeight);
    }
  }
  return elevation;
}

/**
 * Priority flood fill. For every cell we compute the lowest "spill
 * elevation" at which water from the river can reach it: the minimum, over
 * all paths, of the highest elevation along the path. A cell is flooded when
 * its spill elevation is at or below the current water level. This is the
 * classic watershed model and runs in milliseconds on this grid.
 */
function computeSpill(elevation: Float32Array, sources: number[]): Float32Array {
  const spill = new Float32Array(GRID_COLS * GRID_ROWS).fill(Infinity);
  const heap: Array<[number, number]> = [];

  const push = (cost: number, index: number) => {
    heap.push([cost, index]);
    let child = heap.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (heap[parent][0] <= heap[child][0]) break;
      [heap[parent], heap[child]] = [heap[child], heap[parent]];
      child = parent;
    }
  };

  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop() as [number, number];
    if (heap.length > 0) {
      heap[0] = last;
      let parent = 0;
      for (;;) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < heap.length && heap[left][0] < heap[smallest][0]) smallest = left;
        if (right < heap.length && heap[right][0] < heap[smallest][0]) smallest = right;
        if (smallest === parent) break;
        [heap[parent], heap[smallest]] = [heap[smallest], heap[parent]];
        parent = smallest;
      }
    }
    return top;
  };

  for (const source of sources) {
    spill[source] = elevation[source];
    push(elevation[source], source);
  }

  const neighbours: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (heap.length > 0) {
    const [cost, index] = pop();
    if (cost > spill[index]) continue;
    const col = index % GRID_COLS;
    const row = Math.floor(index / GRID_COLS);
    for (const [dc, dr] of neighbours) {
      const nextCol = col + dc;
      const nextRow = row + dr;
      if (nextCol < 0 || nextCol >= GRID_COLS || nextRow < 0 || nextRow >= GRID_ROWS) {
        continue;
      }
      const next = cellIndex(nextCol, nextRow);
      const nextCost = Math.max(cost, elevation[next]);
      if (nextCost < spill[next]) {
        spill[next] = nextCost;
        push(nextCost, next);
      }
    }
  }

  return spill;
}

function riverSources(scene: SceneState): number[] {
  const river = scene.objects.find((object) => object.role === "river");
  if (!river) return [];
  const { col, row } = toCell(river);
  const halfLength = Math.round(river.radius * GRID_ROWS * 2.2);
  const sources: number[] = [];
  for (let r = row - halfLength; r <= row + halfLength; r += 1) {
    if (r < 0 || r >= GRID_ROWS) continue;
    for (let c = Math.max(0, col - 2); c <= col; c += 1) {
      sources.push(cellIndex(c, r));
    }
  }
  return sources;
}

export function simulate(scene: SceneState): SimulationResult {
  const elevation = buildElevation(scene);
  const spill = computeSpill(elevation, riverSources(scene));
  const waterLevel = RAIN_WATER_LEVEL[scene.branch.rain];

  const depth = new Float32Array(GRID_COLS * GRID_ROWS);
  let floodedCells = 0;
  for (let index = 0; index < depth.length; index += 1) {
    if (spill[index] <= waterLevel) {
      depth[index] = Math.max(0.02, waterLevel - elevation[index]);
      floodedCells += 1;
    }
  }

  const impacts: ObjectImpact[] = scene.objects.map((object) => {
    const { col, row } = toCell(object);
    const reach = Math.max(1, Math.round(object.radius * GRID_COLS));
    let maxDepth = 0;
    for (let r = row - reach; r <= row + reach; r += 1) {
      for (let c = col - reach; c <= col + reach; c += 1) {
        if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) continue;
        maxDepth = Math.max(maxDepth, depth[cellIndex(c, r)]);
      }
    }
    return { objectId: object.id, flooded: maxDepth > 0, waterDepth: maxDepth };
  });

  const homes = scene.objects.filter((object) => object.role === "home");
  const school = scene.objects.find((object) => object.role === "school");
  const impactById = new Map(impacts.map((impact) => [impact.objectId, impact]));

  return {
    cols: GRID_COLS,
    rows: GRID_ROWS,
    depth,
    waterLevel,
    floodedCells,
    totalCells: GRID_COLS * GRID_ROWS,
    impacts,
    homesFlooded: homes.filter((home) => impactById.get(home.id)?.flooded).length,
    homesTotal: homes.length,
    schoolFlooded: school ? Boolean(impactById.get(school.id)?.flooded) : false,
    floodedShare: floodedCells / (GRID_COLS * GRID_ROWS),
  };
}
