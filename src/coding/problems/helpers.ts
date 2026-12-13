/** Shared helpers for walkthrough traces. */

export const q = (s: string) => JSON.stringify(s);

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const between = (a: number, b: number) =>
  b < a ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i);

/**
 * 1-based line number of the first line of `code` containing `snippet`.
 * Throws at load time if the snippet is missing, so a walkthrough can never
 * point at the wrong line after the solution is edited.
 */
export function lineOf(code: string, snippet: string, from = 1): number {
  const lines = code.split("\n");
  for (let i = from - 1; i < lines.length; i++) if (lines[i].includes(snippet)) return i + 1;
  throw new Error(`lineOf: "${snippet}" not found in solution`);
}
