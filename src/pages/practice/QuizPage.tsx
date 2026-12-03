import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getLesson, modules } from "../../course";
import { quizzes } from "../../practice";
import { useProgressStore } from "../../store/progressStore";
import { NotFound } from "../NotFound";

export function QuizPage() {
  const { moduleId } = useParams();
  const quiz = quizzes.find((q) => q.moduleId === moduleId);
  const module = modules.find((m) => m.id === moduleId);
  return quiz && module ? <QuizView key={quiz.moduleId} moduleId={quiz.moduleId} /> : <NotFound />;
}

function QuizView({ moduleId }: { moduleId: string }) {
  const quiz = quizzes.find((q) => q.moduleId === moduleId)!;
  const module = modules.find((m) => m.id === moduleId)!;
  const recordQuiz = useProgressStore((s) => s.recordQuiz);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const q = quiz.questions[index];
  const total = quiz.questions.length;
  const nextModule = modules[modules.indexOf(module) + 1];

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) setScore(score + 1);
  };
  const advance = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setPicked(null);
    } else {
      setFinished(true);
      recordQuiz(moduleId, score / total);
    }
  };
  const restart = () => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <p className="font-mono text-xs text-muted">
        <Link to="/practice" className="hover:text-accent">
          Practice
        </Link>{" "}
        / Quiz · <span className={module.color}>{module.number}</span> {module.title}
      </p>

      {finished ? (
        <div className="mt-6 rounded-2xl border border-line bg-panel p-6">
          <h1 className="text-2xl font-bold">
            {score} / {total} correct
          </h1>
          <p className="mt-2 text-muted">
            {score === total
              ? "Perfect. You've got this module."
              : "Review the lessons linked in the explanations, then try again."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3 font-mono text-sm">
            <button
              onClick={restart}
              className="rounded-lg border border-line px-4 py-2 hover:bg-panel-2"
            >
              ↺ Try again
            </button>
            {nextModule && (
              <Link
                to={`/practice/quiz/${nextModule.id}`}
                className="rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink"
              >
                Next quiz: {nextModule.title} →
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-line bg-panel p-6">
          <div className="flex items-center justify-between font-mono text-[11px] text-faint">
            <span>
              Question {index + 1} of {total}
            </span>
            <span>{score} correct</span>
          </div>
          <h1 className="mt-3 text-xl font-semibold leading-snug">{q.q}</h1>
          <div className="mt-5 space-y-2">
            {q.options.map((o, i) => {
              const state =
                picked === null
                  ? "idle"
                  : i === q.answer
                    ? "right"
                    : i === picked
                      ? "wrong"
                      : "dim";
              return (
                <button
                  key={o}
                  onClick={() => choose(i)}
                  disabled={picked !== null}
                  className={`block w-full rounded-lg border px-4 py-2.5 text-left text-sm transition ${
                    state === "idle"
                      ? "border-line hover:border-accent/60 hover:bg-panel-2"
                      : state === "right"
                        ? "border-emerald-500 bg-emerald-500/10"
                        : state === "wrong"
                          ? "border-rose-500 bg-rose-500/10"
                          : "border-line opacity-60"
                  }`}
                >
                  {o}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-sm">
                <span
                  className={`font-semibold ${picked === q.answer ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
                >
                  {picked === q.answer ? "Correct." : "Not quite."}
                </span>{" "}
                <span className="text-muted">{q.why}</span>
              </p>
              <div className="mt-4 flex items-center justify-between">
                {q.lessonId ? (
                  <Link
                    to={`/learn/${q.lessonId}`}
                    className="font-mono text-xs text-accent hover:underline"
                  >
                    Lesson: {getLesson(q.lessonId)?.title}
                  </Link>
                ) : (
                  <span />
                )}
                <button
                  onClick={advance}
                  className="rounded-lg bg-accent px-4 py-2 font-mono text-sm font-semibold text-accent-ink"
                >
                  {index + 1 < total ? "Next →" : "See score"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
