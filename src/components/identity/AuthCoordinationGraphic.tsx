import { useEffect, useRef, type CSSProperties } from "react";
import KCharacter from "../companion/KCharacter";
import type { KSkinId } from "../../features/companion/kCompanionSkins";

const cast: Array<{
  x: number;
  y: number;
  size: number;
  entry: number;
  tilt: number;
  delay: number;
  light: string;
  dark: string;
  skin: KSkinId;
}> = [
  { x: 27, y: 21, size: 39, entry: -40, tilt: 6, delay: 0, light: "#2b3240", dark: "#11151d", skin: "obsidian" },
  { x: 11, y: 22, size: 28, entry: -45, tilt: -6, delay: 0.08, light: "#3b82f6", dark: "#1d4ed8", skin: "cobalt" },
  { x: 48, y: 35, size: 34, entry: 45, tilt: 6, delay: 0.14, light: "#14b8a6", dark: "#0f766e", skin: "lagoon" },
  { x: 65, y: 26, size: 24, entry: 50, tilt: 8, delay: 0.2, light: "#fb923c", dark: "#c2410c", skin: "citrus" },
];

export default function AuthCoordinationGraphic() {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = scene.current!;
    const lid = root.querySelector(".lid")!;
    const eyes = root.querySelectorAll<HTMLElement>(".k-eyes");
    let pointer: PointerEvent | null = null;
    let frame = 0;
    let ready = false;
    function look() {
      frame = 0;
      const screen = lid.getBoundingClientRect();
      const x = ready && pointer ? pointer.clientX : screen.left + screen.width / 2;
      const y = ready && pointer ? pointer.clientY : screen.top + screen.height / 2;
      for (const eye of eyes) {
        const box = eye.getBoundingClientRect();
        const dx = x - box.left - box.width / 2;
        const dy = y - box.top - box.height / 2;
        const distance = Math.max(28, Math.hypot(dx, dy));
        eye.style.setProperty("--eye-x", dx / distance * box.width * .094 + "px");
        eye.style.setProperty("--eye-y", dy / distance * box.height * .19 + "px");
      }
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(look); }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      pointer = event;
      if (ready) schedule();
    }
    function leave(event: PointerEvent) {
      if (!event.relatedTarget) { pointer = null; schedule(); }
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const open = window.setTimeout(schedule, reduced ? 0 : 280);
    const gather = window.setTimeout(() => { ready = true; schedule(); }, reduced ? 0 : 520);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", leave);
    window.addEventListener("resize", schedule);
    return () => {
      clearTimeout(open);
      clearTimeout(gather);
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", leave);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div ref={scene} className="auth-ensemble" role="img" aria-label="四个 K 围看笔记本电脑">
      <div className="floor" />
      {cast.map(({ x, y, size, entry, tilt, delay, light, dark, skin }, i) => (
        <div key={light} className={i === 0 ? "player lead" : "player"} style={{
          "--x": x + "%", "--y": y + "%", "--size": size + "%", "--dx": entry + "%",
          "--tilt": tilt + "deg", "--delay": delay + "s", "--light": light, "--dark": dark,
        } as CSSProperties}>
          <KCharacter phase="idle" skin={skin} interactive />
        </div>
      ))}
      <div className="notebook"><div className="chassis"><div className="base" /><div className="lid" /></div></div>
    </div>
  );
}
