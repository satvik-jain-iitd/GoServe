// One rule for how far apart two points are, and for what counts as a point. Every app, the menu, the bill and the rider's page use this one (the server's distance_m is the same rule).
export type Point = { lat: number; lng: number };
const R = 6_371_000, rad = (d: number) => (d * Math.PI) / 180;
export const distanceM = (a: Point, b: Point): number => {   // haversine: right to a metre or so over the distances that matter here
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
/** A real place on the earth. 0,0 is what a broken reading looks like, never a door. */
export const isPoint = (p: { lat: number | null | undefined; lng: number | null | undefined } | null | undefined): p is Point =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat!) <= 90 && Math.abs(p.lng!) <= 180 && !(p.lat === 0 && p.lng === 0);
/** A reading rougher than this may be in another kitchen's area ("Approximate" on Android and iPhone is 1 to 3 km). It never picks a kitchen and raises no box: the map opens on that area instead. */
export const ROUGH_M = 1000;
export const tooRough = (accuracy: number | null | undefined): boolean => typeof accuracy === "number" && accuracy > ROUGH_M;
