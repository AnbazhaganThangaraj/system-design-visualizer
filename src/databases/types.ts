export type Difficulty = "easy" | "medium" | "hard";

export interface DbProblem {
  id: string;
  level: number;
  title: string;
  difficulty: Difficulty;
  /** The question, in plain words. */
  prompt: string;
  /** Tables the SQL answer uses (shown in the schema panel). */
  tables: string[];
  /** Collections the MongoDB answer uses. */
  collections: string[];
  /** Does row order matter when checking an answer? */
  ordered: boolean;
  sql: string;
  /** Why the SQL works, and the trap to avoid. */
  sqlWhy: string;
  /** MongoDB answer; absent for PostgreSQL-only questions. */
  mongo?: string;
  mongoWhy: string;
  /** Read-only MongoDB equivalent when it can't run here (indexes, explain). */
  mongoNote?: string;
  /** Checked by the EXPLAIN plan instead of the rows. */
  planCheck?: { contains: string[]; forbids: string[] };
  /** Slow starting query loaded into the editor (plan-checked questions). */
  slow?: string;
  hint: string;
  /** Asked often in interviews. */
  classic?: boolean;
}

export interface DbLevel {
  level: number;
  title: string;
  summary: string;
}

export type FaqSection = "A" | "B" | "C" | "D" | "E" | "F";

export interface Faq {
  id: string;
  section: FaqSection;
  q: string;
  /** What you'd say in the interview: two to four sentences. */
  answer: string;
  /** Extra detail below the short answer (optional). */
  detail?: string;
  sql?: string;
  mongo?: string;
  /** Code shown for reading only (e.g. sessions, shell admin commands). */
  snippet?: { lang: "sql" | "js"; code: string };
  followUp?: { q: string; a: string };
  db: "postgres" | "mongo" | "both";
  kind: "write" | "explain";
  level: "beginner" | "intermediate" | "advanced";
  /** Practice problem that drills this question. */
  problemId?: string;
  /** App lesson (Learn tab) that animates the idea. */
  lessonId?: string;
}
