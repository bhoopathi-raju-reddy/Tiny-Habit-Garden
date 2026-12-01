import { DECOR_CONFIG } from "./config";

export type DecorPieceId =
  | "stone-path"
  | "fence"
  | "hedge"
  | "stream"
  | "lantern"
  | "bench"
  | "bird-bath"
  | "stone"
  | "mushrooms"
  | "flower-pot"
  | "wind-chime"
  | "signpost";

export type DecorGroup =
  | "paths-water"
  | "fences-hedges"
  | "props";

export type DecorPieceKind = "connecting" | "prop";
export type DecorConnectionFamily = "path" | "fence" | "hedge" | "stream";

export type DecorCatalogPiece = {
  id: DecorPieceId;
  name: string;
  group: DecorGroup;
  kind: DecorPieceKind;
  footprint: Readonly<{ width: number; height: number }>;
  connectionFamily: DecorConnectionFamily | null;
  editableLabel?: boolean;
  /** Reserved for a later earning phase; unused while the economy is disabled. */
  cost: number | null;
  /** Reserved for a later milestone phase; unused while the economy is disabled. */
  unlockAtCheckIns: number | null;
};

export const DECOR_ECONOMY_ENABLED = false;

const oneTile = DECOR_CONFIG.defaultFootprint;
const noCost = { cost: null, unlockAtCheckIns: null } as const;

export const DECOR_CATALOG = [
  {
    id: "stone-path",
    name: "Stone path",
    group: "paths-water",
    kind: "connecting",
    connectionFamily: "path",
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "fence",
    name: "Fence",
    group: "fences-hedges",
    kind: "connecting",
    connectionFamily: "fence",
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "hedge",
    name: "Hedge",
    group: "fences-hedges",
    kind: "connecting",
    connectionFamily: "hedge",
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "stream",
    name: "Stream",
    group: "paths-water",
    kind: "connecting",
    connectionFamily: "stream",
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "lantern",
    name: "Lantern",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "bench",
    name: "Bench",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: DECOR_CONFIG.benchFootprint,
    ...noCost,
  },
  {
    id: "bird-bath",
    name: "Bird bath",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "stone",
    name: "Stone",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "mushrooms",
    name: "Mushrooms",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "flower-pot",
    name: "Flower pot",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "wind-chime",
    name: "Wind chime",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    ...noCost,
  },
  {
    id: "signpost",
    name: "Signpost",
    group: "props",
    kind: "prop",
    connectionFamily: null,
    footprint: oneTile,
    editableLabel: true,
    ...noCost,
  },
] as const satisfies readonly DecorCatalogPiece[];

const catalogById = new Map(
  DECOR_CATALOG.map((piece) => [piece.id, piece]),
);

export function getDecorPiece(
  pieceId: string,
): DecorCatalogPiece | undefined {
  return catalogById.get(pieceId as DecorPieceId);
}

export function isDecorPieceAvailable(piece: DecorCatalogPiece): boolean {
  return !DECOR_ECONOMY_ENABLED ||
    (piece.cost === 0 && piece.unlockAtCheckIns === 0);
}
