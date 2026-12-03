import type { PropValue } from "../../engine/types";
import { paletteFor, type Field } from "../../lab/palette";
import { useLabStore } from "../../store/labStore";

function FieldRow({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: PropValue | undefined;
  onChange: (v: PropValue) => void;
}) {
  if (field.kind === "slider") {
    const v = typeof value === "number" ? value : field.min;
    const shown = field.percent
      ? `${Math.round(v * 100)}%`
      : `${v}${field.unit ? ` ${field.unit}` : ""}`;
    return (
      <label className="block">
        <div className="mb-1 flex justify-between gap-2 text-sm">
          <span className="text-muted">{field.label}</span>
          <span className="font-mono text-ink">{shown}</span>
        </div>
        <input
          type="range"
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          value={v}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-sky-500"
        />
      </label>
    );
  }
  if (field.kind === "toggle") {
    const raw = value === true;
    const on = field.invert ? !raw : raw;
    return (
      <button
        role="switch"
        aria-checked={on}
        onClick={() => onChange(field.invert ? on : !on)}
        className="flex w-full items-center justify-between gap-2 text-sm"
      >
        <span className="text-left text-muted">{field.label}</span>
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
      <span className="mb-1 block text-muted">{field.label}</span>
      <select
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-ink"
      >
        {field.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PropertiesPanel() {
  const design = useLabStore((s) => s.design);
  const selected = useLabStore((s) => s.selected);
  const { setNodeProp, rename, removeNode, disconnect, select } = useLabStore.getState();
  const node = design.nodes.find((n) => n.id === selected);

  if (!node) {
    return (
      <section className="rounded-xl border border-line bg-panel p-5 text-sm text-muted">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
          How it works
        </h2>
        <ul className="mt-3 space-y-2">
          <li>› Add components from the palette.</li>
          <li>
            › Drag a node to move it. Drag from its blue dot onto another node to connect them.
          </li>
          <li>› Click a node to change its settings while the simulation runs.</li>
          <li>› Requests flow left to right along connections; replies come back the same way.</li>
          <li>› Your design is saved in this browser. Use Share to send someone a link.</li>
        </ul>
      </section>
    );
  }

  const item = paletteFor(node.type);
  const label = (id: string) => design.nodes.find((n) => n.id === id)?.label ?? id;
  const outgoing = design.edges.filter(([a]) => a === node.id);
  const incoming = design.edges.filter(([, b]) => b === node.id);
  const knownKeys = new Set(item.fields.map((f) => f.key));
  const extraProps = Object.entries(node.props ?? {}).filter(
    ([k, v]) => !knownKeys.has(k) && item.props[k] !== v && k !== "hidden",
  );

  return (
    <section className="space-y-4 rounded-xl border border-line bg-panel p-5">
      <div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-faint">
            {item.name}
          </span>
          <button
            onClick={() => select(null)}
            className="font-mono text-xs text-muted hover:text-ink"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <input
          value={node.label}
          maxLength={40}
          onChange={(e) => rename(node.id, e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-panel-2 px-2 py-1.5 font-semibold"
          aria-label="Name"
        />
        <p className="mt-2 text-xs text-muted">{item.hint}</p>
      </div>

      <div className="space-y-4">
        {item.fields.map((f) => (
          <FieldRow
            key={f.key}
            field={f}
            value={node.props?.[f.key]}
            onChange={(v) => setNodeProp(node.id, f.key, v)}
          />
        ))}
      </div>

      {extraProps.length > 0 && (
        <p className="font-mono text-[11px] text-faint">
          Also set from the lesson: {extraProps.map(([k, v]) => `${k}=${String(v)}`).join(", ")}
        </p>
      )}

      {(outgoing.length > 0 || incoming.length > 0) && (
        <div className="space-y-1 text-sm">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-faint">Connections</h3>
          {incoming.map(([a]) => (
            <div key={`in-${a}`} className="flex items-center justify-between">
              <span className="text-muted">← from {label(a)}</span>
              <button
                onClick={() => disconnect(a, node.id)}
                className="font-mono text-xs text-muted hover:text-rose-500"
                aria-label={`Disconnect ${label(a)}`}
              >
                ✕
              </button>
            </div>
          ))}
          {outgoing.map(([, b]) => (
            <div key={`out-${b}`} className="flex items-center justify-between">
              <span className="text-muted">→ to {label(b)}</span>
              <button
                onClick={() => disconnect(node.id, b)}
                className="font-mono text-xs text-muted hover:text-rose-500"
                aria-label={`Disconnect ${label(b)}`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => removeNode(node.id)}
        className="w-full rounded-lg border border-rose-500/40 px-3 py-1.5 font-mono text-xs text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
      >
        Remove {node.label}
      </button>
    </section>
  );
}
