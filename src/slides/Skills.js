import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useInView } from "framer-motion";
import quillpocket from "../assets/img/quillpocket-workspace.webp";
import styles from "../styles/skills.module.scss";

const stages = [
  {
    title: "Interface",
    tools: [
      ["React", "Builds interfaces", "#61dafb"],
      ["Next.js", "Renders React pages", "#fff"],
    ],
  },
  {
    title: "API",
    tools: [
      ["Node.js", "Runs JavaScript", "#91da81"],
      ["Spring Boot", "Builds Java APIs", "#a9e876"],
    ],
  },
  {
    title: "Data",
    tools: [
      ["MongoDB", "Stores documents", "#72db94"],
      ["MySQL", "Manages SQL tables", "#7cd5ff"],
    ],
  },
  {
    title: "Ship",
    tools: [
      ["Docker", "Runs containers", "#68bdff"],
    ],
  },
];

// One outline set, with the technology names always set in live type.
const marks = {
  React: <>{[0, 60, 120].map(angle => <ellipse key={angle} cx="12" cy="12" rx="11" ry="4.3" transform={`rotate(${angle} 12 12)`} />)}<circle cx="12" cy="12" r="1" /></>,
  "Next.js": <><circle cx="12" cy="12" r="10" /><path d="M8 16V8l11 12M16 8v5" /></>,
  "Node.js": <path d="M12 1 22 6.5v11L12 23 2 17.5v-11ZM8 16V8l8 8V8" />,
  "Spring Boot": <path d="M12 3v9M7 5a9 9 0 1 0 10 0" />,
  MongoDB: <path d="M12 1C3 10 5 16 12 21c7-5 9-11 0-20Zm0 9v13" />,
  MySQL: <><ellipse cx="12" cy="5" rx="9" ry="3.5" /><path d="M3 5v14c0 5 18 5 18 0V5M3 12c0 5 18 5 18 0" /></>,
  Docker: <path d="M2 13h15l2-3 3 2-3 2c-1 8-15 10-17-1Zm2 0V9h12v4M8 13V5h4v8" />,
};

// Milliseconds from the start of a loop. Leave time for both sunset rings.
const sunset = 9750;
const arrivals = [0, 624, 2688, 4752, 6816, sunset];
const fadeTime = 3600;
const duration = sunset + fadeTime + 150;
const hold = 1008;
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribeMotion(update) {
  motionPreference.addEventListener("change", update);
  return () => motionPreference.removeEventListener("change", update);
}
const prefersReducedMotion = () => motionPreference.matches;
const clamp = value => Math.max(0, Math.min(1, value));

