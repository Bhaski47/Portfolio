import { useLayoutEffect, useRef } from "react";
import styles from "../../styles/starfield.module.scss";

// Original tile coordinates (%), inner radius (px), and alpha.
const stars = [
  [9, 24, 5, 0x50], [34, 13, 7, 0x40], [76, 71, 6, 0x29],
  [51, 85, 4, 0x3d], [19, 66, 3, 0x54], [61, 35, 3, 0x4d],
  [91, 43, 3, 0x3f], [43, 51, 2, 0x40], [14, 93, 2, 0x35],
  [85, 8, 2, 0x42], [3, 77, 1, 0x36], [7, 7, 1, 0x4a],
  [23, 35, 1, 0x30], [25, 53, 1, 0x32], [39, 73, 1, 0x4a],
  [48, 5, 1, 0x25], [55, 57, 1, 0x33], [62, 94, 1, 0x4a],
  [67, 19, 1, 0x40], [71, 48, 1, 0x27], [81, 31, 1, 0x48],
  [87, 80, 1, 0x34], [96, 92, 1, 0x36], [29, 84, 2, 0x56],
  [57, 16, 2, 0x58], [78, 56, 2, 0x53], [97, 20, 2, 0x50],
  [12, 45, 1, 0x44], [31, 28, 1, 0x48], [46, 32, 1, 0x45],
  [58, 74, 1, 0x42], [68, 65, 1, 0x49], [83, 96, 1, 0x42],
  [93, 61, 1, 0x46],
];

// Rasterize one repeat instead of blending 34 full-size layers while scrolling.
function createTile(scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(713 * scale);
  canvas.height = Math.round(420 * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "none";
  ctx.scale(canvas.width / 713, canvas.height / 420);
  for (const [left, top, radius, alpha] of stars) {
    const x = 713 * left / 100;
    const y = 420 * top / 100;
    const edge = radius + 1;
    const gradient = ctx.createRadialGradient(x, y, radius, x, y, edge);
    gradient.addColorStop(0, `rgba(223,216,239,${alpha / 255})`);
    gradient.addColorStop(1, "rgba(223,216,239,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - edge, y - edge, edge * 2, edge * 2);
  }
  return `url(${canvas.toDataURL()})`;
}

// The haze is stationary above the drifting tile. A small texture suffices
// for these two smooth gradients, even on a high-density screen.
function paintHaze(canvas, width, height) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const angle = 110 * Math.PI / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const length = dx * width + dy * height;
  const x = dx * length;
  const y = dy * length;
  ctx.save();
  ctx.scale(canvas.width / width, canvas.height / height);
  const tint = ctx.createLinearGradient(
    (width - x) / 2, (height - y) / 2,
    (width + x) / 2, (height + y) / 2
  );
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = tint;
  tint.addColorStop(.06, "#201c4560");
  tint.addColorStop(.7, "#110d23b3");
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.scale(canvas.width * .92, canvas.height);
  const glow = ctx.createRadialGradient(1, 1, 0, 1, 1, .36 * Math.SQRT2);
  glow.addColorStop(0, "#96336a70");
  glow.addColorStop(1, "#96336a00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1 / .92, 1);
  ctx.restore();
}

export default function Starfield() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const element = ref.current;
    function update() {
      const scale = window.devicePixelRatio;
      if (element.dataset.scale === String(scale)) return;
      element.style.setProperty("--star-tile", createTile(scale));
      element.dataset.scale = scale;
    }
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) paintHaze(element.firstElementChild, width, height);
    });
    observer.observe(element);
    update();
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div ref={ref} className={styles.backdrop} aria-hidden="true">
      <canvas width="512" height="512" />
    </div>
  );
}
