import { useCallback, type PointerEvent } from "react";

export function useSpotlight() {
  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    target.style.setProperty("--mx", `${(event.clientX - rect.left).toFixed(1)}px`);
    target.style.setProperty("--my", `${(event.clientY - rect.top).toFixed(1)}px`);
    target.style.setProperty("--spot-opacity", "1");
  }, []);

  const onPointerLeave = useCallback((event: PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--spot-opacity", "0");
  }, []);

  return { onPointerMove, onPointerLeave };
}

export function useMotionCard(maxTiltDeg = 2.8) {
  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const target = event.currentTarget;
      const rect = target.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const nx = rect.width ? x / rect.width - 0.5 : 0;
      const ny = rect.height ? y / rect.height - 0.5 : 0;
      target.style.setProperty("--mx", `${x.toFixed(1)}px`);
      target.style.setProperty("--my", `${y.toFixed(1)}px`);
      target.style.setProperty("--spot-opacity", "1");
      target.style.setProperty("--tilt-y", `${(nx * maxTiltDeg * 2).toFixed(2)}deg`);
      target.style.setProperty("--tilt-x", `${(-ny * maxTiltDeg * 2).toFixed(2)}deg`);
    },
    [maxTiltDeg],
  );

  const onPointerLeave = useCallback((event: PointerEvent<HTMLElement>) => {
    const target = event.currentTarget;
    target.style.setProperty("--spot-opacity", "0");
    target.style.setProperty("--tilt-x", "0deg");
    target.style.setProperty("--tilt-y", "0deg");
  }, []);

  return { onPointerMove, onPointerLeave };
}
