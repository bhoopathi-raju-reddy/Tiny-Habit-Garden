import { describe, expect, it } from "vitest";
import type { GardenMapLayout, GardenMapTileRole } from "../gardenMap/layout";
import {
  getDecorationStorageKey,
  parseDecorations,
  readDecorations,
  writeDecorations,
} from "./storage";
import type { PlacedPiece } from "./placement";

function makeLayout(): GardenMapLayout {
  const widthTiles = 8;
  const heightTiles = 8;
  const buildable = Array.from({ length: heightTiles }, () =>
    Array.from({ length: widthTiles }, () => true),
  );
  const tileRoles: GardenMapTileRole[][] = Array.from(
    { length: heightTiles },
    () => Array.from({ length: widthTiles }, () => "path"),
  );
  buildable[3]![3] = false;
  tileRoles[3]![3] = "soil";
  return {
    widthTiles,
    heightTiles,
    rows: [],
    plots: [],
    decorLanes: [],
    tileRoles,
    buildable,
  };
}

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

describe("decoration storage", () => {
  it("uses separate guest and encoded per-account keys", () => {
    expect(getDecorationStorageKey()).toBe(
      "tiny-habit-garden:decorations:v1:guest",
    );
    expect(getDecorationStorageKey("person@example.com")).toBe(
      "tiny-habit-garden:decorations:v1:account:person%40example.com",
    );
  });

  it("round-trips decoration geometry and a plain-text signpost label", () => {
    const storage = memoryStorage();
    const key = getDecorationStorageKey();
    const pieces: PlacedPiece[] = [
      { id: "stone-id", pieceId: "stone", x: 1, y: 1 },
      {
        id: "sign-id",
        pieceId: "signpost",
        x: 2,
        y: 1,
        label: "<b>Quiet corner</b>",
      },
    ];

    expect(writeDecorations(key, pieces, storage)).toBeNull();
    expect(readDecorations(key, storage, makeLayout())).toEqual({
      ok: true,
      pieces,
    });
  });

  it("preserves unreadable or incompatible saved data without replacing it", () => {
    const storage = memoryStorage();
    const key = getDecorationStorageKey();
    storage.setItem(key, "{bad json");

    const result = readDecorations(key, storage, makeLayout());
    expect(result).toMatchObject({ ok: false });
    expect(storage.getItem(key)).toBe("{bad json");
    expect(parseDecorations('{"version":99,"pieces":[]}')).toMatchObject({
      ok: false,
      message: expect.stringContaining("unsupported format"),
    });
  });

  it("rejects collisions and tiles outside the buildable mask", () => {
    const layout = makeLayout();
    const collision = [
      { id: "one", pieceId: "bench", x: 1, y: 1 },
      { id: "two", pieceId: "stone", x: 2, y: 1 },
    ];
    expect(
      parseDecorations(JSON.stringify({ version: 1, pieces: collision }), layout),
    ).toMatchObject({ ok: false });

    const nonBuildable = [
      { id: "bed", pieceId: "stone", x: 3, y: 3 },
    ];
    expect(
      parseDecorations(
        JSON.stringify({ version: 1, pieces: nonBuildable }),
        layout,
      ),
    ).toMatchObject({ ok: false });
  });

  it("reports storage access failures without pretending data was saved", () => {
    const unavailable = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };

    expect(readDecorations(getDecorationStorageKey(), unavailable)).toMatchObject({
      ok: false,
      message: "Decorations could not be opened from this browser.",
    });
    expect(
      writeDecorations(getDecorationStorageKey(), [], unavailable),
    ).toContain("could not be saved");
  });
});
