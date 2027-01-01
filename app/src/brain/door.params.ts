// A3-S01: the door numbers. Web params table key true_door, version 1 (MA/0001_schema.sql:65-74, d7bd1305).

export type DoorParams = Readonly<{
  version: string;
  windowBeforeS: number;
  windowAfterS: number;
  wrongPinM: number;
  samePlaceM: number;
  minStops: number;
  maxStops: number;
  agreeM: number;
}>;

export const DOOR_PARAMS: DoorParams = Object.freeze({
  version: "true_door@1",
  windowBeforeS: 45, // pings this many seconds before the first order.delivered event
  windowAfterS: 5,   // and this many seconds after it
  wrongPinM: 50,     // a stop farther than this from the pin means the pin looks wrong
  samePlaceM: 20,    // pins of one customer within this many metres are one place
  minStops: 3,       // a true door needs at least this many stops
  maxStops: 5,       // only the latest this many stops of a place count
  agreeM: 30,        // stops must sit within this many metres of their middle to agree
});
