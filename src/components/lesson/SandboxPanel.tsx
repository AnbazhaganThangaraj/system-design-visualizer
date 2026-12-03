import type { Control, PropValue } from "../../engine/types";
import type { Lesson } from "../../course/types";
import { useSimulationStore } from "../../store/simulationStore";
import { useUiStore } from "../../store/uiStore";

function ControlRow({ control, value }: { control: Control; value: PropValue | undefined }) {
  const setProp = useSimulationStore((s) => s.setProp);

  if (control.kind === "slider") {
    const v = typeof value === "number" ? value : control.min;
    const shown =
      control.max <= 1
        ? `${Math.round(v * 100)}%`
        : `${v}${control.unit ? ` ${control.unit}` : ""}`;
    return (
      <label className="block">
        <div className="mb-1 flex justify-between gap-2 text-sm">
          <span className="text-muted">{control.label}</span>
          <span className="font-mono text-ink">{shown}</span>
        </div>
        <input
          type="range"
          min={control.min}
          max={control.max}
          step={control.step ?? 1}
          value={v}
          onChange={(e) => {
            const v = Number(e.target.value);
            setProp(control.target, v);
            for (const t of control.also ?? []) setProp(t, v);
          }}
          className="w-full accent-sky-500"
        />
      </label>
    );
  }

  if (control.kind === "toggle") {
    const raw = value === true;
    const on = control.invert ? !raw : raw;
    const next = control.invert ? on : !on;
    return (
      <button
        role="switch"
        aria-checked={on}
        onClick={() => {
          setProp(control.target, next);
          for (const t of control.also ?? []) setProp(t, next);
        }}
        className="flex w-full items-center justify-between gap-2 self-center text-sm"
      >
        <span className="text-muted">{control.label}</span>
        <span
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-emerald-500" : "bg-line"}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
          />
        </span>
      </button>
    );
  }

  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{control.label}</span>
      <select
        value={String(value ?? "")}
        onChange={(e) => setProp(control.target, e.target.value)}
        className="w-full rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-ink"
      >
        {control.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SandboxPanel({
  lesson,
  title = "Sandbox",
  subtitle = "change anything while it runs",
  alwaysOpen = false,
}: {
  lesson: Lesson;
  title?: string;
  subtitle?: string;
  alwaysOpen?: boolean;
}) {
  const sim = useSimulationStore((s) => s.sim);
  useSimulationStore((s) => s.propsVersion);
  const open = useUiStore((s) => s.sandboxOpen) || alwaysOpen;
  const setOpen = useUiStore((s) => s.setSandboxOpen);
  if (!sim) return null;

  return (
    <section className="rounded-xl border border-line bg-panel">
      <button
        onClick={() => !alwaysOpen && setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="font-mono text-xs font-semibold uppercase tracking-wider">
          {title}{" "}
          <span className="font-normal normal-case tracking-normal text-muted">· {subtitle}</span>
        </span>
        {!alwaysOpen && <span className="font-mono text-muted">{open ? "−" : "+"}</span>}
      </button>
      {open && (
        <div className="grid gap-x-6 gap-y-4 border-t border-line p-4 sm:grid-cols-2 xl:grid-cols-3">
          {lesson.controls.map((c, i) => (
            <ControlRow key={`${c.target}-${i}`} control={c} value={sim.getProp(c.target)} />
          ))}
        </div>
      )}
    </section>
  );
}
