import React, { useEffect, useRef, useState } from "react";
import {
  motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform,
} from "framer-motion";
import ProjectSky, { ProjectRidge } from "../components/feature/ProjectSky";
import quill from "../assets/img/quillpocket-workspace.webp";
import artista from "../assets/img/artista.webp";
import dashboard from "../assets/img/Clinic Management/dashboard.png";
import login from "../assets/img/Clinic Management/login.png";
import billing from "../assets/img/Clinic Management/billing.png";
import styles from "../styles/works.module.scss";

const nativeSky = CSS.supports("animation-timeline: --projects") && CSS.supports("animation-range: contain");

const projects = [
  {
    title: "QuillPocket",
    tools: ["Next.js", "React", "TypeScript", "Java", "Spring Boot", "MySQL"],
    description: "I paired a notes editor with a task calendar. You can tag notes by topic and pin the ones you use most.",
    images: [[quill, "Notes list and editor"]],
    repo: "QuillPocket",
    url: "https://quillpocket.vercel.app/",
  },
  {
    title: "Clinic Management",
    tools: ["React", "Axios", "Node.js", "Express", "MongoDB", "Mongoose"],
    description: "Receptionists can register a patient, pull up their record and prepare a bill from one dashboard.",
    images: [[dashboard, "Patient records"], [billing, "Billing"], [login, "Sign in"]],
    repo: "Clinic-Management",
    url: "https://careclinic-three.vercel.app/",
  },
  {
    title: "Artista",
    tools: ["HTML", "CSS", "JavaScript"],
    description: "I made this site for SVCE’s IT student association. Students can explore the club’s events and meet the team.",
    images: [[artista, "Association of Information Technology homepage"]],
    repo: "Artista",
    url: "https://artista-inky.vercel.app/",
  },
];

function Preview({ project, selected }) {
  const [slide, setSlide] = useState(0);
  return (
    <div className={styles.preview} aria-hidden={!selected}>
      {project.images.map(([image, label], index) => (
        <img key={image} src={image} alt={project.title + " — " + label}
          aria-hidden={slide !== index} loading="lazy" decoding="async" />
      ))}
      {project.images.length > 1 && selected && (
        <div className={styles.slides}>
          {project.images.map(([, label], index) => (
            <button key={label} type="button" aria-label={label}
              aria-pressed={index === slide} onClick={() => setSlide(index)} />
          ))}
        </div>
      )}
    </div>
  );
}

function ShootingStar({ visible }) {
  const star = useRef(null);

  useEffect(() => {
    const element = star.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer, flight;

    function launch() {
      const rightward = Math.random() < .5;
      const start = 8 + Math.random() * 54;
      const angle = 12 + Math.random() * 24;
      const distance = 16 + Math.random() * 17;
      element.style.left = (rightward ? start : 100 - start) + "%";
      element.style.top = (3 + Math.random() * 31) + "%";
      const rotation = "rotate(" + (rightward ? angle : 180 - angle) + "deg)";
      flight = element.animate([
        { transform: rotation + " translateX(0)", opacity: 0 },
        { opacity: 1, offset: .18 },
        { transform: rotation + " translateX(" + distance + "vw)", opacity: 0 },
      ], { duration: 850 + Math.random() * 650, easing: "ease-out" });
      timer = window.setTimeout(launch, 3500 + Math.random() * 7000);
    }

    function stop() {
      window.clearTimeout(timer);
      flight?.cancel();
    }

    function schedule() {
      stop();
      if (visible && !document.hidden && !preference.matches) {
        timer = window.setTimeout(launch, 650 + Math.random() * 1500);
      }
    }

    schedule();
    document.addEventListener("visibilitychange", schedule);
    preference.addEventListener("change", schedule);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", schedule);
      preference.removeEventListener("change", schedule);
    };
  }, [visible]);

  return <span className={styles.star} ref={star} aria-hidden="true" />;
}

function Trail({ progress, active, select, manual }) {
  const curve = "M0 20 C100 12 300 28 400 20 S700 28 800 20";
  const remaining = useTransform(progress, value => 1 - value);
  return (
    <div className={styles.trail}>
      <svg viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true">
        {["primary", "middle", "outer"].map(layer => (
          <g key={layer} className={styles[layer]}>
            <path d={curve} />
            <motion.path d={curve} pathLength="1" strokeDasharray="1"
              style={{ strokeDashoffset: manual ? 1 - active / (projects.length - 1) : remaining }} />
          </g>
        ))}
      </svg>
      {projects.map((project, index) => (
        <button key={project.repo} type="button" aria-pressed={index === active}
          onClick={() => select(index)}>
          <span className={styles.node} />
          <span className={styles.number}>0{index + 1}</span>
          <span className={styles.name}>{project.title}</span>
        </button>
      ))}
    </div>
  );
}

export default function Works() {
  const section = useRef(null);
  const panel = useRef(null);
  const content = useRef(null);
  const [manual, setManual] = useState(false);

  // When zoom or a short viewport leaves too little room to pin the panel,
  // let the document scroll normally and keep the project buttons usable.
  useEffect(() => {
    const element = content.current;
    const measure = () => {
      const bottom = parseFloat(getComputedStyle(element).marginBottom);
      setManual(element.offsetHeight + bottom + 24 > window.innerHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const reduced = useReducedMotion();
  const visible = useInView(panel);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  const listY = useTransform(scrollYProgress, [0, 1], [".75svh", "-.75svh"]);
  const last = projects.length - 1;
  const useNativeSky = nativeSky && !reduced;
  const moon = useTransform(scrollYProgress, [0, .94], ["0%", "-100%"]);
  const night = useTransform(scrollYProgress, [0, .94], [0, 1]);

  useMotionValueEvent(scrollYProgress, "change", value => {
    if (manual) return;
    const next = Math.round(value * last);
    if (active !== next) setActive(next);
  });

  function select(index) {
    if (manual) {
      setActive(index);
      return;
    }
    const container = section.current;
    const start = window.scrollY + container.getBoundingClientRect().top;
    const travel = container.offsetHeight - panel.current.offsetHeight;
    window.scrollTo({
      top: start + travel * index / last,
      behavior: reduced ? "instant" : "smooth",
    });
  }

  return (
    <div id="works" data-manual={manual} ref={section} className={styles.body}>
      <section className={styles.panel} ref={panel} data-visible={visible} aria-labelledby="works-title">
        <ProjectSky opacity={useNativeSky ? undefined : night} />
        <ShootingStar visible={visible} />
        <motion.div aria-hidden="true" className={styles.orbit} style={useNativeSky ? undefined : { y: reduced ? "-100%" : moon }}>
          <div className={styles.moon} />
        </motion.div>
        <ProjectRidge />
        <div ref={content} className={styles.content}>
          <h2 id="works-title">What I’ve built</h2>
          <Trail manual={manual} progress={scrollYProgress} active={active} select={select} />
          <div className={styles.layout}>
            <div className={styles.frame}>
              {projects.map((project, index) => (
                <Preview key={project.repo} project={project} selected={index === active} />
              ))}
            </div>
            <motion.div className={styles.copy} style={{ y: reduced || manual ? 0 : listY }}>
              {projects.map((project, index) => (
                <article key={project.repo} inert={index !== active}
                  data-active={index === active} data-position={Math.sign(index - active)}>
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <ul>{project.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>
                  <div className={styles.links}>
                    <a href={project.url} target="_blank" rel="noreferrer">Open project ↗</a>
                    <a href={`https://github.com/Bhaski47/${project.repo}`} target="_blank" rel="noreferrer">View code ↗</a>
                  </div>
                </article>
              ))}
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
