import type { Tone } from "../../engine/types";
import type { StepKind } from "../../course/types";

export const TONE_TEXT: Record<Tone, string> = {
  good: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-300",
  bad: "text-rose-600 dark:text-rose-400",
  neutral: "text-ink",
};

export const TONE_BAR: Record<Tone, string> = {
  good: "bg-emerald-500",
  warn: "bg-amber-500",
  bad: "bg-rose-500",
  neutral: "bg-slate-400",
};

export const KIND_STYLE: Record<StepKind, string> = {
  concept: "border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  problem: "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  technique: "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  tradeoff: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  recap: "border-violet-500/50 bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

export const KIND_LABEL: Record<StepKind, string> = {
  concept: "Concept",
  problem: "Problem",
  technique: "Technique",
  tradeoff: "Trade-off",
  recap: "Recap",
};
