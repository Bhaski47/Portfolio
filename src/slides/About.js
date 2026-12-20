import React, { useEffect, useLayoutEffect, useRef } from "react";
import { scroll } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLocationDot, faServer, faTerminal } from "@fortawesome/free-solid-svg-icons";
import portrait from "../assets/img/pi.webp";
import styles from "../styles/about.module.scss";

const journey = [
  {
    title: "Development internships",
    detail: "UI/UX at StethUP and software development at Techlivz, 2024–25",
  },
  { title: "Desktop Support Engineer", detail: "SM Technologies · Aug 2025–May 2026" },
  { title: "PGDM at LIBA", detail: "Chennai · Class of 2028", current: true },
];

const interests = [
  ["Linux enthusiast", faTerminal],
  ["Homelab tinkerer", faServer],
  ["Chennai", faLocationDot],
];

function LiveDot() {
  return (
    <>
      <span className={styles.liveDot} aria-hidden="true" />
      <span className={styles.srOnly}>currently </span>
    </>
  );
}

function Intro() {
  return (
    <>
      I’m an IT graduate and full-stack developer working with MERN, Spring Boot and Azure,
      now <span className={styles.current}><LiveDot />
        <span className={styles.pursuing}>
          pursuing<span className={styles.shimmer} aria-hidden="true"><span>pursuing</span></span>
        </span>
      </span>{" "}a PGDM (2026–28) at LIBA in Chennai with a focus on FinOps.
      I build the software, and I’m learning to price it.
    </>
  );
}

