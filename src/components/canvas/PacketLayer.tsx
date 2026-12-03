import { useEffect, useRef } from "react";
import { packetEdge } from "../../engine/Simulation";
import type { Packet } from "../../engine/types";
import { PACKET_COLORS } from "./packetColors";
import { useSimulationStore } from "../../store/simulationStore";

const SVG_NS = "http://www.w3.org/2000/svg";

function colorOf(p: Packet): string {
  if (p.kind === "healthCheck") return PACKET_COLORS.healthCheck;
  if (p.status === "response") {
    if (!p.ok) return PACKET_COLORS.failed;
    return p.stale ? PACKET_COLORS.stale : PACKET_COLORS.response;
  }
  return p.kind === "retry" ? PACKET_COLORS.retry : PACKET_COLORS.request;
}

/**
 * Draws every in-flight packet. Runs its own rAF loop and writes SVG attributes
 * directly through a ref, so moving dots never trigger a React render.
 */
export function PacketLayer() {
  const groupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const pool: SVGCircleElement[] = [];
    let raf = 0;

    const frame = () => {
      const sim = useSimulationStore.getState().sim;
      const packets = sim?.packets ?? [];
      while (pool.length < packets.length) {
        const c = document.createElementNS(SVG_NS, "circle");
        group.appendChild(c);
        pool.push(c);
      }
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        const p = packets[i];
        if (!p || !sim) {
          c.setAttribute("visibility", "hidden");
          continue;
        }
        const [fromId, toId] = packetEdge(p);
        const a = sim.node(fromId).spec.pos;
        const b = sim.node(toId).spec.pos;
        const t = Math.min(1, p.progress);
        c.setAttribute("cx", String(a[0] + (b[0] - a[0]) * t));
        c.setAttribute("cy", String(a[1] + (b[1] - a[1]) * t));
        c.setAttribute("fill", colorOf(p));
        c.setAttribute("r", p.kind === "healthCheck" ? "3" : p.abandoned ? "3.5" : "4.5");
        c.setAttribute("opacity", p.abandoned ? "0.4" : "1");
        c.setAttribute("visibility", "visible");
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      for (const c of pool) c.remove();
    };
  }, []);

  return <g ref={groupRef} style={{ pointerEvents: "none" }} />;
}
