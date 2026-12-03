import type { Behaviour } from "../runtime";

/** Clients only originate requests (see Simulation.spawnDue); responses end here. */
export const client: Behaviour = {
  onArrive: () => ({ kind: "held" }),
};
