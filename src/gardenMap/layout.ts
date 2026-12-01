import { GARDEN_RULES } from "../logic/constants.js";
import type { GardenHabit } from "../logic/types.js";
import {
  GARDEN_MAP_CONFIG,
  type GardenMapConfig,
  type GardenMapTier,
} from "./config.js";

export type GardenMapRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type GardenMapPlot = GardenMapRect & {
  tier: GardenMapTier;
  row: number;
  slot: number;
};

export type GardenMapRowBand = GardenMapRect & {
  tier: GardenMapTier;
  row: number;
  plotCount: number;
};

export type GardenMapTileRole = "grass" | "soil" | "path" | "border";

export type GardenMapLayout = {
  widthTiles: number;
  heightTiles: number;
  rows: GardenMapRowBand[];
  plots: GardenMapPlot[];
  decorLanes: GardenMapRect[];
  tileRoles: GardenMapTileRole[][];
  buildable: boolean[][];
};

export type GardenMapPlantAssignment = {
  habit: GardenHabit;
  plot: GardenMapPlot;
};

type RowSpec = {
  tier: GardenMapTier;
  row: number;
  firstSlot: number;
  plotCount: number;
  plotWidth: number;
  plotHeight: number;
};

function getRowSpecs(config: GardenMapConfig): RowSpec[] {
  return GARDEN_RULES.rows.flatMap((tierRule) => {
    const tier = tierRule.kind as GardenMapTier;
    const plotSize = config.plotSizes[tier];
    return tierRule.rowNumbers.map((row, rowIndex) => {
      const firstSlot = rowIndex * tierRule.slotsPerRow;
      return {
        tier,
        row,
        firstSlot,
        plotCount: Math.min(
          tierRule.slotsPerRow,
          tierRule.slotCount - firstSlot,
        ),
        plotWidth: plotSize.widthTiles,
        plotHeight: plotSize.heightTiles,
      };
    });
  });
}

function setRectRole(
  roles: GardenMapTileRole[][],
  rect: GardenMapRect,
  role: GardenMapTileRole,
): void {
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      roles[y]![x] = role;
    }
  }
}

function buildTileRoles(
  widthTiles: number,
  heightTiles: number,
  plots: GardenMapPlot[],
  decorLanes: GardenMapRect[],
  config: GardenMapConfig,
): GardenMapTileRole[][] {
  const roles = Array.from({ length: heightTiles }, () =>
    Array.from({ length: widthTiles }, () => "grass" as GardenMapTileRole),
  );
  for (const plot of plots) setRectRole(roles, plot, "soil");
  for (const lane of decorLanes) setRectRole(roles, lane, "path");

  const border = config.borderThicknessTiles;
  setRectRole(
    roles,
    { x: 0, y: 0, w: widthTiles, h: border },
    "border",
  );
  setRectRole(
    roles,
    { x: 0, y: heightTiles - border, w: widthTiles, h: border },
    "border",
  );
  setRectRole(
    roles,
    { x: 0, y: 0, w: border, h: heightTiles },
    "border",
  );
  setRectRole(
    roles,
    { x: widthTiles - border, y: 0, w: border, h: heightTiles },
    "border",
  );
  return roles;
}

function buildBuildableMask(
  widthTiles: number,
  heightTiles: number,
  plots: GardenMapPlot[],
  tileRoles: GardenMapTileRole[][],
): boolean[][] {
  const left = Math.min(...plots.map((plot) => plot.x));
  const top = Math.min(...plots.map((plot) => plot.y));
  const right = Math.max(...plots.map((plot) => plot.x + plot.w));
  const bottom = Math.max(...plots.map((plot) => plot.y + plot.h));

  return Array.from({ length: heightTiles }, (_, y) =>
    Array.from({ length: widthTiles }, (_, x) => {
      const role = tileRoles[y]![x]!;
      return role === "path" ||
        (role === "grass" &&
          (x < left || x >= right || y < top || y >= bottom));
    }),
  );
}

