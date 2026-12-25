import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "../../styles/feature/projectCarousel.module.scss";

const AUTOPLAY_INTERVAL_MS = 4000;
const SLIDE_DURATION_MS = 450;
const DRAG_LOCK_PX = 8;
const SWIPE_VELOCITY_PX_PER_MS = 0.35;

export default function ProjectCarousel({
  title,
  images,
  selected = true,
  visible = true,
  autoplay = true,
  interval = AUTOPLAY_INTERVAL_MS,
}) {
  const count = images.length;
  const isCarousel = count > 1;

  // Extended track [last, ...images, first] enables seamless infinite horizontal sliding.
  const slides = useMemo(() => {
    if (!isCarousel) return images.map((item, index) => ({ item, index, clone: false }));
    return [
      { item: images[count - 1], index: count - 1, clone: true, key: "clone-last" },
      ...images.map((item, index) => ({ item, index, clone: false, key: `slide-${index}` })),
      { item: images[0], index: 0, clone: true, key: "clone-first" },
    ];
  }, [images, count, isCarousel]);

  // trackIndex sits in [0, count + 1] for multi-image carousels; 1 === first real slide.
  const [trackIndex, setTrackIndex] = useState(isCarousel ? 1 : 0);
  const [instant, setInstant] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [resetTick, setResetTick] = useState(0);

  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const snapTimerRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const trackIndexRef = useRef(trackIndex);
  trackIndexRef.current = trackIndex;

  const activeIndex = isCarousel ? ((trackIndex - 1) % count + count) % count : 0;

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  const applyTransform = useCallback((index, offsetPx = 0, withTransition = false) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = withTransition
      ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
      : "none";
    track.style.transform = offsetPx
      ? `translate3d(calc(${-index * 100}% + ${offsetPx}px), 0, 0)`
      : `translate3d(${-index * 100}%, 0, 0)`;
  }, []);

  const snapToReal = useCallback((target) => {
    clearSnapTimer();
    const real = target === 0 ? count : target === count + 1 ? 1 : target;
    if (real !== target) {
      setInstant(true);
      setTrackIndex(real);
      applyTransform(real, 0, false);
      // Force layout commit so the next transition starts cleanly from the real slide.
      if (trackRef.current) void trackRef.current.offsetWidth;
    }
  }, [clearSnapTimer, count, applyTransform]);

  // Keep track transform synced with React state changes (buttons, dots, autoplay).
  useEffect(() => {
    if (!isCarousel) return;
    applyTransform(trackIndex, 0, !instant && !reduced);
    if (instant) {
      const id = window.requestAnimationFrame(() => setInstant(false));
      return () => window.cancelAnimationFrame(id);
    }
  }, [trackIndex, instant, reduced, isCarousel, applyTransform]);

  // Snap clone indices silently onto their matching real slide once transition completes.
  useEffect(() => {
    if (!isCarousel) return;
    if (trackIndex !== 0 && trackIndex !== count + 1) return;
    clearSnapTimer();
    const delay = reduced ? 0 : SLIDE_DURATION_MS + 40;
    snapTimerRef.current = window.setTimeout(() => {
      snapToReal(trackIndex);
    }, delay);
    return clearSnapTimer;
  }, [trackIndex, count, reduced, isCarousel, clearSnapTimer, snapToReal]);

  // Reset hovered/dragging when project becomes inactive.
  useEffect(() => {
    if (!selected) {
      setHovered(false);
      setFocused(false);
      setDragging(false);
      dragRef.current = null;
    }
  }, [selected]);

  // Listen to tab visibility and reduced-motion preference changes reactively.
  useEffect(() => {
    if (!isCarousel) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onVisibility = () => setHidden(document.hidden);
    const onMotion = event => setReduced(event.matches);
    onVisibility();
    setReduced(preference.matches);
    document.addEventListener("visibilitychange", onVisibility);
    preference.addEventListener("change", onMotion);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      preference.removeEventListener("change", onMotion);
    };
  }, [isCarousel]);

  const step = useCallback((delta, isManual = false) => {
    if (!isCarousel) return;
    clearSnapTimer();
    let base = trackIndexRef.current;
    // Normalize before advancing if user navigates mid-wraparound.
    if (base === 0) {
      base = count;
      applyTransform(base, 0, false);
      if (trackRef.current) void trackRef.current.offsetWidth;
    } else if (base === count + 1) {
      base = 1;
      applyTransform(base, 0, false);
      if (trackRef.current) void trackRef.current.offsetWidth;
    }
    const clamped = Math.max(0, Math.min(count + 1, base + delta));
    setInstant(false);
    setTrackIndex(clamped);
    if (isManual) setResetTick(tick => tick + 1);
  }, [isCarousel, clearSnapTimer, count, applyTransform]);

  const goNext = useCallback((isManual = false) => step(1, isManual), [step]);
  const goPrev = useCallback((isManual = false) => step(-1, isManual), [step]);

  const goToSlide = useCallback((slideIndex) => {
    if (!isCarousel) return;
    clearSnapTimer();
    setInstant(false);
    setTrackIndex(slideIndex + 1);
    setResetTick(tick => tick + 1);
  }, [isCarousel, clearSnapTimer]);

  // Single timeout guarantees zero duplicate intervals and fresh full interval after resume/manual nav.
  const running =
    isCarousel &&
    autoplay &&
    selected &&
    visible &&
    !hidden &&
    !hovered &&
    !focused &&
    !dragging &&
    !userPaused &&
    !reduced;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      goNext(false);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [running, interval, activeIndex, resetTick, goNext]);

  // Clean up any pending snap timer on unmount.
  useEffect(() => clearSnapTimer, [clearSnapTimer]);

  function onTransitionEnd(event) {
    if (event.target !== trackRef.current || event.propertyName !== "transform") return;
    const current = trackIndexRef.current;
    if (current === 0 || current === count + 1) snapToReal(current);
  }

  function onPointerDown(event) {
    if (!isCarousel) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest("button")) return;
    if (dragRef.current) return;

    // Normalize clone slide cleanly before tracking finger/mouse.
    const current = trackIndexRef.current;
    if (current === 0 || current === count + 1) snapToReal(current);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      dx: 0,
      lock: null,
    };
    suppressClickRef.current = false;
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    drag.dx = dx;

    if (!drag.lock) {
      if (Math.hypot(dx, dy) < DRAG_LOCK_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // Yield vertical gestures immediately to native page scrolling.
        dragRef.current = null;
        return;
      }
      drag.lock = "x";
      suppressClickRef.current = true;
      setDragging(true);
      viewportRef.current?.setPointerCapture?.(event.pointerId);
    }

    // Track phase: direct GPU transform with zero React state updates per frame.
    applyTransform(trackIndexRef.current, dx, false);
  }

  function finishDrag(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;

    if (drag.lock !== "x") return;
    viewportRef.current?.releasePointerCapture?.(event.pointerId);
    setDragging(false);

    const width = viewportRef.current?.offsetWidth || 1;
    const elapsed = Math.max(1, performance.now() - drag.startTime);
    const velocity = Math.abs(drag.dx) / elapsed;
    const distanceThreshold = Math.min(80, width * 0.2);
    const shouldAdvance = Math.abs(drag.dx) >= distanceThreshold ||
      (Math.abs(drag.dx) >= 24 && velocity >= SWIPE_VELOCITY_PX_PER_MS);

    if (shouldAdvance && drag.dx < 0) {
      goNext(true);
    } else if (shouldAdvance && drag.dx > 0) {
      goPrev(true);
    } else {
      // Snap back smoothly to current slide.
      applyTransform(trackIndexRef.current, 0, !reduced);
      setResetTick(tick => tick + 1);
    }

    window.setTimeout(() => { suppressClickRef.current = false; }, 0);
  }

  function onClickCapture(event) {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClickRef.current = false;
    }
  }

  function onKeyDown(event) {
    if (!isCarousel) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      goPrev(true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      goNext(true);
    } else if (event.key === "Escape" && autoplay) {
      event.preventDefault();
      event.stopPropagation();
      setUserPaused(current => !current);
    }
  }

  function onFocusCapture(event) {
    if (!isCarousel) return;
    try {
      if (event.target.matches(":focus-visible")) setFocused(true);
    } catch {
      setFocused(true);
    }
  }

  function onBlurCapture(event) {
    if (isCarousel && !event.currentTarget.contains(event.relatedTarget)) {
      setFocused(false);
    }
  }

  if (!isCarousel) {
    const [image, label] = images[0];
    return (
      <div className={styles.viewport}>
        <img
          src={image}
          alt={`${title} — ${label}`}
          className={styles.single}
          loading={selected ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div
      className={styles.carousel}
      role={selected ? "region" : undefined}
      aria-roledescription={selected ? "carousel" : undefined}
      aria-label={selected ? `${title} screenshots` : undefined}
      onPointerEnter={event => { if (event.pointerType !== "touch") setHovered(true); }}
      onPointerLeave={event => { if (event.pointerType !== "touch") setHovered(false); }}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      onKeyDown={onKeyDown}
    >
      <div
        ref={viewportRef}
        className={styles.viewport}
        data-dragging={dragging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClickCapture={onClickCapture}
      >
        <div
          ref={trackRef}
          className={styles.track}
          onTransitionEnd={onTransitionEnd}
        >
          {slides.map(({ item: [image, label], index, clone, key }) => {
            const isCurrent = !clone && index === activeIndex;
            const isAdjacent = !clone && (
              index === (activeIndex + 1) % count ||
              index === (activeIndex - 1 + count) % count
            );
            return (
              <div key={key} className={styles.slide} aria-hidden={clone || !isCurrent}>
                <img
                  src={image}
                  alt={clone ? "" : `${title} — ${label}`}
                  aria-hidden={clone || !isCurrent}
                  loading={selected && (isCurrent || isAdjacent || clone) ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                />
              </div>
            );
          })}
        </div>

        {selected && autoplay && (
          <button
            type="button"
            className={styles.srControl}
            onClick={event => {
              event.stopPropagation();
              setUserPaused(current => !current);
            }}
          >
            {userPaused ? "Resume autoplay" : "Stop autoplay"}
          </button>
        )}
      </div>

      {selected && (
        <div className={styles.dots}>
          {images.map(([, label], index) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              aria-pressed={index === activeIndex}
              onClick={event => {
                event.stopPropagation();
                goToSlide(index);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