function Journey() {
  const timelineRef = useRef(null);
  const lineRef = useRef(null);
  const pulseRef = useRef(null);

  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    const nodes = Array.from(timeline.querySelectorAll("[data-journey-node]"));

    function alignThread() {
      const bounds = timeline.getBoundingClientRect();
      const path = nodes.map((node, index) => {
        const rect = node.getBoundingClientRect();
        return `${index === 0 ? "M" : "L"} ${rect.left + rect.width / 2 - bounds.left} ${rect.top + rect.height / 2 - bounds.top}`;
      }).join(" ");
      lineRef.current.setAttribute("d", path);
      pulseRef.current.setAttribute("d", path);
    }

    alignThread();
    const observer = new ResizeObserver(alignThread);
    observer.observe(timeline);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.journey}>
      <h3>My journey</h3>
      <div className={styles.timeline} ref={timelineRef}>
        <svg className={styles.thread} aria-hidden="true">
          <path ref={lineRef} className={styles.drawnThread} pathLength="1" />
          <path ref={pulseRef} className={styles.threadPulse} pathLength="1" />
        </svg>
        <ol className={styles.cards}>
          {journey.map(({ title, detail, current }) => (
            <li key={title}>
              <span className={styles.node} data-journey-node="" aria-hidden="true" />
              <h4>{current && <LiveDot />}{title}</h4>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function sunX(progress) {
  const remainingX = 1 - progress * progress * (3 - 2 * progress);
  const curve = Math.sin(progress * Math.PI) ** 2;
  return `calc(var(--sun-entry-x) * ${remainingX} + var(--sun-curve) * ${curve})`;
}

function sunY(progress) {
  const remainingY = 1 - Math.sin(progress * Math.PI / 2);
  return `calc(var(--sun-entry-y, -100vh) * ${remainingY})`;
}

export default function About() {
  const ref = useRef(null);
  const sunRef = useRef(null);
  useEffect(() => {
    const section = ref.current;
    const observer = new IntersectionObserver(([entry]) => {
      section.dataset.aboutVisible = String(entry.intersectionRatio >= 0.001);
    }, { threshold: 0.001 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const section = ref.current;
    const sun = sunRef.current;
    const frame = sun.parentElement;
    const sunlitElements = [...section.querySelectorAll("[data-sunlit-text]")];

    function measureEntry() {
      const portrait = frame.getBoundingClientRect();
      const restingBottom = portrait.top - section.getBoundingClientRect().top
        + sun.offsetTop + sun.offsetHeight;
      const radius = sun.offsetWidth / 2;
      const centerX = portrait.left + sun.offsetLeft + radius;
      const centerY = portrait.top + sun.offsetTop + radius;
      const textBounds = sunlitElements.map(element => element.getBoundingClientRect());

      // Finish measuring before writing styles, leaving room for the glow.
      section.style.setProperty("--sun-entry-y", `-${Math.ceil(restingBottom + 50)}px`);
      section.style.setProperty("--sun-radius", `${radius}px`);
      sunlitElements.forEach((element, index) => {
        const bounds = textBounds[index];
        element.style.setProperty("--sun-center-x", `${centerX - bounds.left}px`);
        element.style.setProperty("--sun-center-y", `${centerY - bounds.top}px`);
      });
    }

    measureEntry();
    const observer = new ResizeObserver(measureEntry);
    [section, frame.parentElement, sun, ...sunlitElements].forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const section = ref.current;
    const sun = sunRef.current;
    const stacked = window.matchMedia("(max-width: 1024px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop;

    function connect() {
      stop?.();
      if (reduced.matches) return;

      // The stacked portrait is centered. Keep the vertical easing and
      // finish at the same "start 8%" position without any sideways drift.
      if (stacked.matches && window.ViewTimeline && CSS.supports("animation-range", "entry 92%")) {
        const frames = Array.from({ length: 61 }, (_, i) => ({
          transform: `translate3d(0, ${sunY(i / 60)}, 0)`,
        }));
        const animation = sun.animate(frames, {
          timeline: new window.ViewTimeline({ subject: section }),
          rangeStart: "entry 0%",
          rangeEnd: "entry 92%",
          fill: "both",
        });
        stop = () => animation.cancel();
        return;
      }

      // Desktop text masks share the position. Older mobile Safari only
      // needs a local transform, avoiding inherited updates across the section.
      const mobile = stacked.matches;
      const unsubscribe = scroll(progress => {
        if (mobile) {
          sun.style.transform = `translate3d(0, ${sunY(progress)}, 0)`;
        } else {
          section.style.setProperty("--sun-x", sunX(progress));
          section.style.setProperty("--sun-y", sunY(progress));
        }
      }, { target: section, offset: ["start end", "start 8%"] });
      stop = () => {
        unsubscribe();
        sun.style.removeProperty("transform");
        section.style.removeProperty("--sun-x");
        section.style.removeProperty("--sun-y");
      };
    }

    connect();
    stacked.addEventListener("change", connect);
    reduced.addEventListener("change", connect);
    return () => {
      stop?.();
      stacked.removeEventListener("change", connect);
      reduced.removeEventListener("change", connect);
    };
  }, []);

  return (
    <section id="about" className={styles.body} ref={ref} aria-labelledby="about-title">
      <div className={styles.container}>
        <figure className={styles.portrait}>
          <div ref={sunRef} className={styles.sun} aria-hidden="true" />
          <img src={portrait} width="642" height="896" alt="Bhaskar G"
            loading="lazy" decoding="async" />
        </figure>
        <div className={styles.copy}>
          <p className={styles.label} data-sunlit-text="">
            About me<span className={styles.sunlitText} aria-hidden="true">About me</span>
          </p>
          <h2 id="about-title" data-sunlit-text="">
            From Interface <span className={styles.accent}>to API</span>
            <span className={styles.sunlitText} aria-hidden="true">
              From Interface <span className={styles.accent}>to API</span>
            </span>
          </h2>
          <p className={styles.description} data-sunlit-text="">
            <Intro />
            <span className={styles.sunlitText} aria-hidden="true"><Intro /></span>
          </p>
          <Journey />
          <ul className={styles.interests} aria-label="Interests and location">
            {interests.map(([label, icon]) => (
              <li key={label}><FontAwesomeIcon icon={icon} aria-hidden="true" />{label}</li>
            ))}
          </ul>
          <div className={styles.actions}>
            <a className={styles.contact} href="#contact">Get in touch</a>
          </div>
        </div>
      </div>
    </section>
  );
}
