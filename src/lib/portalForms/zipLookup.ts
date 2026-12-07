import type { Answers } from "./types";

type Places = Record<string, string[]>;
let placesPromise: Promise<Places> | undefined;
export async function lookupZip(value: string): Promise<{ city: string; state: string } | null> {
  const match = value.trim().match(/^(\d{5})(?:-\d{4})?$/);
  if (!match) return null;
  placesPromise ??= import("@/data/zip/usZipPlaces.json").then((module) => module.default as Places);
  const place = (await placesPromise)[match[1]];
  return place ? { city: place[0], state: place[1] } : null;
}

const blank = (v: unknown) => v == null || String(v).trim() === "";

/**
 * Only a ZIP edit fills its own address group. City/state remain editable.
 * `before` is what city/state held when the ZIP was typed: each box is filled on its own, unless the
 * person (or the browser's address autofill) put something else in that box while the lookup ran.
 * So an autofilled city never stops the state from being filled.
 */
export function applyZipPlace(answers: Answers, zipKey: string, value: unknown, place: { city: string; state: string } | null, before?: { city: unknown; state: unknown }): Answers {
  const next = { ...answers, [zipKey]: value };
  if (!place) return next;
  const prefix = zipKey === "camp_zip" ? "camp_" : "";
  const cityKey = `${prefix}city`, stateKey = `${prefix}state`;
  const free = (key: string, was: unknown) => !before || blank(answers[key]) || answers[key] === was;
  if (free(cityKey, before?.city)) next[cityKey] = place.city;
  if (free(stateKey, before?.state)) next[stateKey] = place.state;
  return next;
}
