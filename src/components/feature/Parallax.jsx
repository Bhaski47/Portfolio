import { useEffect, useRef } from "react";
import { scroll } from "framer-motion";
import styles from "../../styles/parallax.module.scss";

const layers = [
  ["sky", 40],
  ["sun", 50],
  ["mountain1", 30],
  ["mountain2", 20],
  ["smallmountain", 10],
];

export default function Parallax() {
  const ref = useRef(null);

  useEffect(() => {
    if (CSS.supports("animation-timeline: --mountain-scroll") &&
        CSS.supports("animation-range: exit-crossing")) return;

    const target = ref.current;
    const elements = Array.from(target.children);
    const motionAllowed = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let stop;

    function update() {
      stop?.();
      stop = undefined;
      if (!motionAllowed.matches) {
        elements.forEach(element => element.style.removeProperty("transform"));
        return;
      }

      stop = scroll(progress => {
        elements.forEach((element, index) => {
          element.style.transform = `translateY(calc(${progress * layers[index][1]} * var(--travel-unit)))`;
        });
      }, { target, offset: ["start start", "end start"] });
    }

    update();
    motionAllowed.addEventListener("change", update);
    return () => {
      stop?.();
      motionAllowed.removeEventListener("change", update);
    };
  }, []);

  return (
    <div className={styles.parallax} ref={ref} aria-hidden="true">
      {layers.map(([name, distance]) => (
        <div key={name} className={`${styles.layer} ${styles[name]}`}
          style={{ "--travel": distance }} />
      ))}
    </div>
  );
}
