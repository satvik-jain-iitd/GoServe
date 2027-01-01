// F3-S21: every number of the data health rules, in one versioned object (SQL params key: data_health).
// A finding carries this version, so a change of a number is one small diff and a new version.

export type HealthParams = Readonly<{
  version: string;
  /** Ready closer than this to the pick-up looks like a late tap. */
  readyToPickupMinS: number;
  /** Arriving closer than this to the delivery looks like a late tap. */
  arrivingToDeliveredMinS: number;
  /** A cook shorter than this is not believed. */
  minCookS: number;
  /** A silence between two pings longer than this breaks the track. */
  pingGapMaxS: number;
  /** A ping less sure than this, in metres, is weak. */
  accuracyMaxM: number;
  /** More than this share of weak pings spoils the track. */
  weakShareMax: number;
  /** No bike moves faster than this between two pings. */
  speedMaxKmh: number;
  /** A diary line with no outcome after this many hours is marked. */
  outcomeMaxH: number;
}>;

export const HEALTH_PARAMS: HealthParams = Object.freeze({
  version: "data_health@1",
  readyToPickupMinS: 30,
  arrivingToDeliveredMinS: 30,
  minCookS: 60,
  pingGapMaxS: 90,
  accuracyMaxM: 50,
  weakShareMax: 0.3,
  speedMaxKmh: 80,
  outcomeMaxH: 24,
});
