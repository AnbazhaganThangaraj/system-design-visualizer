import { motion } from "framer-motion";
import type { NodeSnapshot, NodeSpec, NodeType, Props, Tone } from "../../engine/types";
import { NODE_SIZE } from "./geometry";

interface NodeProps {
  spec: NodeSpec;
  snap: NodeSnapshot | undefined;
  props: Props;
  highlighted: boolean;
}

type Health = "idle" | "ok" | "busy" | "over" | "down";

const TONE_FILL: Record<Tone, string> = {
  good: "#10b981",
  warn: "#f59e0b",
  bad: "#e11d48",
  neutral: "#64748b",
};

const HAS_LOAD = new Set<NodeType>(["server", "service", "app"]);

function health(spec: NodeSpec, snap: NodeSnapshot | undefined): Health {
  if (!snap) return "idle";
  if (snap.down) return "down";
  if (spec.type === "queue") {
    const frac = snap.queued / Math.max(1, snap.queueLimit);
    return frac >= 0.9 ? "over" : frac >= 0.3 ? "busy" : snap.queued > 0 ? "ok" : "idle";
  }
  if (spec.type === "cache") {
    const hr = snap.extra?.hitRate ?? 0;
    return !snap.badge || snap.badge === "cache off" || snap.badge === "hit rate —"
      ? "idle"
      : hr >= 0.7
        ? "ok"
        : "busy";
  }
  if (!HAS_LOAD.has(spec.type)) return "idle";
  if (snap.queued > 0 && snap.queued >= snap.queueLimit * 0.75) return "over";
  if (snap.queued > 0 || snap.utilization >= 0.9) return "busy";
  if (snap.utilization > 0) return "ok";
  return "idle";
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

function subtitle(spec: NodeSpec, snap: NodeSnapshot | undefined, p: Props): string {
  if (snap?.down) return "offline";
  switch (spec.type) {
    case "client":
      return `${p.rps ?? 0} req/s`;
    case "loadBalancer":
      return String(p.strategy ?? "round-robin").replace("-", " ");
    case "server":
      return `${snap?.active ?? 0}/${p.capacity ?? 1} busy · ${p.serviceMs} ms`;
    case "app":
      return `${snap?.active ?? 0}/${p.capacity ?? 1} threads`;
    case "service": {
      const bits = [`${p.serviceMs} ms`];
      if (Number(p.slowRate ?? 0) > 0) bits.push(`${pct(Number(p.slowRate))} slow`);
      if (Number(p.failRate ?? 0) > 0) bits.push(`${pct(Number(p.failRate))} errors`);
      return bits.join(" · ");
    }
    case "rateLimiter":
      return p.enabled ? `burst ${p.burst}` : "letting everything through";
    case "cache": {
      if (p.decorative) return "shared by all servers";
      if (!p.enabled) return "bypassed";
      const ttl = Number(p.ttlMs ?? 0);
      return `${snap?.extra?.entries ?? 0}/${p.size} keys · TTL ${ttl >= 1000 ? `${ttl / 1000} s` : `${ttl} ms`}`;
    }
    case "queue":
      return `max ${p.queueLimit} · ${p.maxRetries} retries`;
  }
}

function Icon({ type, color }: { type: NodeType; color: string }) {
  switch (type) {
    case "client":
      return (
        <g fill={color}>
          <circle cx={-8} cy={-3} r={3.2} />
          <circle cx={0} cy={-5} r={3.6} />
          <circle cx={8} cy={-3} r={3.2} />
          <path d="M-14 6a6 5 0 0 1 12 0zM-6 6a6 6 0 0 1 12 0zM2 6a6 5 0 0 1 12 0z" />
        </g>
      );
    case "loadBalancer":
      return (
        <g stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round">
          <path d="M-12 0H-3M-3 0L10 -8M-3 0H10M-3 0L10 8" />
          <circle cx={-12} cy={0} r={2} fill={color} />
        </g>
      );
    case "app":
      return (
        <g stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round">
          <path d="M-10 -6l10 -5l10 5v12l-10 5l-10 -5z" />
          <path d="M-10 -6l10 5l10 -5M0 -1v12" />
        </g>
      );
    case "service":
      return (
        <g stroke={color} strokeWidth={1.6} fill="none">
          <rect x={-11} y={-8} width={22} height={16} rx={3} />
          <path d="M-11 -3H11M-7 3h5" />
        </g>
      );
    case "cache":
      return (
        <g stroke={color} strokeWidth={1.7} fill="none" strokeLinejoin="round">
          <path d="M2 -11L-7 2h7l-2 9l9 -13h-7z" />
        </g>
      );
    case "queue":
      return (
        <g stroke={color} strokeWidth={1.6} fill="none">
          <rect x={-12} y={-6} width={6} height={12} rx={1.5} />
          <rect x={-3} y={-6} width={6} height={12} rx={1.5} />
          <rect x={6} y={-6} width={6} height={12} rx={1.5} fill={color} fillOpacity={0.35} />
        </g>
      );
    case "rateLimiter":
      return (
        <g stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round">
          <path d="M-11 5a11 11 0 0 1 22 0" />
          <path d="M0 5L6 -3" />
          <circle cx={0} cy={5} r={1.6} fill={color} />
        </g>
      );
    default:
      return (
        <g stroke={color} strokeWidth={1.6} fill="none">
          <rect x={-10} y={-9} width={20} height={7} rx={1.5} />
          <rect x={-10} y={1} width={20} height={7} rx={1.5} />
          <circle cx={-6} cy={-5.5} r={1} fill={color} />
          <circle cx={-6} cy={4.5} r={1} fill={color} />
        </g>
      );
  }
}

export function NodeView({ spec, snap, props, highlighted }: NodeProps) {
  const { w, h } = NODE_SIZE[spec.type];
  const state = health(spec, snap);
  const [x, y] = spec.pos;
  const showLoad = HAS_LOAD.has(spec.type) && snap && !snap.down;
  const queueLimit = snap?.queueLimit ?? 0;
  const queueFrac = queueLimit > 0 ? (snap?.queued ?? 0) / queueLimit : 0;
  const barW = w - 28;
  const util = snap?.utilization ?? 0;
  const loadTone: Tone = util >= 0.95 ? "bad" : util >= 0.75 ? "warn" : "good";

  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: state === "down" ? 0.6 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <g transform={`translate(${x} ${y})`}>
        {highlighted && (
          <motion.rect
            x={-w / 2 - 7}
            y={-h / 2 - 7}
            width={w + 14}
            height={h + 14}
            rx={16}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.25, 0.9, 0.25] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          />
        )}
        <rect
          className="node-shape"
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={12}
          strokeWidth={1.8}
          style={{ fill: `var(--h-${state}-f)`, stroke: `var(--h-${state}-s)` }}
        />
        {state === "over" && (
          <motion.rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={12}
            fill="none"
            stroke="#f43f5e"
            animate={{ strokeWidth: [1.5, 6, 1.5], opacity: [0.8, 0, 0.8] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        )}
        <g transform={`translate(${-w / 2 + 22} ${-h / 2 + 22})`}>
          <Icon type={spec.type} color={`var(--h-${state === "idle" ? "idle" : state}-s)`} />
        </g>
        <text x={-w / 2 + 40} y={-h / 2 + 26} className="fill-ink text-[13px] font-semibold">
          {spec.label}
        </text>
        <text x={-w / 2 + 14} y={-h / 2 + 50} className="fill-muted font-mono text-[10.5px]">
          {subtitle(spec, snap, props)}
        </text>

        {((showLoad && queueLimit > 0) || (spec.type === "queue" && snap && !snap.down)) && (
          <g transform={`translate(${-w / 2 + 14} ${h / 2 - 22})`}>
            <text y={-3} className="fill-faint font-mono text-[9px] uppercase tracking-wider">
              {spec.type === "queue" ? "backlog" : "queue"} {snap!.queued}/{queueLimit}
            </text>
            <rect y={2} width={barW} height={5} rx={2.5} fill="var(--line)" />
            <motion.rect
              y={2}
              height={5}
              rx={2.5}
              animate={{
                width: Math.max(0, barW * queueFrac),
                fill: queueFrac >= 0.75 ? "#f43f5e" : queueFrac > 0 ? "#f59e0b" : "#10b981",
              }}
              transition={{ duration: 0.2 }}
            />
          </g>
        )}

        {/* Load pill above the node */}
        {showLoad && (
          <g transform={`translate(${-w / 2 + 4} ${-h / 2 - 16})`}>
            <rect width={74} height={20} rx={10} fill="var(--panel)" stroke="var(--line)" />
            <rect x={8} y={7.5} width={30} height={5} rx={2.5} fill="var(--line)" />
            <rect x={8} y={7.5} width={30 * util} height={5} rx={2.5} fill={TONE_FILL[loadTone]} />
            <text
              x={66}
              y={14}
              textAnchor="end"
              className="fill-ink font-mono text-[10px] font-semibold"
            >
              {pct(util)}
            </text>
          </g>
        )}

        {/* Status pill below the node (breaker state, servers in rotation, limit) */}
        {snap?.badge && (
          <g transform={`translate(0 ${h / 2 + 16})`}>
            <rect
              x={-(snap.badge.length * 6.2 + 20) / 2}
              y={-10}
              width={snap.badge.length * 6.2 + 20}
              height={20}
              rx={10}
              fill={TONE_FILL[snap.badgeTone ?? "neutral"]}
              fillOpacity={0.15}
              stroke={TONE_FILL[snap.badgeTone ?? "neutral"]}
            />
            <text
              textAnchor="middle"
              y={4}
              className="fill-ink font-mono text-[10.5px] font-semibold"
            >
              {snap.badge}
            </text>
          </g>
        )}

        {snap?.down && (
          <g stroke="#f43f5e" strokeWidth={3} strokeLinecap="round">
            <path d={`M${w / 2 - 30} ${-h / 2 + 14}l14 14M${w / 2 - 16} ${-h / 2 + 14}l-14 14`} />
          </g>
        )}

        {(snap?.dropped ?? 0) > 0 && (
          <g>
            <motion.rect
              key={snap?.dropped}
              x={w / 2 - 54}
              y={-h / 2 - 16}
              width={54}
              height={20}
              rx={10}
              initial={{ fill: "#fda4af" }}
              animate={{ fill: "#e11d48" }}
              transition={{ duration: 0.35 }}
            />
            <text
              x={w / 2 - 27}
              y={-h / 2 - 2}
              textAnchor="middle"
              className="fill-white font-mono text-[10.5px] font-semibold"
            >
              ✕ {snap?.dropped}
            </text>
          </g>
        )}
      </g>
    </motion.g>
  );
}
