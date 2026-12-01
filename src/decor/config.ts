export const DECOR_CONFIG = {
  defaultFootprint: { width: 1, height: 1 },
  benchFootprint: { width: 2, height: 1 },
  maxPieces: 500,
  historySize: 50,
  maxSignpostLabelLength: 24,
  saveDebounceMs: 300,
  placementPopMs: 120,
  artPixelGridSize: 8,
  waterFrameCount: 2,
  waterFrameDurationMs: 700,
} as const;
