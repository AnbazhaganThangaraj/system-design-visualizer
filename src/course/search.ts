import { modules } from ".";
import { isLesson } from "./types";

export interface SearchItem {
  kind: "lesson" | "step" | "page";
  title: string;
  subtitle: string;
  href: string;
  ready: boolean;
  /** Extra text matched but not shown (objectives, step text). */
  keywords: string;
}

function buildIndex(): SearchItem[] {
  const items: SearchItem[] = [];
  for (const m of modules) {
    for (const l of m.lessons) {
      const ready = isLesson(l);
      items.push({
        kind: "lesson",
        title: l.title,
        subtitle: `${m.number}. ${m.title}${ready ? "" : " · coming soon"}`,
        href: `/learn/${l.id}`,
        ready,
        keywords: ready ? [l.summary, ...l.objectives.map((o) => o.text)].join(" ") : "",
      });
      if (!ready) continue;
      l.steps.forEach((s, i) => {
        items.push({
          kind: "step",
          title: s.title,
          subtitle: `${l.title} · step ${i + 1}`,
          href: `/learn/${l.id}?step=${i + 1}`,
          ready: true,
          keywords: `${s.short} ${s.text} ${s.goodToKnow ?? ""}`,
        });
      });
    }
  }
  items.push(
    {
      kind: "page",
      title: "Practice",
      subtitle: "Challenges · coming soon",
      href: "/practice",
      ready: false,
      keywords: "quiz challenge exercise",
    },
    {
      kind: "page",
      title: "Design Lab",
      subtitle: "Free canvas · coming soon",
      href: "/design-lab",
      ready: false,
      keywords: "build design canvas sandbox",
    },
    {
      kind: "page",
      title: "Cheatsheets",
      subtitle: "Coming soon",
      href: "/cheatsheets",
      ready: false,
      keywords: "reference summary interview",
    },
  );
  return items;
}

let index: SearchItem[] | null = null;

/** Every word must match somewhere; title matches rank first, then built lessons, then steps. */
export function search(query: string, limit = 12): SearchItem[] {
  index ??= buildIndex();
  // Light stemming so "cache" also finds "caching" and "queues" finds "queue".
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 4 ? w.replace(/(ing|es|e|s)$/, "") : w));
  if (words.length === 0)
    return index.filter((i) => i.kind === "lesson" && i.ready).slice(0, limit);
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of index) {
    const title = item.title.toLowerCase();
    const hay = `${title} ${item.subtitle.toLowerCase()} ${item.keywords.toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) continue;
    let score = 0;
    for (const w of words) {
      if (title.startsWith(w)) score += 8;
      else if (title.includes(w)) score += 5;
      else score += 1;
    }
    if (item.kind === "lesson") score += 3;
    if (item.kind === "step") score -= 1;
    if (item.ready) score += 2;
    scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
