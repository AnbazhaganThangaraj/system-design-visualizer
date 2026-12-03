import { busy, hitRate, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

export const objectStorage: Lesson = {
  id: "object-storage",
  moduleId: "03-data",
  title: "Object storage",
  summary:
    "Move files out of the database and the app servers into object storage, then put a CDN in front.",
  promise:
    "Get big files out of your database and app servers and into object storage, then serve them from a CDN.",
  minutes: 8,
  level: "beginner",
  networkMsPerPx: 1,
  objectives: [
    { id: "blobs", text: "Why big files don't belong in the database or on app servers" },
    { id: "presigned", text: "Object storage with presigned URLs" },
    { id: "cdn", text: "Serving files through a CDN" },
  ],
  metrics: [
    successRate(),
    latency("p50", 1500, 2500),
    busy("api", "API threads"),
    hitRate("cdn", "CDN hit rate"),
  ],
  nodes: [
    {
      id: "users",
      type: "client",
      label: "Users",
      pos: [100, 212],
      props: { rps: 6, writeRatio: 0.3, keys: 100, zipf: 1.2 },
    },
    {
      id: "router",
      type: "loadBalancer",
      label: "Requests",
      pos: [290, 212],
      props: { writeTo: "api", readTo: "api" },
    },
    {
      id: "api",
      type: "app",
      label: "API servers",
      pos: [480, 95],
      props: { capacity: 10, queueLimit: 10, workMs: 30 },
    },
    {
      id: "db",
      type: "service",
      label: "Database + files",
      pos: [690, 95],
      props: { capacity: 4, serviceMs: 900, queueLimit: 10 },
    },
    {
      id: "cdn",
      type: "cache",
      label: "CDN",
      pos: [450, 345],
      props: { enabled: true, size: 200, ttlMs: 60_000, hidden: true },
    },
    {
      id: "store",
      type: "service",
      label: "Object storage",
      pos: [690, 255],
      props: { capacity: 100, serviceMs: 900, queueLimit: 50, hidden: true },
    },
  ],
  edges: [
    ["users", "router"],
    ["router", "api"],
    ["router", "cdn"],
    ["router", "store"],
    ["api", "db"],
    ["cdn", "store"],
  ],
  callLabels: false,
  controls: [
    {
      kind: "slider",
      target: "users.rps",
      label: "Uploads + downloads",
      min: 0,
      max: 40,
      unit: "req/s",
    },
    {
      kind: "select",
      target: "router.writeTo",
      label: "Uploads go to",
      options: [
        { value: "api", label: "API → database" },
        { value: "store", label: "Object storage (presigned URL)" },
      ],
    },
    {
      kind: "select",
      target: "router.readTo",
      label: "Downloads come from",
      options: [
        { value: "api", label: "API → database" },
        { value: "store", label: "Object storage" },
        { value: "cdn", label: "CDN → object storage" },
      ],
    },
    { kind: "toggle", target: "store.hidden", label: "Object storage", invert: true },
    { kind: "toggle", target: "cdn.hidden", label: "CDN", invert: true },
  ],
  steps: [
    {
      kind: "problem",
      short: "In the DB",
      title: "Files in the database",
      text: "Profile photos and PDFs are uploaded through the API and stored as BLOBs in the database. Each one ties up an API thread and a database connection for almost a second. At 6 a second the database is overloaded and every other query suffers too.",
      highlight: ["api", "db"],
      set: {
        "users.rps": 6,
        "router.writeTo": "api",
        "router.readTo": "api",
        "store.hidden": true,
        "cdn.hidden": true,
      },
      covers: ["blobs"],
    },
    {
      kind: "technique",
      short: "Object store",
      title: "Object storage with presigned URLs",
      text: "Files now go to object storage (S3, GCS, Azure Blob), built to store huge numbers of large files cheaply. The API just hands the browser a short-lived presigned URL, and the browser uploads and downloads directly. API threads and the database are free again.",
      highlight: ["store", "router"],
      set: { "store.hidden": false, "router.writeTo": "store", "router.readTo": "store" },
      covers: ["presigned"],
      changes: [
        { kind: "added", text: "Object storage" },
        { kind: "changed", text: "Uploads and downloads go straight to storage" },
      ],
      goodToKnow:
        "The database keeps only metadata: the file's key, owner, size and type. Store files by key; object stores aren't file systems.",
    },
    {
      kind: "technique",
      short: "CDN",
      title: "Serve downloads through a CDN",
      text: "Popular files are fetched again and again. A CDN in front of the bucket serves repeat downloads from the edge. As it warms up, downloads get faster and the bucket sees only misses.",
      highlight: ["cdn"],
      set: { "cdn.hidden": false, "router.readTo": "cdn" },
      covers: ["cdn"],
      changes: [{ kind: "added", text: "CDN in front of object storage for downloads" }],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Keep big files out of the database and off your app servers. Store them in object storage, let clients upload and download directly with presigned URLs, keep metadata in the database, and put a CDN in front for downloads.",
    },
  ],
};
