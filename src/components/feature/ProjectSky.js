import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import stars from "../../assets/img/star.jpg";
import trail from "../../assets/img/project-trail.webp";
import styles from "../../styles/works.module.scss";

const evening = [[0, "#231030e6"], [.44, "#351744ee"], [.78, "#713657f0"], [1, "#281433"]];
const night = [[0, "#04061866"], [.7, "#080b2b99"], [1, "#151432e6"]];

// Combine each gradient with the same centered cover crop once. Scroll only
// changes the opacity of the upper sky, never the pixels in either canvas.
function paint(canvas, image, width, height, stops) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return false;
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  return true;
}

// The ridge never changes shape. Cache its two overlapping crops and colour
// filter at source resolution, keeping the CSS version until the cache is ready.
export function ProjectRidge() {
  const ridge = useRef(null);
  useEffect(() => {
    const element = ridge.current;
    const canvas = element.firstElementChild;
    const ctx = canvas.getContext("2d");
    if (!ctx || !("filter" in ctx)) return;
    const image = new Image();
    image.onload = () => {
      const w = canvas.width = image.width;
      const h = canvas.height = image.height / 4;
      const crop = document.createElement("canvas");
      crop.width = w;
      crop.height = h;
      const layer = crop.getContext("2d");
      if (!layer) return;
      layer.drawImage(image, -w, -3 * h, 2 * w, 4 * h);
      const mask = layer.createLinearGradient(0, 0, w, 0);
      mask.addColorStop(.35, "transparent");
      mask.addColorStop(.46, "black");
      mask.addColorStop(.54, "black");
      mask.addColorStop(.65, "transparent");
      layer.globalCompositeOperation = "destination-in";
      layer.fillStyle = mask;
      layer.fillRect(0, 0, w, h);
      layer.globalCompositeOperation = "destination-over";
      layer.drawImage(image, 0, -3 * h);
      ctx.filter = getComputedStyle(element).filter;
      ctx.drawImage(crop, 0, 0);
      element.dataset.ready = "true";
    };
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      image.src = trail;
    }, { rootMargin: "100% 0px" });
    near.observe(element);
    return () => {
      image.onload = null;
      near.disconnect();
    };
  }, []);
  return <div className={styles.mountains} ref={ridge} aria-hidden="true"><canvas /></div>;
}

export default function ProjectSky({ opacity }) {
  const sky = useRef(null);
  useEffect(() => {
    const element = sky.current;
    const [base, overlay] = element.children;
    const image = new Image();
    let repaint;
    function render({ width, height }) {
      if (!width || !height) return;
      // No need to rasterize beyond the source image's resolution.
      const scale = Math.min(window.devicePixelRatio, image.width / width, image.height / height);
      const w = Math.round(width * scale);
      const h = Math.round(height * scale);
      element.dataset.ready = String(paint(base, image, w, h, evening)
        && paint(overlay, image, w, h, night));
    }
    const size = new ResizeObserver(([{ contentRect }]) => {
      // Only a real layout resize (for example, rotation) changes the sky.
      // Coalesce those changes before reallocating both canvases.
      window.clearTimeout(repaint);
      if (element.dataset.ready === "true") {
        repaint = window.setTimeout(() => render(contentRect), 120);
      } else {
        render(contentRect);
      }
    });
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      image.onload = () => size.observe(element);
      image.src = stars;
    }, { rootMargin: "100% 0px" });
    near.observe(element);
    return () => {
      image.onload = null;
      window.clearTimeout(repaint);
      near.disconnect();
      size.disconnect();
    };
  }, []);

  return (
    <div className={styles.sky} ref={sky} aria-hidden="true">
      <canvas />
      <motion.canvas style={{ opacity }} />
    </div>
  );
}
