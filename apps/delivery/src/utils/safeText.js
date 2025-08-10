// Defensive helpers for UI text rendering
export const initial = (s, fallback = "P") =>
  typeof s === "string" && s.length > 0 ? s[0].toUpperCase() : fallback;

export const safe = (s, fallback = "—") =>
  (s === null || s === undefined || s === "") ? fallback : s;
