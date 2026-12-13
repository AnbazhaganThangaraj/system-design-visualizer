import type { Engine } from "../../databases/engine";

/** Open the playground with a query already typed in. */
export const playgroundLink = (engine: Engine, code: string) =>
  `/databases/playground?engine=${engine}&code=${encodeURIComponent(code)}`;
