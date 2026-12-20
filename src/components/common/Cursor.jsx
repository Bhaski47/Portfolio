import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import styles from "../../styles/common/cursor.module.scss";

function Cursor() {
  const [position, setPosition] = useState(null);
  useEffect(() => {
    const mouseMove = (e) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };
    const desktop = window.matchMedia("screen and (width > 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const syncCursor = () => {
      if (desktop.matches) window.addEventListener("mousemove", mouseMove);
      else {
        window.removeEventListener("mousemove", mouseMove);
        setPosition(null);
      }
    };
    syncCursor();
    desktop.addEventListener("change", syncCursor);
    return () => {
      desktop.removeEventListener("change", syncCursor);
      window.removeEventListener("mousemove", mouseMove);
    };
  }, []);
  if (!position) return null;
  return (
    <motion.div
      initial={false}
      className={styles.body}
      data-portfolio-cursor=""
      aria-hidden="true"
      animate={{ x: position.x, y: position.y }}
      transition={{type:'tween'}}
    ></motion.div>
  );
}

export default Cursor;
