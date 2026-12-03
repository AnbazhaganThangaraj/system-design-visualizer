import { Link } from "react-router-dom";
import { lessons } from "../course";

export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-24">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">Coming in Phase 5</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-muted">{text}</p>
      <Link
        to={`/learn/${lessons[0].id}`}
        className="mt-8 inline-block font-mono text-sm text-accent hover:underline"
      >
        Go to the course →
      </Link>
    </div>
  );
}
