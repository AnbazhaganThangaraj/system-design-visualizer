import work from "virtual:work-projects";
import type { Module } from "../course/types";
import type { WorkContent } from "./types";

/** Private Work content: present only on your own machine (see vite.config.ts). */
export const workContent: WorkContent | null = work;
export const hasWork = work !== null;

/** Lets work lessons reuse the course's lesson components. */
export const workModule: Module | null = work && {
  id: "work",
  number: "W",
  title: work.title,
  color: "text-amber-500",
  lessons: work.lessons,
};

export const getWorkLesson = (id: string | undefined) => work?.lessons.find((l) => l.id === id);
export const getWorkDoc = (id: string | undefined) => work?.docs.find((d) => d.id === id);
