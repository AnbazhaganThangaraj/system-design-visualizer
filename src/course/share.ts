import type { Control, ControlTarget, PropValue } from "../engine/types";
import type { Lesson } from "./types";

/** Query string for the current step and every sandbox control value. */
export function encodeShare(
  lesson: Lesson,
  stepIndex: number,
  get: (t: ControlTarget) => PropValue | undefined,
): string {
  const values = lesson.controls.map((c) => {
    const v = get(c.target);
    if (typeof v === "boolean") return v ? "t" : "f";
    return v === undefined ? "" : String(v);
  });
  const params = new URLSearchParams({ step: String(stepIndex + 1), v: values.join("~") });
  return params.toString();
}

function decodeValue(c: Control, raw: string): PropValue | undefined {
  if (raw === "") return undefined;
  if (c.kind === "slider") {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : undefined;
  }
  if (c.kind === "toggle") return raw === "t" ? true : raw === "f" ? false : undefined;
  return c.options.some((o) => o.value === raw) ? raw : undefined;
}

export interface SharedState {
  stepIndex?: number;
  values: { targets: ControlTarget[]; value: PropValue }[];
}

export function decodeShare(lesson: Lesson, search: string): SharedState {
  const params = new URLSearchParams(search);
  const step = Number(params.get("step"));
  const out: SharedState = { values: [] };
  if (Number.isInteger(step) && step >= 1 && step <= lesson.steps.length) out.stepIndex = step - 1;
  const raw = params.get("v");
  if (raw !== null) {
    raw.split("~").forEach((r, i) => {
      const c = lesson.controls[i];
      if (!c) return;
      const value = decodeValue(c, r);
      if (value === undefined) return;
      out.values.push({
        targets: [c.target, ...(c.kind !== "select" ? (c.also ?? []) : [])],
        value,
      });
    });
  }
  return out;
}