export function getMapLayout(
  config: GardenMapConfig = GARDEN_MAP_CONFIG,
): GardenMapLayout {
  const rowSpecs = getRowSpecs(config);
  const rowWidths = rowSpecs.map(
    (row) =>
      row.plotCount * row.plotWidth +
      Math.max(0, row.plotCount - 1) * config.plotGapTiles,
  );
  const bedWidthTiles = Math.max(...rowWidths);
  const edgeSpace =
    config.mapMarginTiles + config.borderThicknessTiles;
  const widthTiles = bedWidthTiles + edgeSpace * 2;
  const rows: GardenMapRowBand[] = [];
  const plots: GardenMapPlot[] = [];
  const decorLanes: GardenMapRect[] = [];
  let nextRowY = edgeSpace;

  rowSpecs.forEach((rowSpec, rowIndex) => {
    const rowWidth =
      rowSpec.plotCount * rowSpec.plotWidth +
      Math.max(0, rowSpec.plotCount - 1) * config.plotGapTiles;
    const rowX = edgeSpace + Math.floor((bedWidthTiles - rowWidth) / 2);
    rows.push({
      tier: rowSpec.tier,
      row: rowSpec.row,
      x: rowX,
      y: nextRowY,
      w: rowWidth,
      h: rowSpec.plotHeight,
      plotCount: rowSpec.plotCount,
    });

    for (let index = 0; index < rowSpec.plotCount; index += 1) {
      plots.push({
        tier: rowSpec.tier,
        row: rowSpec.row,
        slot: rowSpec.firstSlot + index,
        x: rowX + index * (rowSpec.plotWidth + config.plotGapTiles),
        y: nextRowY,
        w: rowSpec.plotWidth,
        h: rowSpec.plotHeight,
      });
    }

    nextRowY += rowSpec.plotHeight;
    if (rowIndex < rowSpecs.length - 1) {
      decorLanes.push({
        x: config.borderThicknessTiles,
        y: nextRowY,
        w: widthTiles - config.borderThicknessTiles * 2,
        h: config.pathLaneHeightTiles,
      });
      nextRowY += config.pathLaneHeightTiles;
    }
  });

  const heightTiles = nextRowY + edgeSpace;
  const tileRoles = buildTileRoles(
    widthTiles,
    heightTiles,
    plots,
    decorLanes,
    config,
  );
  return {
    widthTiles,
    heightTiles,
    rows,
    plots,
    decorLanes,
    tileRoles,
    buildable: buildBuildableMask(
      widthTiles,
      heightTiles,
      plots,
      tileRoles,
    ),
  };
}

export const DEFAULT_GARDEN_MAP_LAYOUT = getMapLayout();

export function getPlotForSlot(
  tier: GardenMapTier,
  slot: number,
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): GardenMapPlot | null {
  return (
    layout.plots.find((plot) => plot.tier === tier && plot.slot === slot) ??
    null
  );
}

export function getSlotAt(
  tx: number,
  ty: number,
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): GardenMapPlot | null {
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return null;
  const tileX = Math.floor(tx);
  const tileY = Math.floor(ty);
  return (
    layout.plots.find(
      (plot) =>
        tileX >= plot.x &&
        tileX < plot.x + plot.w &&
        tileY >= plot.y &&
        tileY < plot.y + plot.h,
    ) ?? null
  );
}

function getTierForHabit(habit: GardenHabit): GardenMapTier {
  return habit.kind === "savings" ? "savings" : habit.difficulty;
}

export function getHabitPlotAssignments(
  habits: GardenHabit[],
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): GardenMapPlantAssignment[] {
  const assignments: GardenMapPlantAssignment[] = [];
  const reserved = new Set<GardenMapPlot>();
  const unassigned: GardenHabit[] = [];

  for (const habit of habits) {
    if (habit.status !== "active") continue;
    const plot =
      habit.slotIndex === null
        ? null
        : getPlotForSlot(getTierForHabit(habit), habit.slotIndex, layout);
    if (plot && !reserved.has(plot)) {
      assignments.push({ habit, plot });
      reserved.add(plot);
    } else {
      unassigned.push(habit);
    }
  }

  unassigned.sort((left, right) => {
    const createdAtOrder = left.createdAt.localeCompare(right.createdAt);
    return createdAtOrder || left.id.localeCompare(right.id);
  });

  for (const habit of unassigned) {
    const tier = getTierForHabit(habit);
    const plot = layout.plots.find(
      (candidate) =>
        candidate.tier === tier && !reserved.has(candidate),
    );
    if (!plot) continue;
    assignments.push({ habit, plot });
    reserved.add(plot);
  }

  return assignments;
}
