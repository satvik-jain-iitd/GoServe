// CR-0097: how far one of the customer's own places is from the phone, in a straight line. Under 100 m it is "here"; one decimal under 10 km, none above.
export function farText(m: number): string {
  if (!Number.isFinite(m)) return "";
  if (m < 100) return "here";
  const km = Math.round(m / 100) / 10;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(m / 1000)} km`;
}
