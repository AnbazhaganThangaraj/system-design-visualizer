import type { Engine } from ".";

export const STARTER: Record<Engine, string> = {
  sql: "-- Write your SQL here\nSELECT ",
  mongo: "// Write your MongoDB query here\ndb.",
};

export const ENGINE_LABEL: Record<Engine, string> = { sql: "PostgreSQL", mongo: "MongoDB" };
