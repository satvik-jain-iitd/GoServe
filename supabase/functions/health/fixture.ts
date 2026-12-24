// The health handler with a fixed answer, for the contract test. Never deployed.
import { makeHandler } from "./index.ts";
export const handler = makeHandler(async () => ({ ok: true, wrong: [] }));
export const sick = makeHandler(async () => ({ ok: false, wrong: ["clock"] }));
