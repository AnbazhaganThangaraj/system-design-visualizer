import { estimates } from "./01-foundations/estimates";
import { latencyThroughput } from "./01-foundations/latencyThroughput";
import { requestJourney } from "./01-foundations/requestJourney";
import { requestLifecycle } from "./01-foundations/requestLifecycle";
import { autoScaling } from "./02-scaling/autoScaling";
import { stateless } from "./02-scaling/stateless";
import { cacheInvalidation } from "./03-data/cacheInvalidation";
import { consistentHashing } from "./03-data/consistentHashing";
import { indexes } from "./03-data/indexes";
import { objectStorage } from "./03-data/objectStorage";
import { replication } from "./03-data/replication";
import { searchIndexes } from "./03-data/searchIndexes";
import { sharding } from "./03-data/sharding";
import { sqlNosql } from "./03-data/sqlNosql";
import { transactions } from "./03-data/transactions";
import { pubSub } from "./04-communication/pubSub";
import { syncAsync } from "./04-communication/syncAsync";
import { websockets } from "./04-communication/websockets";
import { cdn } from "./02-scaling/cdn";
import { loadBalancing } from "./02-scaling/loadBalancing";
import { singleServer } from "./02-scaling/singleServer";
import { caching } from "./03-data/caching";
import { readReplicas } from "./03-data/readReplicas";
import { messageQueues } from "./04-communication/messageQueues";
import { rateLimiting } from "./05-reliability/rateLimiting";
import { redundancy } from "./05-reliability/redundancy";
import { timeoutsRetries } from "./05-reliability/timeoutsRetries";
import { observability } from "./05-reliability/observability";
import { monolithMicroservices } from "./06-architecture/monolithMicroservices";
import { apiGateway } from "./06-architecture/apiGateway";
import { eventDriven } from "./06-architecture/eventDriven";
import { consensus } from "./06-architecture/consensus";
import { auth } from "./07-security/auth";
import { tls } from "./07-security/tls";
import { ddos } from "./07-security/ddos";
import { owasp } from "./07-security/owasp";
import { deployments } from "./08-shipping/deployments";
import { featureFlags } from "./08-shipping/featureFlags";
import { urlShortener } from "./09-whole-systems/urlShortener";
import { chat } from "./09-whole-systems/chat";
import { newsFeed } from "./09-whole-systems/newsFeed";
import { videoStreaming } from "./09-whole-systems/videoStreaming";
import { capConsistency } from "./03-data/capConsistency";
import { apiDesign } from "./04-communication/apiDesign";
import { rateLimiterDesign } from "./09-whole-systems/rateLimiterDesign";
import { notifications } from "./09-whole-systems/notifications";
import { typeahead } from "./09-whole-systems/typeahead";
import { isLesson, type Lesson, type Module } from "./types";

export const modules: Module[] = [
  {
    id: "01-foundations",
    number: "01",
    title: "Foundations",
    color: "text-amber-400",
    lessons: [requestLifecycle, requestJourney, latencyThroughput, estimates],
  },
  {
    id: "02-scaling",
    number: "02",
    title: "Scaling",
    color: "text-emerald-400",
    lessons: [singleServer, loadBalancing, stateless, autoScaling, cdn],
  },
  {
    id: "03-data",
    number: "03",
    title: "Data & Storage",
    color: "text-violet-400",
    lessons: [
      sqlNosql,
      indexes,
      caching,
      cacheInvalidation,
      replication,
      readReplicas,
      capConsistency,
      sharding,
      consistentHashing,
      transactions,
      objectStorage,
      searchIndexes,
    ],
  },
  {
    id: "04-communication",
    number: "04",
    title: "Communication",
    color: "text-orange-400",
    lessons: [syncAsync, messageQueues, pubSub, websockets, apiDesign],
  },
  {
    id: "05-reliability",
    number: "05",
    title: "Reliability",
    color: "text-sky-400",
    lessons: [redundancy, rateLimiting, timeoutsRetries, observability],
  },
  {
    id: "06-architecture",
    number: "06",
    title: "Architecture",
    color: "text-teal-400",
    lessons: [monolithMicroservices, apiGateway, eventDriven, consensus],
  },
  {
    id: "07-security",
    number: "07",
    title: "Security",
    color: "text-rose-400",
    lessons: [auth, tls, ddos, owasp],
  },
  {
    id: "08-shipping",
    number: "08",
    title: "Shipping",
    color: "text-lime-400",
    lessons: [deployments, featureFlags],
  },
  {
    id: "09-whole-systems",
    number: "09",
    title: "Whole Systems",
    color: "text-slate-400",
    lessons: [
      urlShortener,
      chat,
      newsFeed,
      videoStreaming,
      rateLimiterDesign,
      notifications,
      typeahead,
    ],
  },
];

/** Built lessons in course order. */
export const lessons: Lesson[] = modules.flatMap((m) => m.lessons.filter(isLesson));

export const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);

export function getLesson(id: string | undefined): Lesson | undefined {
  return lessons.find((l) => l.id === id);
}

export function moduleOf(lesson: Lesson): Module {
  return modules.find((m) => m.id === lesson.moduleId)!;
}

/** Previous and next built lessons, for "Next lesson" links. */
export function neighbours(lesson: Lesson): { prev?: Lesson; next?: Lesson } {
  const i = lessons.indexOf(lesson);
  return { prev: lessons[i - 1], next: lessons[i + 1] };
}
