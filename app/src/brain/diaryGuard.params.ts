// F2-S22: the words a diary key may not hold. Only F6 changes this list, as a new version.
import type { Params } from "./params";

// allowedKeys (version 2, W3c): whole keys that pass even with a refused word. A dish name is not a person's data.
// Optional: the seat guard (seatGuard.ts) passes none, so an adviser still gets no key with a refused word.
export type DiaryGuardParams = Params & Readonly<{ refusedWords: readonly string[]; allowedKeys?: readonly string[] }>;

export const DIARY_GUARD_PARAMS: DiaryGuardParams = Object.freeze({
  version: "diary_guard@2",
  refusedWords: Object.freeze(["name", "phone", "email", "address", "house", "landmark", "lat", "lng"]),
  allowedKeys: Object.freeze(["dishName"]),
});
