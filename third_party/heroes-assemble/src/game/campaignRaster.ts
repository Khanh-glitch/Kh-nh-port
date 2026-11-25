// Tower is the visual reference, but the Classic renderer previously computed
// an integer pixel scale from the viewport. At 720p that means a 360p scene;
// at 900p it drops to 300p. Keep that old raster as a floor, never a ceiling.
export const CAMPAIGN_NATIVE = 520;
export const CAMPAIGN_FLOOR = 360;
export function classicRasterHeight(height: number) {
  return Math.max(1, Math.floor(height / Math.max(2, Math.round(height / 300))));
}
export function campaignRasterHeight(height: number, budget: number) {
  return Math.max(classicRasterHeight(height), Math.min(height, Math.max(CAMPAIGN_FLOOR, budget)));
}
