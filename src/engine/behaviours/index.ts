import type { NodeType } from "../types";
import type { Behaviour } from "../runtime";
import { app } from "./app";
import { cache } from "./cache";
import { client } from "./client";
import { loadBalancer } from "./loadBalancer";
import { queue } from "./queue";
import { rateLimiter } from "./rateLimiter";
import { server, service } from "./server";

export const behaviours: Record<NodeType, Behaviour> = {
  client,
  loadBalancer,
  server,
  service,
  app,
  rateLimiter,
  cache,
  queue,
};
