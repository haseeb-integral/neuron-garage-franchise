import type { Answers, FormField, FormSection, PortalFormDef } from "./types";
import { RFC_FORM, RFC_V3_FORM, RFC_V4_FORM } from "./rfc";
import { BGCF_FORM } from "./bgcf";
import { ITEM23_FORM } from "./item23";
import { FACILITY_FORM } from "./facility";
import { REFERENCES_FORM } from "./references";
import { RFC_LEGACY_FORM } from "./rfcLegacy";

export const PORTAL_FORMS: PortalFormDef[] = [RFC_FORM, BGCF_FORM, ITEM23_FORM, FACILITY_FORM, REFERENCES_FORM];
export const getPortalForm = (key: string) => PORTAL_FORMS.find((f) => f.key === key);
/** Old signed RFCs retain the questions they actually answered. */
export const submissionForm = (form: PortalFormDef, version: string | null | undefined) =>
  form.key !== "rfc" || version === form.version ? form : version === "4" ? RFC_V4_FORM : version === "3" ? RFC_V3_FORM : RFC_LEGACY_FORM;
export const formForItem = (step: number, itemKey: string) =>
  PORTAL_FORMS.find((f) => f.stepNum === step && f.itemKey === itemKey);

const filled = (v: unknown) =>
  Array.isArray(v) ? v.length > 0 : typeof v === "boolean" ? v : v != null && String(v).trim() !== "";

export const isRequired = (f: FormField, a: Answers) => (f.requiredWhen ? f.requiredWhen(a) : !f.optional);

export const isShown = (f: FormField, a: Answers) => !f.showWhen || f.showWhen(a);
export const isEmail = (v: unknown) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v ?? "").trim());
const sameText = (x: unknown, y: unknown) => String(x ?? "").trim().toLowerCase() === String(y ?? "").trim().toLowerCase();

export interface Missing { sectionIndex: number; label: string }

/** Every required box that is still empty, in form order. */
export function missingRequired(form: PortalFormDef, a: Answers): Missing[] {
  const out: Missing[] = [];
  form.sections.forEach((s, si) => {
    for (const f of s.fields ?? []) {
      if (!isShown(f, a)) continue;
      const v = a[f.key];
      if (!filled(v)) { if (isRequired(f, a)) out.push({ sectionIndex: si, label: f.label }); continue; }
      if (f.type === "email" && !isEmail(v)) out.push({ sectionIndex: si, label: `${f.label} (enter a valid email address)` });
      else if (f.differsFrom && sameText(v, a[f.differsFrom])) out.push({ sectionIndex: si, label: `${f.label} (must be different from your own email)` });
    }
    if (s.repeater) {
      const items = (a[s.repeater.key] as Answers[] | undefined) ?? [];
      for (let i = 0; i < s.repeater.requiredCount; i++) {
        for (const f of s.repeater.fields) {
          if (!f.optional && !filled(items[i]?.[f.key])) out.push({ sectionIndex: si, label: `${s.repeater.itemLabel} ${i + 1}: ${f.label}` });
        }
      }
    }
  });
  return out;
}

export function requiredCount(form: PortalFormDef, a: Answers): number {
  let n = 0;
  for (const s of form.sections) {
    for (const f of s.fields ?? []) if (isShown(f, a) && isRequired(f, a)) n++;
    if (s.repeater) n += s.repeater.requiredCount * s.repeater.fields.filter((f) => !f.optional).length;
  }
  return n;
}

/** Percent of required boxes filled, 0–100. */
export function formProgress(form: PortalFormDef, a: Answers): number {
  const total = requiredCount(form, a);
  if (!total) return 100;
  return Math.max(0, Math.round(((total - missingRequired(form, a).length) / total) * 100));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/** Typed signature must match the first + last name on the form (case and spaces ignored). */
export function signatureMatches(typed: string, first: unknown, last: unknown): boolean {
  const t = norm(typed);
  const f = norm(String(first ?? ""));
  const l = norm(String(last ?? ""));
  return !!f && !!l && t.startsWith(f) && t.endsWith(l) && t.length >= f.length + l.length;
}

export const sectionHasRepeater = (s: FormSection) => !!s.repeater;

/** Saved answers may fill the form only after a fresh read finishes; a remembered older copy would hide the latest save. */
export const savedDraftReady = (q: { isLoading: boolean; isFetched: boolean; isFetching: boolean }) =>
  !q.isLoading && q.isFetched && !q.isFetching;
