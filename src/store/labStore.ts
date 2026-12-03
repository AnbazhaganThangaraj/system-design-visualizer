import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { NodeType, PropValue } from "../engine/types";
import { VIEW_H, VIEW_W } from "../components/canvas/geometry";
import { connectError, designToLesson, MAX_NODES, nextId, type Design } from "../lab/design";
import { paletteFor } from "../lab/palette";
import { TEMPLATES } from "../lab/templates";
import { useSimulationStore } from "./simulationStore";

interface LabState {
  design: Design;
  selected: string | null;
  /** Short message after a refused action, e.g. an invalid connection. */
  notice: string | null;
  setDesign(design: Design): void;
  /** Rebuild the simulation from the current design (structure or layout changed). */
  rebuild(): void;
  addNode(type: NodeType): void;
  removeNode(id: string): void;
  moveNode(id: string, pos: [number, number]): void;
  connect(from: string, to: string): boolean;
  disconnect(from: string, to: string): void;
  setNodeProp(id: string, key: string, value: PropValue): void;
  rename(id: string, label: string): void;
  setTitle(title: string): void;
  select(id: string | null): void;
  setNotice(notice: string | null): void;
}

const clampPos = ([x, y]: [number, number]): [number, number] => [
  Math.round(Math.min(VIEW_W - 90, Math.max(90, x))),
  Math.round(Math.min(VIEW_H - 50, Math.max(50, y))),
];

/** The open spot furthest from existing nodes, preferring the middle of the canvas. */
function freeSpot(design: Design): [number, number] {
  let best: [number, number] = [400, 210];
  let bestScore = -Infinity;
  for (let x = 130; x <= VIEW_W - 130; x += 90)
    for (let y = 70; y <= VIEW_H - 70; y += 70) {
      const nearest = Math.min(
        Infinity,
        ...design.nodes.map((n) => Math.hypot((n.pos[0] - x) / 1.6, n.pos[1] - y)),
      );
      const score = Math.min(nearest, 140) - Math.abs(x - 400) * 0.05 - Math.abs(y - 210) * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = [x, y];
      }
    }
  return clampPos(best);
}

export const useLabStore = create<LabState>()(
  persist(
    (set, get) => {
      const update = (design: Design, rebuild = true) => {
        set({ design });
        if (rebuild) get().rebuild();
      };
      return {
        design: TEMPLATES.find((t) => t.id === "web")!.design,
        selected: null,
        notice: null,

        setDesign(design) {
          set({ design, selected: null, notice: null });
          get().rebuild();
        },

        rebuild() {
          useSimulationStore.getState().load(designToLesson(get().design));
        },

        addNode(type) {
          const { design } = get();
          if (design.nodes.length >= MAX_NODES) {
            set({ notice: `Designs can have up to ${MAX_NODES} nodes.` });
            return;
          }
          const item = paletteFor(type);
          const id = nextId(design, type);
          const pos = freeSpot(design);
          const sameType = design.nodes.filter((x) => x.type === type).length;
          const label = sameType ? `${item.label} ${sameType + 1}` : item.label;
          update({
            ...design,
            nodes: [...design.nodes, { id, type, label, pos, props: { ...item.props } }],
          });
          set({ selected: id, notice: null });
        },

        removeNode(id) {
          const { design } = get();
          update({
            ...design,
            nodes: design.nodes.filter((n) => n.id !== id),
            edges: design.edges.filter(([a, b]) => a !== id && b !== id),
          });
          set({ selected: null });
        },

        moveNode(id, pos) {
          const { design } = get();
          update({
            ...design,
            nodes: design.nodes.map((n) => (n.id === id ? { ...n, pos: clampPos(pos) } : n)),
          });
        },

        connect(from, to) {
          const { design } = get();
          const error = connectError(design, from, to);
          if (error) {
            set({ notice: error });
            return false;
          }
          update({ ...design, edges: [...design.edges, [from, to]] });
          set({ notice: null });
          return true;
        },

        disconnect(from, to) {
          const { design } = get();
          update({ ...design, edges: design.edges.filter(([a, b]) => !(a === from && b === to)) });
        },

        setNodeProp(id, key, value) {
          const { design } = get();
          update(
            {
              ...design,
              nodes: design.nodes.map((n) =>
                n.id === id ? { ...n, props: { ...(n.props ?? {}), [key]: value } } : n,
              ),
            },
            false,
          );
          // Live change: no restart.
          useSimulationStore.getState().setProp(`${id}.${key}`, value);
        },

        rename(id, label) {
          const { design } = get();
          update(
            { ...design, nodes: design.nodes.map((n) => (n.id === id ? { ...n, label } : n)) },
            false,
          );
          const sim = useSimulationStore.getState().sim;
          const spec = sim?.scenario.nodes.find((n) => n.id === id);
          if (spec) spec.label = label;
          useSimulationStore.setState((s) => ({ propsVersion: s.propsVersion + 1 }));
        },

        setTitle(title) {
          set({ design: { ...get().design, title } });
        },

        select(id) {
          set({ selected: id });
        },

        setNotice(notice) {
          set({ notice });
        },
      };
    },
    { name: "sdv-design-lab", partialize: (s) => ({ design: s.design }) },
  ),
);
