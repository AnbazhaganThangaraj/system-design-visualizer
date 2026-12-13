import { mongoCollections } from "../data/seed";
import { runMongo } from "./mongo";

/** Runs learner code off the main thread, so an infinite loop can be stopped. */
self.onmessage = (e: MessageEvent<{ code: string }>) => {
  self.postMessage(runMongo(e.data.code, mongoCollections()));
};
