export interface SignedComponent<C extends string> {
  component: C;
}

/** The server's required-item list controls both what is shown and the progress count. */
export function signingProgress<C extends string>(
  required: readonly C[],
  signed: readonly SignedComponent<C>[],
): { completed: number; total: number; current: number | null; next: C | null } {
  const done = new Set(signed.map((item) => item.component));
  const next = required.find((component) => !done.has(component)) ?? null;
  return {
    completed: required.filter((component) => done.has(component)).length,
    total: required.length,
    current: next === null ? null : required.indexOf(next) + 1,
    next,
  };
}
