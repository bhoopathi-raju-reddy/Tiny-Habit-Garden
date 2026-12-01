import type { DecorTile } from "./shapes";

export function interpolatePaintTiles(
  start: DecorTile,
  end: DecorTile,
): DecorTile[] {
  let x = start.x;
  let y = start.y;
  const tiles: DecorTile[] = [{ x, y }];
  const totalSteps = Math.abs(end.x - start.x) + Math.abs(end.y - start.y);

  while (x !== end.x || y !== end.y) {
    const remainingX = Math.abs(end.x - x);
    const remainingY = Math.abs(end.y - y);
    if (remainingX >= remainingY && remainingX > 0) {
      x += Math.sign(end.x - x);
    } else {
      y += Math.sign(end.y - y);
    }
    tiles.push({ x, y });
  }

  return tiles.slice(0, totalSteps + 1);
}