// Derive every waypoint in the SVG's local coordinate system, including
// distances along the final curve. Layout reads happen only on resize.
function measure(root) {
  const bounds = root.getBoundingClientRect();
  const center = element => {
    const box = element.getBoundingClientRect();
    return { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top };
  };
  const nodes = Array.from(root.querySelectorAll("[data-node]"), center);
  const sun = root.querySelector("[data-sun]");
  const end = center(sun);
  const radius = sun.getBoundingClientRect().width / 2;
  const last = nodes[nodes.length - 1];
  const vertical = nodes[1].y > nodes[0].y + 1;
  const bend = center(root.querySelector("[data-bend]"));
  const start = vertical ? { x: last.x, y: 0 } : { x: 0, y: last.y };
  const path = root.querySelector("path[data-route]");
  const points = [start, ...nodes];
  const d = points.map(({ x, y }, i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  // Turn inside the empty gutter after Ship, clear of labels and artwork.
  const r = Math.min(Math.abs(end.y - bend.y), (bend.y - last.y) / 3, (bend.x - last.x) / 3);
  const exit = vertical
    ? `V${bend.y - r} q0,${r} ${r},${r} H${end.x - r} q${r},0 ${r},${r} V${end.y}`
    : `H${bend.x - r} q${r},0 ${r},${r} V${bend.y} Q${bend.x},${end.y} ${end.x},${end.y}`;
  path.setAttribute("d", d + exit);
  const total = path.getTotalLength();
  const stops = points.map(point => Math.hypot(point.x - start.x, point.y - start.y));
  return { path, total, end, radius, stops: [...stops, total] };
}

function useRequest(root, running, reduced) {
  const render = useRef(null);
  const elapsed = useRef(0);

  useLayoutEffect(() => {
    const element = root.current;
    const resize = () => {
      render.current = createRenderer(element, measure(element));
      if (!reduced) render.current(elapsed.current);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    element.querySelectorAll("li[data-stage], article").forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [root, reduced]);

  useEffect(() => {
    if (!running || reduced) return;
    let frame, previous;
    function tick(time) {
      if (previous !== undefined) {
        elapsed.current = (elapsed.current + Math.min(time - previous, 64)) % duration;
      }
      previous = time;
      render.current(elapsed.current);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, reduced]);
}

const easeInOut = t => t * t * (3 - 2 * t);

function createRenderer(root, { path, total, end, radius, stops }) {
  const light = root.querySelector("use:last-child");
  const stages = [...root.querySelectorAll("[data-stage]")];
  const dot = root.querySelector("[data-dot]");
  const checkpoints = arrivals.slice(1, -1);
  const project = root.querySelector("article");
  const glow = root.querySelector("[data-glow]");
  let previous, step;
  let lastLength, point;

  return elapsed => {
    // Hold at each port to highlight its tools, then ease to the next port.
    const index = checkpoints.reduce((n, time) => n + Number(elapsed >= time), 0);
    const local = elapsed - arrivals[index];
    const delay = index === stages.length ? hold / 2 : index ? hold : 0;
    const transit = arrivals[index + 1] - arrivals[index] - delay;
    const t = clamp((local - delay) / transit);
    const ease = easeInOut(t);
    const length = stops[index] + (stops[index + 1] - stops[index]) * ease;
    // During each hold only the fades and card highlights need to advance.
    if (length !== lastLength) {
      lastLength = length;
      point = path.getPointAtLength(length);
      light.style.strokeDashoffset = 1 - length / total;
      dot.style.transform = `translate3d(${point.x}px,${point.y}px,0)`;
    }
    const { x, y } = point;
    light.style.opacity = easeInOut(clamp((duration - elapsed) / 1750));
    dot.style.opacity = easeInOut(clamp(Math.min(elapsed / 192, (sunset + 900 - elapsed) / 900)));

    // Start at the rim as the dot slips behind the sun. Use the path clock
    // for the entire fade so the next loop always starts at zero brightness.
    const distance = Math.hypot(x - end.x, y - end.y);
    const arrived = index === stages.length && distance <= radius;
    if (arrived || previous === -1 || previous === undefined) {
      const rise = arrived ? easeInOut(clamp(1 - distance / radius)) : 0;
      const fade = easeInOut(clamp((elapsed - sunset) / fadeTime));
      glow.style.opacity = rise * (1 - fade);
      glow.style.transform = `scale(${.55 + .45 * rise + .22 * fade})`;
    }
    const active = arrived ? -1 : index - 1;
    const second = local >= 480;
    if (active === previous && second === step) return;
    previous = active;
    step = second;
    stages.forEach((el, i) => {
      el.dataset.lit = String(i === active);
      el.dataset.second = String(i === active && second);
    });
    project.dataset.lit = String(arrived);
  };
}

export default function Skills() {
  const flow = useRef(null);
  const visible = useInView(flow);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion);
  useRequest(flow, visible, reduced);

  return (
    <section id="skills" className={styles.body} aria-labelledby="skills-title">
      <div className={styles.container}>
        <header className={styles.intro}>
          <div>
            <p className={styles.label}>Skills</p>
            <h2 id="skills-title">From UI <span>to data</span></h2>
          </div>
        </header>
        <div ref={flow} id="skills-flow" className={styles.flow}
          data-reduced={!!reduced} data-visible={visible}>
          <svg className={styles.track} aria-hidden="true">
            <defs><path id="skills-request" data-route="" pathLength="1" /></defs>
            <use href="#skills-request" />
            <use href="#skills-request" className={styles.light} />
          </svg>
          <span className={styles.dot} data-dot="" aria-hidden="true" />
          <ol className={styles.stages} aria-label="Request stages">
            {stages.map(({title, tools}) => (
              <li key={title} className={styles.stage} data-stage="">
                <h3>{title}</h3>
                <span className={styles.node} data-node="" aria-hidden="true" />
                <ul>
                  {tools.map(([name, description, color]) => (
                    <li key={name} style={{ "--brand": color }}>
                      <svg aria-hidden="true" viewBox="0 0 24 24">{marks[name]}</svg>
                      <div><strong>{name}</strong><p>{description}</p></div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className={styles.bend} data-bend="" aria-hidden="true" />
          <article className={styles.project}>
            <div className={styles.copy}>
              <p className={styles.status}>Currently working on</p>
              <h3>QuillPocket</h3>
              <p className={styles.description}>A workspace for notes, tasks, and calendar planning.</p>
              <p className={styles.stack}>Next.js · Spring Boot · MySQL</p>
              <div className={styles.links}>
                <a href="https://quillpocket.vercel.app/">Try QuillPocket <span aria-hidden="true">↗</span></a>
                <a href="https://github.com/Bhaski47/QuillPocket">View source <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <div className={styles.frame}>
              <img src={quillpocket} width="1054" height="496"
                alt="QuillPocket notes list and an open note" loading="lazy" decoding="async" />
            </div>
            <div className={styles.scene} aria-hidden="true">
              <span className={styles.sun} data-sun="">
                <span className={styles.glow} data-glow="" />
                <span className={styles.ripple} />
              </span>
              <span className={styles.terrain}>
                <span className={styles.ridge} />
                <span className={styles.peak} />
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
