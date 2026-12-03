import { useEffect } from "react";
import { useSimulationStore } from "../store/simulationStore";

const PUBLISH_EVERY_MS = 100;

/** Drives the engine with requestAnimationFrame and publishes a snapshot ~10×/s. */
export function useSimulationLoop() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let sincePublish = 0;

    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      const { sim, running, publish } = useSimulationStore.getState();
      if (sim && running) sim.advance(dt);
      sincePublish += dt;
      if (sincePublish >= PUBLISH_EVERY_MS) {
        sincePublish = 0;
        publish();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
}
