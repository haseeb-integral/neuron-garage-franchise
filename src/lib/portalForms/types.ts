export type Answers = Record<string, unknown>;

export interface FormField {
  key: string;
  label: string;
  type: "text" | "email" | "tel" | "textarea" | "radio" | "checkboxes" | "checkbox" | "state";
  options?: string[];
  /** Fields are required unless marked optional. */
  optional?: boolean;
  /** Required only when this returns true (overrides optional). */
  requiredWhen?: (a: Answers) => boolean;
  width?: "full" | "half" | "third";
  /** Hide the box when we already know the value (name/email asked once in the first form). */
  hideWhenKnown?: boolean;
  /** Show a dependent field only when this returns true for its answers. */
  showWhen?: (a: Answers) => boolean;
  /** Answer key this value must not match (for example, a partner email must not be the prospect's own). */
  differsFrom?: string;
  help?: string;
}

export interface FormRepeater {
  key: string;
  itemLabel: string;
  startWith: number;
  max: number;
  /** Items with index below this are required; later items are optional. */
  requiredCount: number;
  addLabel?: string;
  fields: FormField[];
}

export interface FormSection {
  id: string;
  title: string;
  intro?: string;
  fields?: FormField[];
  repeater?: FormRepeater;
}

/** The FDD version a prospect actually received. Item 23 receipts must name it, never the newest. */
export interface FddVersionInfo {
  fddFileId: string | null;
  issuanceDate: string | null;
  /** "recorded_sent" (staff picked it) or "delivery_log" (first portal event). */
  source: string | null;
}

export interface PortalFormDef {
  key: string;
  version: string;
  title: string;
  intro: string;
  dueText: string;
  stepNum: number;
  /** Checklist item key in PORTAL_STEPS that this form completes. */
  itemKey: string;
  sections: FormSection[];
  /** text = the exact words being signed. preText is shown above it but is not the signed statement. Optional: forms with no signature line on paper (noSignature) omit it. */
  signature?: { heading: string; text: string; note: string; preText?: string; agreeLabel?: string };
  /** True when the paper form has no signature line: the prospect reviews and submits, no typed signature. */
  noSignature?: boolean;
  /** Show the e-sign consent notice before the form starts. */
  esignConsent?: boolean;
  /** Where the signed PDF is filed (category + item key the staff panel reads). */
  pdf: { category: "background_check" | "general"; itemKey: string };
  /** Answer keys holding the signer's first and last name. */
  nameKeys: { first: string; last: string };
  /** For receipts that must name the exact FDD version received: builds the words shown above the signature and the signed statement. */
  dynamicSignedText?: (fdd: FddVersionInfo) => { preText: string; signedText: string };
  /** Receipt-style forms: the signed PDF reads like the paper form — full form text first, filled-in answers after. */
  paperOrder?: boolean;
}
