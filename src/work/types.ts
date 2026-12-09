import type { Lesson } from "../course/types";

/** Blocks for reference pages (system overviews, flows, tables). */
export type DocBlock =
  | { kind: "text"; text: string }
  | { kind: "flow"; title?: string; steps: { title: string; detail?: string; text: string }[] }
  | { kind: "table"; title?: string; columns: string[]; rows: string[][] }
  | { kind: "cards"; title?: string; cards: { title: string; badge?: string; lines: string[] }[] }
  | { kind: "list"; title?: string; items: string[] }
  | { kind: "callout"; tone: "info" | "warn" | "good"; title: string; text: string }
  | DiagramBlock;

export interface DiagramNode {
  id: string;
  label: string;
  sub?: string;
  text: string;
  /** What this layer rejects; shown as a red tag. */
  blocks?: string;
}

/** Swimlane workflow diagram with animated request scenarios. */
export interface DiagramBlock {
  kind: "diagram";
  title?: string;
  zones: {
    label: string;
    tone?: "external" | "edge" | "platform" | "integration" | "core";
    /** chain: nodes in sequence (default). fan: one of the nodes is chosen. */
    layout?: "chain" | "fan";
    nodes: DiagramNode[];
  }[];
  scenarios?: {
    id: string;
    label: string;
    /** Node ids in order. A "warn" outcome stops at the last node. */
    path: string[];
    outcome: { tone: "good" | "warn"; text: string };
  }[];
}

export interface WorkDoc {
  id: string;
  title: string;
  summary: string;
  blocks: DocBlock[];
}

/** Private content loaded from outside the repo (see vite.config.ts). */
export interface WorkContent {
  /** Marker string the build check looks for; never shown. */
  marker: string;
  title: string;
  subtitle: string;
  /** Simulated lessons (same format as the course). */
  lessons: Lesson[];
  /** Reference pages. */
  docs: WorkDoc[];
}
