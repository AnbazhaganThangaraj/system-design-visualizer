import type { NodeSpec, Props } from "../engine/types";
import type { Design } from "./design";
import { paletteFor } from "./palette";

const node = (
  id: string,
  type: NodeSpec["type"],
  label: string,
  pos: [number, number],
  props: Props = {},
): NodeSpec => ({ id, type, label, pos, props: { ...paletteFor(type).props, ...props } });

export interface Template {
  id: string;
  name: string;
  description: string;
  design: Design;
}

export const TEMPLATES: Template[] = [
  {
    id: "blank",
    name: "Blank",
    description: "Just users. Add the rest yourself.",
    design: {
      title: "My design",
      nodes: [node("client1", "client", "Users", [100, 210])],
      edges: [],
    },
  },
  {
    id: "web",
    name: "Load-balanced web app",
    description: "Users, a load balancer and three servers.",
    design: {
      title: "Load-balanced web app",
      nodes: [
        node("client1", "client", "Users", [100, 210], { rps: 20 }),
        node("loadBalancer1", "loadBalancer", "Load balancer", [320, 210]),
        node("server1", "server", "Server 1", [600, 80]),
        node("server2", "server", "Server 2", [600, 210]),
        node("server3", "server", "Server 3", [600, 340]),
      ],
      edges: [
        ["client1", "loadBalancer1"],
        ["loadBalancer1", "server1"],
        ["loadBalancer1", "server2"],
        ["loadBalancer1", "server3"],
      ],
    },
  },
  {
    id: "cache",
    name: "Cached reads",
    description: "An app server reading through a cache to a database.",
    design: {
      title: "Cached reads",
      nodes: [
        node("client1", "client", "Users", [100, 210], { rps: 30, zipf: 1.1, writeRatio: 0.1 }),
        node("app1", "app", "App server", [300, 210]),
        node("cache1", "cache", "Cache", [500, 210]),
        node("service1", "service", "Database", [690, 210]),
      ],
      edges: [
        ["client1", "app1"],
        ["app1", "cache1"],
        ["cache1", "service1"],
      ],
    },
  },
  {
    id: "async",
    name: "Background jobs",
    description: "An API that queues slow work for a pool of workers.",
    design: {
      title: "Background jobs",
      nodes: [
        node("client1", "client", "Users", [100, 210], { rps: 8 }),
        node("app1", "app", "API", [290, 210], { workMs: 50 }),
        node("queue1", "queue", "Job queue", [480, 210]),
        node("service1", "service", "Worker 1", [690, 120], {
          capacity: 2,
          serviceMs: 800,
          queueLimit: 1,
        }),
        node("service2", "service", "Worker 2", [690, 300], {
          capacity: 2,
          serviceMs: 800,
          queueLimit: 1,
        }),
      ],
      edges: [
        ["client1", "app1"],
        ["app1", "queue1"],
        ["queue1", "service1"],
        ["queue1", "service2"],
      ],
    },
  },
  {
    id: "shards",
    name: "Sharded database",
    description: "An app server and a router that shards keys across three databases.",
    design: {
      title: "Sharded database",
      nodes: [
        node("client1", "client", "Users", [100, 210], { rps: 40, writeRatio: 0.3 }),
        node("app1", "app", "App server", [280, 210], { capacity: 40 }),
        node("loadBalancer1", "loadBalancer", "Shard router", [460, 210], { strategy: "hash" }),
        node("service1", "service", "Shard 1", [680, 80]),
        node("service2", "service", "Shard 2", [680, 210]),
        node("service3", "service", "Shard 3", [680, 340]),
      ],
      edges: [
        ["client1", "app1"],
        ["app1", "loadBalancer1"],
        ["loadBalancer1", "service1"],
        ["loadBalancer1", "service2"],
        ["loadBalancer1", "service3"],
      ],
    },
  },
];
