import { Link } from "react-router-dom";
import { getLesson, modules } from "../../course";
import { challenges, quizzes } from "../../practice";
import { useProgressStore } from "../../store/progressStore";

const LEVEL_STYLE = {
  easy: "border-emerald-500/50 text-emerald-700 dark:text-emerald-300",
  medium: "border-amber-500/50 text-amber-700 dark:text-amber-300",
  hard: "border-rose-500/50 text-rose-700 dark:text-rose-300",
};

export function PracticeHome() {
  const solved = useProgressStore((s) => s.solved);
  const quizBest = useProgressStore((s) => s.quizBest);
  const done = challenges.filter((c) => solved[c.id]).length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">Practice</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Fix it while it runs</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Each challenge drops you into a live system that's failing. Change the settings until every
        goal turns green and stays green for 10 seconds. Hints and a solution are there if you get
        stuck.
      </p>

      <div className="mt-10 flex items-baseline justify-between">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider">Challenges</h2>
        <span className="font-mono text-xs text-muted">
          {done}/{challenges.length} solved
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {challenges.map((c) => {
          const lesson = getLesson(c.lessonId)!;
          const module = modules.find((m) => m.id === lesson.moduleId)!;
          return (
            <Link
              key={c.id}
              to={`/practice/${c.id}`}
              className="group flex flex-col rounded-xl border border-line bg-panel p-4 transition hover:border-accent/60"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className={module.color}>
                  {module.number} · {lesson.title}
                </span>
                {solved[c.id] ? (
                  <span className="text-emerald-600 dark:text-emerald-400">✓ solved</span>
                ) : (
                  <span className={`rounded-full border px-2 py-0.5 ${LEVEL_STYLE[c.level]}`}>
                    {c.level}
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-semibold group-hover:text-accent">{c.title}</h3>
              <p className="mt-1 line-clamp-3 text-sm text-muted">{c.brief}</p>
            </Link>
          );
        })}
      </div>

      <h2 className="mt-14 font-mono text-sm font-semibold uppercase tracking-wider">
        Module quizzes
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const quiz = quizzes.find((q) => q.moduleId === m.id);
          if (!quiz) return null;
          const best = quizBest[m.id];
          return (
            <Link
              key={m.id}
              to={`/practice/quiz/${m.id}`}
              className="flex items-center justify-between rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
            >
              <span>
                <span className={`font-mono text-xs ${m.color}`}>{m.number}</span>{" "}
                <span className="font-medium">{m.title}</span>
                <span className="ml-2 font-mono text-[11px] text-faint">
                  {quiz.questions.length} questions
                </span>
              </span>
              <span className="font-mono text-xs text-muted">
                {best === undefined ? "→" : `best ${Math.round(best * 100)}%`}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
