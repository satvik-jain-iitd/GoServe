// 7-S03: how full a later slot is: the booked later orders plus the slot's share of the hour's forecast.
// Room is rounded down, so a slot is never over-filled. The forecast is SlotForecast.mid of the India hour (epic 1);
// until epic 1 has a read, the caller passes null.
import type { NudgeParams } from "./nudge.params";

export type NudgeSlotLoad = { expected: number; room: number; basis: "forecast" | "no_forecast" };

export function nudgeSlotLoad(booked: number, forecastHour: number | null, params: NudgeParams): NudgeSlotLoad {
  const good = typeof forecastHour === "number" && Number.isFinite(forecastHour) && forecastHour >= 0;
  const expected = booked + (good ? (forecastHour * params.slotMinutes) / 60 : 0);
  return { expected, room: Math.max(0, Math.floor(params.slotCap - expected)), basis: good ? "forecast" : "no_forecast" };
}
