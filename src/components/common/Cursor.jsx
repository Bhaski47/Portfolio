import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import styles from "../../styles/common/cursor.module.scss";

// Measure the rendered text lines, not the full width of a heading or card.
function overlapsText(x, y) {
  const element = document.elementFromPoint(x, y);
  if (!element) return false;
  if (element.matches("input, textarea")) return true;

  const radius = window.innerWidth * 0.0125;
  for (const node of element.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (x >= rect.left - radius && x <= rect.right + radius &&
          y >= rect.top - radius && y <= rect.bottom + radius) return true;
    }
  }
  return false;
}

function Cursor() {
  const [position, setPosition] = useState(null);
  const ball = useRef(null);
  const current = useRef(null);

  function updateBlur() {
    if (!ball.current || !current.current) return;
    const { x, y } = current.current;
    ball.current.toggleAttribute("data-over-text", overlapsText(x, y));
  }

  useEffect(() => {
    const mouseMove = (event) => {
      const point = { x: event.clientX, y: event.clientY };
      current.current ??= point;
      setPosition(point);
    };
    const hide = () => {
      current.current = null;
      setPosition(null);
    };
    const desktop = window.matchMedia("screen and (width > 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const syncCursor = () => {
      if (desktop.matches) window.addEventListener("mousemove", mouseMove);
      else {
        window.removeEventListener("mousemove", mouseMove);
        hide();
      }
    };
    syncCursor();
    desktop.addEventListener("change", syncCursor);
    document.addEventListener("mouseleave", hide);
    window.addEventListener("scroll", updateBlur, { passive: true });
    return () => {
      desktop.removeEventListener("change", syncCursor);
      document.removeEventListener("mouseleave", hide);
      window.removeEventListener("scroll", updateBlur);
      window.removeEventListener("mousemove", mouseMove);
    };
  }, []);

  // The initial position is applied without a tween, so onUpdate may not fire.
  const visible = position !== null;
  useLayoutEffect(updateBlur, [visible]);

  if (!position) return null;
  return (
    <motion.div
      ref={ball}
      initial={false}
      className={styles.body}
      data-portfolio-cursor=""
      aria-hidden="true"
      animate={position}
      transition={{ type: "tween" }}
      onUpdate={point => {
        current.current = point;
        updateBlur();
      }}
    />
  );
}

export default Cursor;
