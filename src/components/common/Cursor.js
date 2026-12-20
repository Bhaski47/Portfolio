import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import styles from "../../styles/common/cursor.module.scss";

function Cursor() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const mouseMove = (e) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };
    const desktop = window.matchMedia("screen and (width > 1024px)");
    const syncCursor = () => {
      if (desktop.matches) window.addEventListener("mousemove", mouseMove);
      else window.removeEventListener("mousemove", mouseMove);
    };
    syncCursor();
    desktop.addEventListener("change", syncCursor);
    return () => {
      desktop.removeEventListener("change", syncCursor);
      window.removeEventListener("mousemove", mouseMove);
    };
  }, []);
  return (
    <motion.div
      className={styles.body}
      data-portfolio-cursor=""
      aria-hidden="true"
      animate={{ x: position.x, y: position.y }}
      transition={{type:'tween'}}
    ></motion.div>
  );
}

export default Cursor;
