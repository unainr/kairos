'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, X } from 'lucide-react';
import {
  BASE_PRICE,
  BRAND_NAME,
  COLOUR_CIRCLE_TABLE,
  INTERIOR_DISC_TABLE,
  MATERIAL_CIRCLE_TABLE,
  MATERIALS,
  PAINTS,
  STEP_ORDER,
  STEP_TO_TAB_INDEX,
  StepId,
  TABS,
  WHEELS,
} from '@/lib/configurator-data';
import {
  clamp,
  clampOptionIndex,
  computeCamera,
  computeLayout,
  formatCurrency,
  inOutCubic,
  inOutQuart,
  interpLogRadius,
  LayoutMetrics,
  maxCornerDist,
  outCubic,
  SIDE_HUB_Y,
  SIDE_LEFT_HUB_X,
  SIDE_RIGHT_HUB_X,
  SIDE_SRC_H,
  SIDE_SRC_W,
  tickerEase,
  wheelLandingAngle,
  wipeEase,
} from '@/lib/configurator-math';
import { buildConfiguratorAssets, ProcessedAssets } from '@/lib/asset-processor';

type QueueRequest =
  | { type: 'step'; target: StepId }
  | { type: 'colour'; index: number }
  | { type: 'wheel'; index: number }
  | { type: 'mat'; index: number }
  | { type: 'scroll'; delta: number };

interface AnimState {
  step: StepId;
  paintIdx: number;
  wheelIdx: number;
  matIdx: number;
  zoom: number;
  push: number;
  tickerPos: number;
  tickerAlpha: number;
  pillPos: number;
  lightPillPos: number;
  rimAngles: [number, number, number];
  framingMode: 0 | 1 | 2;
  mouseX: number;
  mouseY: number;
  hasPointer: boolean;
  arrowX: number;
  arrowY: number;
  arrowAngle: number;
  arrowVis: number;
  arrowGhost: number;
}

export default function VantaConfigurator() {
  const [assets, setAssets] = useState<ProcessedAssets | null>(null);
  const [ready, setReady] = useState(false);

  const [step, setStep] = useState<StepId>('colours');
  const [paintIdx, setPaintIdx] = useState(0);
  const [wheelIdx, setWheelIdx] = useState(0);
  const [matIdx, setMatIdx] = useState(0);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reservationEmail, setReservationEmail] = useState('');
  const [reservationError, setReservationError] = useState('');
  const [reservedCode, setReservedCode] = useState<string | null>(null);

  const darkHeaderRef = useRef<HTMLElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const darkPillRef = useRef<HTMLDivElement | null>(null);
  const lightPillRef = useRef<HTMLDivElement | null>(null);
  const paintLayerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const carboxRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rimboxRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dipRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rsRefs = useRef<Array<Array<HTMLDivElement | null>>>([[], []]);
  const rimImgRefs = useRef<Array<Array<HTMLImageElement | null>>>([[], []]);
  const calImgRefs = useRef<Array<Array<HTMLImageElement | null>>>([[], []]);

  const tickerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const tkItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const arrowRef = useRef<HTMLDivElement | null>(null);

  const wheelCardsWrapRef = useRef<HTMLDivElement | null>(null);
  const wheelCardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const interiorRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const shotRefs = useRef<Array<HTMLDivElement | null>>([]);

  const matCardsWrapRef = useRef<HTMLDivElement | null>(null);
  const matCardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const lightPanelRef = useRef<HTMLDivElement | null>(null);
  const topboxRef = useRef<HTMLDivElement | null>(null);
  const showcaseMetaRef = useRef<HTMLDivElement | null>(null);
  const specsRef = useRef<HTMLDivElement | null>(null);
  const specDotRef = useRef<HTMLDivElement | null>(null);
  const specThumbRef = useRef<HTMLImageElement | null>(null);
  const specSwatchRef = useRef<HTMLDivElement | null>(null);

  const layoutRef = useRef<LayoutMetrics | null>(null);
  const animRef = useRef<AnimState>({
    step: 'colours',
    paintIdx: 0,
    wheelIdx: 0,
    matIdx: 0,
    zoom: 0,
    push: 0,
    tickerPos: 0,
    tickerAlpha: 1,
    pillPos: 2,
    lightPillPos: 5,
    rimAngles: [0, 0, 0],
    framingMode: 0,
    mouseX: 900,
    mouseY: 450,
    hasPointer: false,
    arrowX: 916,
    arrowY: 464,
    arrowAngle: 0,
    arrowVis: 0,
    arrowGhost: 1,
  });

  const busyRef = useRef(false);
  const queuedRef = useRef<QueueRequest | null>(null);
  const landingCancelRef = useRef<(() => void) | null>(null);
  const activeTweensRef = useRef<Set<number>>(new Set());
  const lastScrollTimeRef = useRef(0);
  const scrollTimerRef = useRef<number | null>(null);

  const wheelGestureRef = useRef({
    lastEventTime: 0,
    gestureStartTime: 0,
    lastDelta: 0,
    lastDir: 0,
    firedInGesture: false,
  });

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const applyCameraAndLayout = useCallback(() => {
    const layout = layoutRef.current;
    if (!layout) return;
    const st = animRef.current;
    const cam = computeCamera(layout, st.zoom, st.push);

    if (worldRef.current) {
      worldRef.current.style.transform = cam.transform;
    }

    const applyCarBox = (el: HTMLDivElement | null) => {
      if (!el) return;
      el.style.left = `${layout.boxLeft}px`;
      el.style.top = `${layout.boxTop}px`;
      el.style.width = `${layout.boxWidth}px`;
      el.style.height = `${layout.boxHeight}px`;
    };
    for (const cb of carboxRefs.current) applyCarBox(cb);
    applyCarBox(rimboxRef.current);

    const slotW = ((2 * layout.discRadius) / layout.boxWidth) * 100;
    const slotH = ((2 * layout.discRadius) / layout.boxHeight) * 100;
    const hubs = [
      { x: SIDE_LEFT_HUB_X, y: SIDE_HUB_Y },
      { x: SIDE_RIGHT_HUB_X, y: SIDE_HUB_Y },
    ];
    hubs.forEach((h, idx) => {
      const slot = slotRefs.current[idx];
      if (!slot) return;
      slot.style.left = `${(h.x / SIDE_SRC_W) * 100}%`;
      slot.style.top = `${(h.y / SIDE_SRC_H) * 100}%`;
      slot.style.width = `${slotW}%`;
      slot.style.height = `${slotH}%`;
    });

    if (tickerRef.current) {
      tickerRef.current.style.top = `${layout.tickerTop}px`;
      tickerRef.current.style.opacity = `${st.tickerAlpha}`;
    }
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${
        layout.vw / 2 - st.tickerPos * layout.tickerSpacing
      }px, 0, 0)`;
    }
    tkItemRefs.current.forEach((el, i) => {
      if (!el) return;
      el.style.left = `${i * layout.tickerSpacing}px`;
      const d = Math.min(1, Math.abs(i - st.tickerPos));
      el.style.opacity = `${1 - 0.62 * d}`;
      el.style.transform = `scale(${1 - 0.14 * d})`;
    });

    if (wheelCardsWrapRef.current) {
      wheelCardsWrapRef.current.style.top = layout.tab
        ? ''
        : `${layout.wheelCardsTop}px`;
    }

    if (darkPillRef.current) {
      darkPillRef.current.style.transform = `translateX(${st.pillPos * 100}%)`;
    }
    if (lightPillRef.current) {
      lightPillRef.current.style.transform = `translateX(${st.lightPillPos * 100}%)`;
    }

    if (topboxRef.current) {
      topboxRef.current.style.left = `${layout.topBoxLeft}px`;
      topboxRef.current.style.top = `${layout.topBoxTop}px`;
      topboxRef.current.style.width = `${layout.topBoxW}px`;
      topboxRef.current.style.height = `${layout.topBoxH}px`;
    }

    if (showcaseMetaRef.current) {
      const metaW = layout.tab ? layout.specsWidth : Math.max(layout.sumCarW, 400);
      showcaseMetaRef.current.style.left = `${layout.sumCx - metaW / 2}px`;
      showcaseMetaRef.current.style.top = `${layout.topBoxTop + layout.topBoxH + (layout.mob ? 4 : 10)}px`;
      showcaseMetaRef.current.style.width = `${metaW}px`;
    }

    if (specsRef.current) {
      specsRef.current.style.width = `${layout.specsWidth}px`;
      specsRef.current.style.right = `${layout.specsRight}px`;
      if (layout.specsCentered) {
        specsRef.current.style.top = `${layout.specsTop}px`;
        specsRef.current.style.transform = 'none';
        specsRef.current.style.paddingBottom = '36px';
      } else {
        specsRef.current.style.top = `${layout.specsTop}px`;
        specsRef.current.style.transform = 'translateY(-50%)';
        specsRef.current.style.paddingBottom = '0px';
      }
    }
  }, []);

  const applyRimRotation = useCallback((wIdx: number, deg: number) => {
    animRef.current.rimAngles[wIdx] = deg;
    for (let slot = 0; slot < 2; slot++) {
      const img = rimImgRefs.current[slot]?.[wIdx];
      if (img) {
        img.style.transform = `rotate(${deg}deg)`;
      }
    }
  }, []);

  const applyShotFraming = useCallback((mode: 0 | 1 | 2) => {
    animRef.current.framingMode = mode;
    for (const shot of shotRefs.current) {
      if (!shot) continue;
      const img = shot.firstElementChild as HTMLElement | null;
      if (!img) continue;
      if (mode === 0) {
        img.style.transformOrigin = '50% 50%';
        img.style.transform = 'scale(1)';
      } else if (mode === 1) {
        img.style.transformOrigin = '28% 38%';
        img.style.transform = 'scale(1.55)';
      } else {
        img.style.transformOrigin = '72% 62%';
        img.style.transform = 'scale(1.45)';
      }
    }
  }, []);

  const updateLayout = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const hdr = darkHeaderRef.current
      ? darkHeaderRef.current.getBoundingClientRect().bottom
      : vw <= 600
        ? 96
        : vw <= 1100
          ? 108
          : 100;
    layoutRef.current = computeLayout(vw, vh, hdr);
    applyCameraAndLayout();
  }, [applyCameraAndLayout]);

  const runTween = useCallback(
    (
      durationSec: number,
      onUpdate: (elapsedSec: number, progress: number) => void,
      onComplete?: () => void
    ): (() => void) => {
      let cancelled = false;
      const start = performance.now();
      let rafId = 0;

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = (now - start) / 1000;
        const progress = durationSec <= 0 ? 1 : clamp(elapsed / durationSec, 0, 1);
        onUpdate(Math.min(elapsed, durationSec), progress);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
          activeTweensRef.current.add(rafId);
        } else {
          activeTweensRef.current.delete(rafId);
          onComplete?.();
        }
      };

      onUpdate(0, 0);
      rafId = requestAnimationFrame(tick);
      activeTweensRef.current.add(rafId);

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        activeTweensRef.current.delete(rafId);
      };
    },
    []
  );

  const startLandingSpin = useCallback(
    (wIdx: number) => {
      landingCancelRef.current?.();
      landingCancelRef.current = runTween(
        3.2,
        (elapsed) => {
          applyRimRotation(wIdx, wheelLandingAngle(elapsed));
        },
        () => {
          landingCancelRef.current = null;
        }
      );
    },
    [applyRimRotation, runTween]
  );

  const snapDarkSceneToStep = useCallback(
    (target: 'colours' | 'wheels' | 'interior') => {
      landingCancelRef.current?.();
      landingCancelRef.current = null;
      const st = animRef.current;
      st.step = target;
      st.pillPos = STEP_TO_TAB_INDEX[target];

      if (target === 'colours') {
        st.zoom = 0;
        st.push = 0;
        st.tickerAlpha = 1;
        if (tickerRef.current) tickerRef.current.style.pointerEvents = 'auto';
        if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'none';
        wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
        if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'none';
        matCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
        if (interiorRef.current) interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
        if (frameRef.current) frameRef.current.style.transform = 'scale(1)';
      } else if (target === 'wheels') {
        st.zoom = 1;
        st.push = 0;
        st.tickerAlpha = 0;
        if (tickerRef.current) tickerRef.current.style.pointerEvents = 'none';
        if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'auto';
        wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '1'));
        if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'none';
        matCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
        if (interiorRef.current) interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
        if (frameRef.current) frameRef.current.style.transform = 'scale(1)';
      } else {
        st.zoom = 1;
        st.push = 0.22;
        st.tickerAlpha = 0;
        if (tickerRef.current) tickerRef.current.style.pointerEvents = 'none';
        if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'none';
        wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
        if (interiorRef.current) interiorRef.current.style.clipPath = 'none';
        if (frameRef.current) {
          frameRef.current.style.transformOrigin = '50% 50%';
          frameRef.current.style.transform = 'scale(1)';
        }
        if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'auto';
        matCardRefs.current.forEach((c) => c && (c.style.opacity = '1'));
      }

      applyCameraAndLayout();
      setStep(target);
    },
    [applyCameraAndLayout]
  );

  const executeRef = useRef<(req: QueueRequest) => void>(() => {});

  const finishTransition = useCallback(() => {
    busyRef.current = false;
    const next = queuedRef.current;
    if (next) {
      if (next.type === 'scroll') {
        const now = performance.now();
        const waitMs = Math.max(0, lastScrollTimeRef.current + 1100 - now);
        if (waitMs > 0) {
          if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
          scrollTimerRef.current = window.setTimeout(() => {
            scrollTimerRef.current = null;
            if (!busyRef.current && queuedRef.current?.type === 'scroll') {
              const q = queuedRef.current;
              queuedRef.current = null;
              executeRef.current(q);
            }
          }, waitMs);
          return;
        }
      }
      queuedRef.current = null;
      executeRef.current(next);
    }
  }, []);

  const executeRequest = useCallback(
    (req: QueueRequest) => {
      const st = animRef.current;
      const layout = layoutRef.current;
      if (!layout) return;

      if (req.type === 'scroll') {
        const now = performance.now();
        lastScrollTimeRef.current = now;
        if (st.step === 'colours') {
          const idx = clampOptionIndex(st.paintIdx, req.delta, PAINTS.length);
          if (idx === st.paintIdx) return;
          req = { type: 'colour', index: idx };
        } else if (st.step === 'wheels') {
          const idx = clampOptionIndex(st.wheelIdx, req.delta, WHEELS.length);
          if (idx === st.wheelIdx) return;
          req = { type: 'wheel', index: idx };
        } else if (st.step === 'interior') {
          const idx = clampOptionIndex(st.matIdx, req.delta, MATERIALS.length);
          if (idx === st.matIdx) return;
          req = { type: 'mat', index: idx };
        } else {
          return;
        }
      }

      // 1. Colour change
      if (req.type === 'colour') {
        const newIdx = req.index;
        const oldIdx = st.paintIdx;
        if (st.step !== 'colours' || newIdx === oldIdx) return;
        busyRef.current = true;
        st.paintIdx = newIdx;
        setPaintIdx(newIdx);

        const cx = layout.vw / 2;
        const cy = layout.cy;
        const farthest = maxCornerDist(cx, cy, layout.vw, layout.vh);

        const newLayer = paintLayerRefs.current[newIdx];
        const oldLayer = paintLayerRefs.current[oldIdx];
        let circleStarted = false;

        runTween(
          0.63,
          (t) => {
            if (t >= 0.05 && t <= 0.6) {
              const gu = (t - 0.05) / 0.55;
              st.arrowGhost = 1 - 0.75 * Math.sin(Math.PI * gu);
            } else {
              st.arrowGhost = 1;
            }

            const tp = clamp(t / 0.62, 0, 1);
            st.tickerPos = oldIdx + (newIdx - oldIdx) * tickerEase(tp);

            if (t >= 0.1 && newLayer) {
              if (!circleStarted) {
                circleStarted = true;
                newLayer.style.zIndex = '2';
                newLayer.style.opacity = '1';
                if (oldLayer) oldLayer.style.zIndex = '1';
              }
              const ct = clamp(t - 0.1, 0, 0.53);
              const r = (interpLogRadius(COLOUR_CIRCLE_TABLE, ct) / 316) * farthest;
              newLayer.style.clipPath = `circle(${r}px at ${cx}px ${cy}px)`;
            }

            applyCameraAndLayout();
          },
          () => {
            st.arrowGhost = 1;
            st.tickerPos = newIdx;
            if (newLayer) {
              newLayer.style.clipPath = 'none';
              newLayer.style.zIndex = '1';
              newLayer.style.opacity = '1';
            }
            if (oldLayer) {
              oldLayer.style.opacity = '0';
              oldLayer.style.clipPath = 'none';
              oldLayer.style.zIndex = '0';
            }
            applyCameraAndLayout();
            finishTransition();
          }
        );
        return;
      }

      // 2. Wheel change
      if (req.type === 'wheel') {
        const newIdx = req.index;
        const oldIdx = st.wheelIdx;
        if (st.step !== 'wheels' || newIdx === oldIdx) return;
        busyRef.current = true;
        landingCancelRef.current?.();
        landingCancelRef.current = null;

        const startAngle = st.rimAngles[oldIdx];
        st.wheelIdx = newIdx;
        setWheelIdx(newIdx);

        const cam = computeCamera(layout, st.zoom, st.push);
        const b = cam.wheelScale / 0.55;
        const maxBlur = 3.2 * b;

        runTween(
          0.47,
          (t) => {
            const dipOp =
              t >= 0.05 && t <= 0.41
                ? 0.85 * Math.sin(Math.PI * ((t - 0.05) / 0.36))
                : 0;
            for (const dip of dipRefs.current) {
              if (dip) dip.style.opacity = `${dipOp}`;
            }

            if (t >= 0.12 && t <= 0.34) {
              const dt = t - 0.12;
              const u = dt / 0.22;
              const angle = startAngle - 0.5 * 1400 * dt * dt;
              const blur = maxBlur * u;
              const bright = 1 - 0.7 * u;
              const stackOp = u <= 0.6 ? 1 : 1 - (u - 0.6) / 0.4;

              for (let s = 0; s < 2; s++) {
                const rs = rsRefs.current[s]?.[oldIdx];
                const rim = rimImgRefs.current[s]?.[oldIdx];
                if (rs) rs.style.opacity = `${stackOp}`;
                if (rim) {
                  rim.style.transform = `rotate(${angle}deg)`;
                  rim.style.filter = `blur(${blur}px) brightness(${bright})`;
                }
              }
              st.rimAngles[oldIdx] = angle;
            } else if (t > 0.34) {
              for (let s = 0; s < 2; s++) {
                const rs = rsRefs.current[s]?.[oldIdx];
                if (rs) rs.style.opacity = '0';
              }
            }

            if (t >= 0.17) {
              const u = clamp((t - 0.17) / 0.3, 0, 1);
              const inv = 1 - u;
              const angle = -210 * inv * inv;
              const blur = maxBlur * inv;
              const bright = 0.3 + 0.7 * u;
              const stackOp = clamp(u / 0.25, 0, 1);

              for (let s = 0; s < 2; s++) {
                const rs = rsRefs.current[s]?.[newIdx];
                const rim = rimImgRefs.current[s]?.[newIdx];
                const cal = calImgRefs.current[s]?.[newIdx];
                if (rs) rs.style.opacity = `${stackOp}`;
                if (rim) {
                  rim.style.transform = `rotate(${angle}deg)`;
                  rim.style.filter = `blur(${blur}px) brightness(${bright})`;
                }
                if (cal) {
                  cal.style.filter = `brightness(${bright})`;
                }
              }
              st.rimAngles[newIdx] = angle;
            }
          },
          () => {
            for (const dip of dipRefs.current) {
              if (dip) dip.style.opacity = '0';
            }
            for (let s = 0; s < 2; s++) {
              const oldRs = rsRefs.current[s]?.[oldIdx];
              const oldRim = rimImgRefs.current[s]?.[oldIdx];
              if (oldRs) oldRs.style.opacity = '0';
              if (oldRim) {
                oldRim.style.filter = '';
                oldRim.style.transform = 'rotate(0deg)';
              }

              const newRs = rsRefs.current[s]?.[newIdx];
              const newRim = rimImgRefs.current[s]?.[newIdx];
              const newCal = calImgRefs.current[s]?.[newIdx];
              if (newRs) newRs.style.opacity = '1';
              if (newRim) {
                newRim.style.filter = '';
                newRim.style.transform = 'rotate(0deg)';
              }
              if (newCal) newCal.style.filter = '';
            }
            st.rimAngles[oldIdx] = 0;
            st.rimAngles[newIdx] = 0;
            finishTransition();
          }
        );
        return;
      }

      // 3. Material change
      if (req.type === 'mat') {
        const newIdx = req.index;
        const oldIdx = st.matIdx;
        if (st.step !== 'interior' || newIdx === oldIdx) return;
        busyRef.current = true;
        st.matIdx = newIdx;
        setMatIdx(newIdx);

        const nextFraming: 1 | 2 = st.framingMode === 1 ? 2 : 1;
        let cutDone = false;
        let revealStarted = false;

        const newShot = shotRefs.current[newIdx];
        const oldShot = shotRefs.current[oldIdx];
        const halfDiag = 0.5 * Math.hypot(layout.vw, layout.vh);

        runTween(
          1.35,
          (t) => {
            if (t >= 0.13 && !cutDone) {
              cutDone = true;
              applyShotFraming(nextFraming);
            }

            if (t >= 0.36 && newShot) {
              if (!revealStarted) {
                revealStarted = true;
                newShot.style.zIndex = '2';
                newShot.style.opacity = '1';
                if (oldShot) oldShot.style.zIndex = '1';
              }
              const ct = clamp(t - 0.36, 0, 0.99);
              const r = (interpLogRadius(MATERIAL_CIRCLE_TABLE, ct) / 316) * halfDiag;
              newShot.style.clipPath = `circle(${r}px at 50% 50%)`;
            }
          },
          () => {
            if (newShot) {
              newShot.style.clipPath = 'none';
              newShot.style.zIndex = '1';
              newShot.style.opacity = '1';
            }
            if (oldShot) {
              oldShot.style.opacity = '0';
              oldShot.style.clipPath = 'none';
              oldShot.style.zIndex = '0';
            }
            finishTransition();
          }
        );
        return;
      }

      // 4. Step change
      if (req.type === 'step') {
        const from = st.step;
        const to = req.target;
        if (from === to) return;

        busyRef.current = true;
        landingCancelRef.current?.();
        landingCancelRef.current = null;

        // A. To Finish
        if (to === 'finish') {
          st.lightPillPos = 5;
          if (lightPillRef.current) {
            lightPillRef.current.style.transform = `translateX(${STEP_TO_TAB_INDEX[from] * 100}%)`;
          }
          if (specDotRef.current) specDotRef.current.style.opacity = '0';
          if (specThumbRef.current) specThumbRef.current.style.opacity = '0';
          if (specSwatchRef.current) specSwatchRef.current.style.opacity = '0';

          const fromTabIdx = STEP_TO_TAB_INDEX[from];
          const slidePx = layout.slidePx;

          runTween(
            1.8,
            (t) => {
              if (t >= 0.05) {
                const p = outCubic(clamp((t - 0.05) / 0.6, 0, 1));
                const pos = fromTabIdx + (5 - fromTabIdx) * p;
                st.pillPos = pos;
                st.lightPillPos = pos;
                if (darkPillRef.current) darkPillRef.current.style.transform = `translateX(${pos * 100}%)`;
                if (lightPillRef.current) lightPillRef.current.style.transform = `translateX(${pos * 100}%)`;
              }

              if (lightPanelRef.current) {
                const w = wipeEase(clamp(t / 1.4, 0, 1));
                lightPanelRef.current.style.clipPath = `inset(0 0 0 ${(1 - w) * 100}%)`;
              }

              if (topboxRef.current) {
                const s = outCubic(clamp(t / 1.8, 0, 1));
                topboxRef.current.style.transform = `translateX(${-slidePx * (1 - s)}px)`;
              }

              if (showcaseMetaRef.current) {
                const s = outCubic(clamp(t / 1.8, 0, 1));
                showcaseMetaRef.current.style.transform = `translateX(${-slidePx * 0.55 * (1 - s)}px)`;
                showcaseMetaRef.current.style.opacity = `${clamp((t - 0.35) / 0.5, 0, 1)}`;
              }

              const specOp = t < 0.45 ? 0 : clamp((t - 0.45) / 0.3, 0, 1);
              if (specDotRef.current) specDotRef.current.style.opacity = `${specOp}`;
              if (specThumbRef.current) specThumbRef.current.style.opacity = `${specOp}`;
              if (specSwatchRef.current) specSwatchRef.current.style.opacity = `${specOp}`;
            },
            () => {
              st.step = 'finish';
              st.pillPos = 5;
              st.lightPillPos = 5;
              if (lightPanelRef.current) lightPanelRef.current.style.clipPath = 'inset(0 0 0 0)';
              if (topboxRef.current) topboxRef.current.style.transform = 'translateX(0px)';
              if (showcaseMetaRef.current) {
                showcaseMetaRef.current.style.transform = 'translateX(0px)';
                showcaseMetaRef.current.style.opacity = '1';
              }
              setStep('finish');
              finishTransition();
            }
          );
          return;
        }

        // B. Back from Finish
        if (from === 'finish') {
          snapDarkSceneToStep(to);
          const targetTabIdx = STEP_TO_TAB_INDEX[to];
          st.lightPillPos = 5;
          const slidePx = layout.slidePx;

          const slideTargets = [
            worldRef.current,
            tickerRef.current,
            wheelCardsWrapRef.current,
            interiorRef.current,
            matCardsWrapRef.current,
          ];

          runTween(
            1.8,
            (t) => {
              const p = outCubic(clamp(t / 0.6, 0, 1));
              const pos = 5 + (targetTabIdx - 5) * p;
              st.lightPillPos = pos;
              if (lightPillRef.current) {
                lightPillRef.current.style.transform = `translateX(${pos * 100}%)`;
              }

              if (lightPanelRef.current) {
                const w = wipeEase(clamp(t / 1.4, 0, 1));
                lightPanelRef.current.style.clipPath = `inset(0 ${w * 100}% 0 0)`;
              }

              const s = outCubic(clamp(t / 1.8, 0, 1));
              const tx = slidePx * (1 - s);
              for (const el of slideTargets) {
                if (el) el.style.translate = `${tx}px 0px`;
              }
            },
            () => {
              if (lightPanelRef.current) {
                lightPanelRef.current.style.clipPath = 'inset(0 0 0 100%)';
              }
              for (const el of slideTargets) {
                if (el) el.style.translate = '';
              }
              finishTransition();
            }
          );
          return;
        }

        // C. Colours -> Wheels
        if (from === 'colours' && to === 'wheels') {
          if (tickerRef.current) tickerRef.current.style.pointerEvents = 'none';
          if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'auto';
          const staggers = [0, 0.1, 0.17];
          let landingTriggered = false;

          runTween(
            1.85,
            (t) => {
              st.pillPos = 2 + outCubic(clamp(t / 0.6, 0, 1));
              st.tickerAlpha = 1 - clamp(t / 0.6, 0, 1);
              st.zoom = t < 0.6 ? 0 : inOutQuart(clamp((t - 0.6) / 1.25, 0, 1));

              wheelCardRefs.current.forEach((card, i) => {
                if (!card) return;
                const start = 0.71 + staggers[i];
                card.style.opacity = `${t < start ? 0 : outCubic(clamp((t - start) / 0.5, 0, 1))}`;
              });

              if (t >= 1.58 && !landingTriggered) {
                landingTriggered = true;
                startLandingSpin(st.wheelIdx);
              }

              applyCameraAndLayout();
            },
            () => {
              st.step = 'wheels';
              st.zoom = 1;
              st.tickerAlpha = 0;
              st.pillPos = 3;
              wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '1'));
              applyCameraAndLayout();
              setStep('wheels');
              finishTransition();
            }
          );
          return;
        }

        // D. Wheels -> Colours
        if (from === 'wheels' && to === 'colours') {
          if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'none';
          const staggers = [0.2, 0.13, 0];
          const startAngles = [...st.rimAngles] as [number, number, number];

          runTween(
            2.1,
            (t) => {
              st.pillPos = 3 - outCubic(clamp(t / 0.6, 0, 1));

              wheelCardRefs.current.forEach((card, i) => {
                if (!card) return;
                const start = staggers[i];
                card.style.opacity = `${1 - outCubic(clamp((t - start) / 0.5, 0, 1))}`;
              });

              const zp = t < 0.25 ? 0 : inOutQuart(clamp((t - 0.25) / 1.25, 0, 1));
              st.zoom = 1 - zp;
              applyRimRotation(st.wheelIdx, startAngles[st.wheelIdx] * (1 - zp));

              st.tickerAlpha = t < 1.5 ? 0 : clamp((t - 1.5) / 0.6, 0, 1);

              applyCameraAndLayout();
            },
            () => {
              st.step = 'colours';
              st.zoom = 0;
              st.tickerAlpha = 1;
              st.pillPos = 2;
              applyRimRotation(st.wheelIdx, 0);
              if (tickerRef.current) tickerRef.current.style.pointerEvents = 'auto';
              wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
              applyCameraAndLayout();
              setStep('colours');
              finishTransition();
            }
          );
          return;
        }

        // E. Wheels -> Interior
        if (from === 'wheels' && to === 'interior') {
          if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'none';
          if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'auto';

          shotRefs.current.forEach((s, i) => {
            if (!s) return;
            s.style.opacity = i === st.matIdx ? '1' : '0';
            s.style.zIndex = i === st.matIdx ? '1' : '0';
            s.style.clipPath = 'none';
          });
          applyShotFraming(0);

          const wcStaggers = [0, 0.13, 0.2];
          const diag = Math.hypot(layout.vw, layout.vh);

          runTween(
            1.3,
            (t) => {
              wheelCardRefs.current.forEach((c, i) => {
                if (!c) return;
                c.style.opacity = `${1 - outCubic(clamp((t - wcStaggers[i]) / 0.5, 0, 1))}`;
              });

              if (t >= 0.1) {
                st.pillPos = 3 + outCubic(clamp((t - 0.1) / 0.6, 0, 1));
              }

              st.push = 0.22 * outCubic(clamp(t / 1.3, 0, 1));
              applyCameraAndLayout();

              const cam = computeCamera(layout, st.zoom, st.push);

              if (t >= 0.42 && t <= 1.07 && interiorRef.current && frameRef.current) {
                const dt = t - 0.42;
                const val = interpLogRadius(INTERIOR_DISC_TABLE, dt);
                const r = Math.min((val / 25) * cam.liveRimRadius, 1.2 * diag);
                interiorRef.current.style.clipPath = `circle(${r}px at ${cam.liveHubX}px ${cam.liveHubY}px)`;
                const fScale = Math.pow(Math.max(1, 330 / val), 0.45);
                frameRef.current.style.transformOrigin = `${cam.liveHubX}px ${cam.liveHubY}px`;
                frameRef.current.style.transform = `scale(${fScale})`;
              } else if (t > 1.07 && interiorRef.current && frameRef.current) {
                interiorRef.current.style.clipPath = 'none';
                const settleT = clamp((t - 1.07) / 0.2, 0, 1);
                const fScale = 1.02 - 0.02 * outCubic(settleT);
                frameRef.current.style.transform = `scale(${fScale})`;
              }

              matCardRefs.current.forEach((mc, i) => {
                if (!mc) return;
                const start = 0.5 + i * 0.075;
                mc.style.opacity = `${t < start ? 0 : clamp((t - start) / 0.2, 0, 1)}`;
              });
            },
            () => {
              st.step = 'interior';
              st.push = 0.22;
              st.pillPos = 4;
              if (interiorRef.current) interiorRef.current.style.clipPath = 'none';
              if (frameRef.current) {
                frameRef.current.style.transformOrigin = '50% 50%';
                frameRef.current.style.transform = 'scale(1)';
              }
              wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '0'));
              matCardRefs.current.forEach((mc) => mc && (mc.style.opacity = '1'));
              applyCameraAndLayout();
              setStep('interior');
              finishTransition();
            }
          );
          return;
        }

        // F. Interior -> Wheels
        if (from === 'interior' && to === 'wheels') {
          if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'none';
          if (wheelCardsWrapRef.current) wheelCardsWrapRef.current.style.pointerEvents = 'auto';
          const diag = Math.hypot(layout.vw, layout.vh);
          const wcStaggers = [0, 0.1, 0.17];

          runTween(
            1.4,
            (t) => {
              st.pillPos = 4 - outCubic(clamp(t / 0.6, 0, 1));

              matCardRefs.current.forEach((mc, i) => {
                if (!mc) return;
                const revIdx = MATERIALS.length - 1 - i;
                const start = revIdx * 0.075;
                mc.style.opacity = `${1 - clamp((t - start) / 0.2, 0, 1)}`;
              });

              const pp = t < 0.3 ? 0 : inOutCubic(clamp((t - 0.3) / 1.1, 0, 1));
              st.push = 0.22 * (1 - pp);
              applyCameraAndLayout();

              const cam = computeCamera(layout, st.zoom, st.push);

              if (t <= 0.85 && interiorRef.current && frameRef.current) {
                const u = clamp(t / 0.85, 0, 1);
                const revTime = 0.65 * (1 - u);
                const val = interpLogRadius(INTERIOR_DISC_TABLE, revTime);
                let r = Math.min((val / 25) * cam.liveRimRadius, 1.2 * diag);
                if (u > 0.85) {
                  r *= 1 - (u - 0.85) / 0.15;
                }
                interiorRef.current.style.clipPath = `circle(${r}px at ${cam.liveHubX}px ${cam.liveHubY}px)`;
                const fScale = Math.pow(Math.max(1, 330 / val), 0.45);
                frameRef.current.style.transformOrigin = `${cam.liveHubX}px ${cam.liveHubY}px`;
                frameRef.current.style.transform = `scale(${fScale})`;
              } else if (interiorRef.current) {
                interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
              }

              wheelCardRefs.current.forEach((c, i) => {
                if (!c) return;
                const start = 0.8 + wcStaggers[i];
                c.style.opacity = `${t < start ? 0 : outCubic(clamp((t - start) / 0.5, 0, 1))}`;
              });
            },
            () => {
              st.step = 'wheels';
              st.push = 0;
              st.pillPos = 3;
              if (interiorRef.current) interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
              if (frameRef.current) frameRef.current.style.transform = 'scale(1)';
              matCardRefs.current.forEach((mc) => mc && (mc.style.opacity = '0'));
              wheelCardRefs.current.forEach((c) => c && (c.style.opacity = '1'));
              applyCameraAndLayout();
              setStep('wheels');
              finishTransition();
            }
          );
          return;
        }

        // G. Direct Colours -> Interior
        if (from === 'colours' && to === 'interior') {
          if (tickerRef.current) tickerRef.current.style.pointerEvents = 'none';
          if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'auto';

          shotRefs.current.forEach((s, i) => {
            if (!s) return;
            s.style.opacity = i === st.matIdx ? '1' : '0';
            s.style.zIndex = i === st.matIdx ? '1' : '0';
            s.style.clipPath = 'none';
          });
          applyShotFraming(0);
          const diag = Math.hypot(layout.vw, layout.vh);

          runTween(
            1.75,
            (t) => {
              st.pillPos = 2 + 2 * outCubic(clamp(t / 0.7, 0, 1));
              st.tickerAlpha = 1 - clamp(t / 0.45, 0, 1);
              st.zoom = inOutQuart(clamp(t / 1.0, 0, 1));
              st.push = t < 0.4 ? 0 : 0.22 * outCubic(clamp((t - 0.4) / 1.2, 0, 1));
              applyCameraAndLayout();

              const cam = computeCamera(layout, st.zoom, st.push);
              if (t >= 0.88 && t <= 1.53 && interiorRef.current && frameRef.current) {
                const dt = t - 0.88;
                const val = interpLogRadius(INTERIOR_DISC_TABLE, dt);
                const r = Math.min((val / 25) * cam.liveRimRadius, 1.2 * diag);
                interiorRef.current.style.clipPath = `circle(${r}px at ${cam.liveHubX}px ${cam.liveHubY}px)`;
                const fScale = Math.pow(Math.max(1, 330 / val), 0.45);
                frameRef.current.style.transformOrigin = `${cam.liveHubX}px ${cam.liveHubY}px`;
                frameRef.current.style.transform = `scale(${fScale})`;
              } else if (t > 1.53 && interiorRef.current && frameRef.current) {
                interiorRef.current.style.clipPath = 'none';
                const fScale = 1.02 - 0.02 * outCubic(clamp((t - 1.53) / 0.2, 0, 1));
                frameRef.current.style.transform = `scale(${fScale})`;
              }

              matCardRefs.current.forEach((mc, i) => {
                if (!mc) return;
                const start = 0.95 + i * 0.075;
                mc.style.opacity = `${t < start ? 0 : clamp((t - start) / 0.2, 0, 1)}`;
              });
            },
            () => {
              st.step = 'interior';
              st.zoom = 1;
              st.push = 0.22;
              st.tickerAlpha = 0;
              st.pillPos = 4;
              if (interiorRef.current) interiorRef.current.style.clipPath = 'none';
              if (frameRef.current) {
                frameRef.current.style.transformOrigin = '50% 50%';
                frameRef.current.style.transform = 'scale(1)';
              }
              matCardRefs.current.forEach((mc) => mc && (mc.style.opacity = '1'));
              applyCameraAndLayout();
              setStep('interior');
              finishTransition();
            }
          );
          return;
        }

        // H. Direct Interior -> Colours
        if (from === 'interior' && to === 'colours') {
          if (matCardsWrapRef.current) matCardsWrapRef.current.style.pointerEvents = 'none';
          const diag = Math.hypot(layout.vw, layout.vh);

          runTween(
            1.9,
            (t) => {
              st.pillPos = 4 - 2 * outCubic(clamp(t / 0.7, 0, 1));

              matCardRefs.current.forEach((mc, i) => {
                if (!mc) return;
                const revIdx = MATERIALS.length - 1 - i;
                mc.style.opacity = `${1 - clamp((t - revIdx * 0.075) / 0.2, 0, 1)}`;
              });

              const zp = t < 0.35 ? 0 : inOutQuart(clamp((t - 0.35) / 1.15, 0, 1));
              st.zoom = 1 - zp;
              st.push = 0.22 * (1 - clamp(t / 0.9, 0, 1));
              applyCameraAndLayout();

              const cam = computeCamera(layout, st.zoom, st.push);
              if (t <= 0.75 && interiorRef.current && frameRef.current) {
                const u = clamp(t / 0.75, 0, 1);
                const revTime = 0.65 * (1 - u);
                const val = interpLogRadius(INTERIOR_DISC_TABLE, revTime);
                let r = Math.min((val / 25) * cam.liveRimRadius, 1.2 * diag);
                if (u > 0.85) r *= 1 - (u - 0.85) / 0.15;
                interiorRef.current.style.clipPath = `circle(${r}px at ${cam.liveHubX}px ${cam.liveHubY}px)`;
                const fScale = Math.pow(Math.max(1, 330 / val), 0.45);
                frameRef.current.style.transformOrigin = `${cam.liveHubX}px ${cam.liveHubY}px`;
                frameRef.current.style.transform = `scale(${fScale})`;
              } else if (interiorRef.current) {
                interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
              }

              st.tickerAlpha = t < 1.35 ? 0 : clamp((t - 1.35) / 0.55, 0, 1);
            },
            () => {
              st.step = 'colours';
              st.zoom = 0;
              st.push = 0;
              st.tickerAlpha = 1;
              st.pillPos = 2;
              if (interiorRef.current) interiorRef.current.style.clipPath = 'circle(0px at 0px 0px)';
              if (frameRef.current) frameRef.current.style.transform = 'scale(1)';
              if (tickerRef.current) tickerRef.current.style.pointerEvents = 'auto';
              matCardRefs.current.forEach((mc) => mc && (mc.style.opacity = '0'));
              applyCameraAndLayout();
              setStep('colours');
              finishTransition();
            }
          );
          return;
        }
      }
    },
    [
      applyCameraAndLayout,
      applyRimRotation,
      applyShotFraming,
      finishTransition,
      runTween,
      snapDarkSceneToStep,
      startLandingSpin,
    ]
  );

  useEffect(() => {
    executeRef.current = executeRequest;
  }, [executeRequest]);

  const enqueue = useCallback((req: QueueRequest) => {
    if (req.type === 'scroll') {
      const now = performance.now();
      const elapsed = now - lastScrollTimeRef.current;
      if (busyRef.current || elapsed < 1100) {
        queuedRef.current = req;
        if (!busyRef.current && !scrollTimerRef.current) {
          scrollTimerRef.current = window.setTimeout(() => {
            scrollTimerRef.current = null;
            if (!busyRef.current && queuedRef.current?.type === 'scroll') {
              const q = queuedRef.current;
              queuedRef.current = null;
              executeRef.current(q);
            }
          }, Math.max(0, 1100 - elapsed));
        }
        return;
      }
      executeRef.current(req);
      return;
    }

    if (busyRef.current) {
      queuedRef.current = req;
      return;
    }
    executeRef.current(req);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let built: ProcessedAssets | null = null;
    const tweens = activeTweensRef.current;

    const init = async () => {
      try {
        const [, assetRes] = await Promise.all([
          document.fonts ? document.fonts.ready : Promise.resolve(),
          buildConfiguratorAssets(),
        ]);
        if (cancelled) {
          assetRes.cleanup();
          return;
        }
        built = assetRes;
        setAssets(assetRes);
        requestAnimationFrame(() => {
          updateLayout();
          setReady(true);
        });
      } catch (err) {
        console.error('Asset initialization error:', err);
        if (!cancelled) {
          updateLayout();
          setReady(true);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      built?.cleanup();
      for (const id of tweens) {
        cancelAnimationFrame(id);
      }
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, [updateLayout]);

  useEffect(() => {
    updateLayout();
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, [updateLayout]);

  useEffect(() => {
    let rafId = 0;
    const loop = () => {
      const st = animRef.current;
      const layout = layoutRef.current;
      if (layout && arrowRef.current) {
        const targetX = st.mouseX + 16;
        const targetY = st.mouseY + 14;
        st.arrowX += (targetX - st.arrowX) * 0.22;
        st.arrowY += (targetY - st.arrowY) * 0.22;

        const targetAngle = st.mouseX < layout.vw / 2 ? 180 : 0;
        st.arrowAngle += (targetAngle - st.arrowAngle) * 0.18;

        const targetVis = st.step === 'colours' && st.hasPointer && !layout.mob ? 1 : 0;
        st.arrowVis += (targetVis - st.arrowVis) * 0.12;

        const op = st.arrowVis * st.arrowGhost;
        arrowRef.current.style.transform = `translate3d(${st.arrowX - 14}px, ${
          st.arrowY - 14
        }px, 0) rotate(${st.arrowAngle}deg)`;
        arrowRef.current.style.opacity = `${op}`;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      animRef.current.mouseX = e.clientX;
      animRef.current.mouseY = e.clientY;
      animRef.current.hasPointer = true;
    };

    const onWheel = (e: WheelEvent) => {
      if (checkoutOpen) return;
      const st = animRef.current;
      const layout = layoutRef.current;
      if (st.step === 'finish' && layout?.tab) return;
      e.preventDefault();

      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dy) < 2) return;

      const now = performance.now();
      const g = wheelGestureRef.current;
      const dir = dy > 0 ? 1 : -1;
      const mag = Math.abs(dy);

      const isQuiet = now - g.lastEventTime > 180;
      const isDirChange = dir !== g.lastDir;
      const isStrongPush =
        mag >= 12 &&
        mag >= 1.6 * g.lastDelta &&
        now - g.gestureStartTime >= 250;

      if (isQuiet || isDirChange || isStrongPush) {
        g.gestureStartTime = now;
        g.firedInGesture = false;
      }

      g.lastEventTime = now;
      g.lastDelta = mag;
      g.lastDir = dir;

      if (!g.firedInGesture) {
        g.firedInGesture = true;
        enqueue({ type: 'scroll', delta: dir });
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (checkoutOpen || !touchStartRef.current || e.changedTouches.length === 0) return;
      const st = animRef.current;
      const layout = layoutRef.current;
      if (st.step === 'finish' && layout?.tab) return;

      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
      touchStartRef.current = null;

      if (Math.abs(dy) >= 50 && Math.abs(dy) > 1.2 * Math.abs(dx)) {
        enqueue({ type: 'scroll', delta: dy < 0 ? 1 : -1 });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (checkoutOpen) {
        if (e.key === 'Escape') setCheckoutOpen(false);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const st = animRef.current;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        enqueue({ type: 'scroll', delta: 1 });
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        enqueue({ type: 'scroll', delta: -1 });
      } else if (e.key === 'ArrowRight' && st.step === 'colours') {
        e.preventDefault();
        enqueue({ type: 'scroll', delta: 1 });
      } else if (e.key === 'ArrowLeft' && st.step === 'colours') {
        e.preventDefault();
        enqueue({ type: 'scroll', delta: -1 });
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [checkoutOpen, enqueue]);

  const handleNextStep = () => {
    const idx = STEP_ORDER.indexOf(animRef.current.step);
    if (idx >= 0 && idx < STEP_ORDER.length - 1) {
      enqueue({ type: 'step', target: STEP_ORDER[idx + 1] });
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (animRef.current.step !== 'colours') return;
    const vw = window.innerWidth;
    const delta = e.clientX < vw / 2 ? -1 : 1;
    const nextIdx = clampOptionIndex(animRef.current.paintIdx, delta, PAINTS.length);
    if (nextIdx !== animRef.current.paintIdx) {
      enqueue({ type: 'colour', index: nextIdx });
    }
  };

  const handleReserveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reservationEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setReservationError('Please enter a valid email address.');
      return;
    }
    setReservationError('');
    setReservedCode('KGT-2026-419');
  };

  const currentPaint = PAINTS[paintIdx];
  const currentWheel = WHEELS[wheelIdx];
  const currentMat = MATERIALS[matIdx];
  const optionsPrice = currentPaint.price + currentWheel.price + currentMat.price;
  const totalPrice = BASE_PRICE + optionsPrice;
  const specCode = `KGT-${currentPaint.num}${currentWheel.num}${currentMat.num}`;

  const handleCopySpec = async () => {
    const summary = `${BRAND_NAME} (${specCode}) | Exterior: ${currentPaint.name} | Wheels: ${currentWheel.name} | Interior: ${currentMat.fullName} | Total: ${formatCurrency(totalPrice)}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2000);
    } catch {
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2000);
    }
  };

  return (
    <div
      id="app"
      className={ready ? 'ready' : ''}
      data-ready={ready ? 'true' : 'false'}
      data-step={step}
      data-paint={currentPaint.id}
      data-wheel={currentWheel.id}
      data-material={currentMat.id}
    >
      {/* DARK SCENE */}
      <div id="dark" aria-hidden={step === 'finish'} inert={step === 'finish'}>
        <header ref={darkHeaderRef} className="cfg-header dark">
          <div className="cfg-brand">{BRAND_NAME}</div>
          <nav className="cfg-tabbar" role="tablist" aria-label="Configuration steps">
            <div ref={darkPillRef} className="cfg-pill" aria-hidden="true" />
            {TABS.map((t) => {
              if (!t.step) {
                return (
                  <span key={t.label} className="cfg-tab deco" aria-disabled="true">
                    {t.label}
                  </span>
                );
              }
              const targetStep = t.step;
              return (
                <button
                  key={t.label}
                  type="button"
                  role="tab"
                  aria-selected={step === targetStep}
                  className={`cfg-tab ${step === targetStep ? 'active' : ''}`}
                  onClick={() => enqueue({ type: 'step', target: targetStep })}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
          <div className="cfg-price">{formatCurrency(totalPrice)}</div>
          <button
            type="button"
            className="cfg-cta"
            onClick={handleNextStep}
            aria-label="Next step"
          >
            <span>Next step</span>
            <ArrowRight size={12} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        {step === 'colours' && (
          <div
            className="stage-hit"
            data-testid="stage-hit"
            onClick={handleStageClick}
            aria-hidden="true"
          />
        )}

        {/* Camera World */}
        <div id="world" ref={worldRef}>
          <div id="layers">
            {PAINTS.map((p, idx) => (
              <div
                key={p.id}
                ref={(el) => {
                  paintLayerRefs.current[idx] = el;
                }}
                className="paint-layer"
                style={{
                  backgroundColor: p.tone,
                  opacity: idx === 0 ? 1 : 0,
                  zIndex: idx === 0 ? 1 : 0,
                }}
              >
                <div
                  ref={(el) => {
                    carboxRefs.current[idx] = el;
                  }}
                  className="carbox"
                >
                  {assets?.sideUrls[idx] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={assets.sideUrls[idx]}
                      alt={`${BRAND_NAME} side profile in ${p.name}`}
                      className="car-side-img"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div id="rimbox" ref={rimboxRef} className="carbox">
            {[0, 1].map((slotIdx) => (
              <div
                key={slotIdx}
                ref={(el) => {
                  slotRefs.current[slotIdx] = el;
                }}
                className="wheel-slot"
              >
                <div
                  ref={(el) => {
                    dipRefs.current[slotIdx] = el;
                  }}
                  className="dip"
                />
                {WHEELS.map((w, wIdx) => (
                  <div
                    key={w.id}
                    ref={(el) => {
                      rsRefs.current[slotIdx][wIdx] = el;
                    }}
                    className="rs"
                    style={{ opacity: wIdx === 0 ? 1 : 0 }}
                  >
                    {assets?.wheels[wIdx] && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          ref={(el) => {
                            rimImgRefs.current[slotIdx][wIdx] = el;
                          }}
                          src={assets.wheels[wIdx].rimUrl}
                          alt=""
                          className="rim"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          ref={(el) => {
                            calImgRefs.current[slotIdx][wIdx] = el;
                          }}
                          src={assets.wheels[wIdx].caliperUrl}
                          alt=""
                          className="cal"
                        />
                      </>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Colour Ticker */}
        <div id="ticker" ref={tickerRef}>
          <div id="track" ref={trackRef}>
            {PAINTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                ref={(el) => {
                  tkItemRefs.current[idx] = el;
                }}
                className={`tk ${paintIdx === idx ? 'active' : ''}`}
                aria-pressed={paintIdx === idx}
                aria-label={`${p.num} ${p.name}`}
                onClick={() => enqueue({ type: 'colour', index: idx })}
              >
                <span className="tk-num">{p.num}</span>
                <span className="tk-name">{p.name}</span>
                <span className="tk-dot" style={{ backgroundColor: p.dot }} />
                {idx < PAINTS.length - 1 && (
                  <span className="tk-sep" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Wheel Cards */}
        <div id="wheelCards" ref={wheelCardsWrapRef}>
          {WHEELS.map((w, idx) => (
            <button
              key={w.id}
              type="button"
              ref={(el) => {
                wheelCardRefs.current[idx] = el;
              }}
              className={`wc ${wheelIdx === idx ? 'active' : ''}`}
              aria-pressed={wheelIdx === idx}
              aria-label={`${w.num} ${w.name} ${w.subtitle}`}
              onClick={() => enqueue({ type: 'wheel', index: idx })}
            >
              <div className="wc-info">
                <div className="wc-title">
                  <span className="wc-num">{w.num}</span>
                  <span>{w.name}</span>
                </div>
                <div className="wc-sub">{w.subtitle}</div>
              </div>
              {assets?.wheels[idx] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={assets.wheels[idx].thumbUrl}
                  alt={w.name}
                  className="wc-thumb"
                />
              )}
            </button>
          ))}
        </div>

        {/* Interior Circle Reveal */}
        <div id="interior" ref={interiorRef}>
          <div id="frame" ref={frameRef}>
            {MATERIALS.map((m, idx) => (
              <div
                key={m.id}
                ref={(el) => {
                  shotRefs.current[idx] = el;
                }}
                className="shot"
                style={{
                  opacity: idx === 0 ? 1 : 0,
                  zIndex: idx === 0 ? 1 : 0,
                }}
              >
                {assets?.interiorUrls[idx] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={assets.interiorUrls[idx]}
                    alt={`${BRAND_NAME} interior in ${m.fullName}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Material Cards */}
        <div id="matCards" ref={matCardsWrapRef}>
          {MATERIALS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              ref={(el) => {
                matCardRefs.current[idx] = el;
              }}
              className={`mc ${matIdx === idx ? 'active' : ''}`}
              aria-pressed={matIdx === idx}
              aria-label={`${m.num} ${m.title} ${m.subtitle}`}
              onClick={() => enqueue({ type: 'mat', index: idx })}
            >
              <div className="mc-title">
                <span className="mc-num">{m.num} </span>
                <span>{m.title}</span>
                <span className="mc-sub">{m.subtitle}</span>
              </div>
              <div className="mc-swatch">
                <div
                  className="mc-swatch-l"
                  style={
                    assets?.swatchUrls[idx]
                      ? { backgroundImage: `url(${assets.swatchUrls[idx]})` }
                      : undefined
                  }
                />
                <div
                  className="mc-swatch-r"
                  style={
                    assets?.swatchUrls[idx]
                      ? { backgroundImage: `url(${assets.swatchUrls[idx]})` }
                      : undefined
                  }
                />
              </div>
            </button>
          ))}
        </div>

        {/* Pointer Follower Arrow */}
        <div id="arrow" ref={arrowRef} aria-hidden="true">
          <ArrowRight size={28} strokeWidth={1.6} />
        </div>
      </div>

      {/* FINISH LIGHT PANEL (Redesigned Atelier Summary) */}
      <div
        id="light"
        ref={lightPanelRef}
        aria-hidden={step !== 'finish'}
        inert={step !== 'finish'}
      >
        <header className="cfg-header light">
          <div className="cfg-brand">{BRAND_NAME}</div>
          <nav
            className="cfg-tabbar light"
            role="tablist"
            aria-label="Configuration summary steps"
          >
            <div ref={lightPillRef} className="cfg-pill" aria-hidden="true" />
            {TABS.map((t) => {
              if (!t.step) {
                return (
                  <span key={t.label} className="cfg-tab deco" aria-disabled="true">
                    {t.label}
                  </span>
                );
              }
              const targetStep = t.step;
              return (
                <button
                  key={t.label}
                  type="button"
                  role="tab"
                  aria-selected={step === targetStep}
                  className={`cfg-tab ${step === targetStep ? 'active' : ''}`}
                  onClick={() => enqueue({ type: 'step', target: targetStep })}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
          <div className="cfg-price">{formatCurrency(totalPrice)}</div>
          <button
            type="button"
            className="cfg-cta light"
            onClick={() => {
              setReservedCode(null);
              setReservationError('');
              setCheckoutOpen(true);
            }}
          >
            <span>Reserve</span>
            <ArrowRight size={12} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <div id="topbox" ref={topboxRef}>
          {PAINTS.map((p, idx) =>
            assets?.topUrls[idx] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={p.id}
                src={assets.topUrls[idx]}
                alt={`${BRAND_NAME} top-down view in ${p.name}`}
                className="top-car-img"
                style={{ opacity: paintIdx === idx ? 1 : 0 }}
              />
            ) : null
          )}
        </div>

        <div id="showcaseMeta" ref={showcaseMetaRef}>
          <div className="showcase-kicker">
            Dual-Motor AWD · Launch Allocation
          </div>
          <div className="showcase-metrics">
            <div className="showcase-metric">
              <div className="showcase-metric-val">910 hp</div>
              <div className="showcase-metric-lbl">Peak Output</div>
            </div>
            <div className="showcase-metric">
              <div className="showcase-metric-val">2.4 s</div>
              <div className="showcase-metric-lbl">0–100 km/h</div>
            </div>
            <div className="showcase-metric">
              <div className="showcase-metric-val">680 km</div>
              <div className="showcase-metric-lbl">WLTP Range</div>
            </div>
          </div>
        </div>

        <div id="specs" ref={specsRef}>
          <div className="specs-header">
            <div className="specs-title">Your Specification</div>
            <div className="specs-actions">
              <span className="specs-code">{specCode}</span>
              <button
                type="button"
                className="copy-spec-btn"
                onClick={handleCopySpec}
                aria-label="Copy build specification"
              >
                {copiedSpec ? (
                  <>
                    <Check size={12} strokeWidth={2} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} strokeWidth={1.8} />
                    <span>Copy Spec</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="specs-grid">
            <button
              type="button"
              className="spec-card"
              onClick={() => enqueue({ type: 'step', target: 'colours' })}
            >
              <div className="spec-text">
                <div className="spec-label-row">
                  <span className="spec-label">Exterior</span>
                  <span className="spec-edit">Edit</span>
                </div>
                <div className="spec-val">{currentPaint.name}</div>
                <span className="spec-sub-line">
                  {currentPaint.price === 0
                    ? 'Included'
                    : `+${formatCurrency(currentPaint.price)}`}
                </span>
              </div>
              <div
                ref={specDotRef}
                className="spec-dot"
                style={{ backgroundColor: currentPaint.dot }}
              />
            </button>

            <button
              type="button"
              className="spec-card"
              onClick={() => enqueue({ type: 'step', target: 'wheels' })}
            >
              <div className="spec-text">
                <div className="spec-label-row">
                  <span className="spec-label">Wheels</span>
                  <span className="spec-edit">Edit</span>
                </div>
                <div className="spec-val">{currentWheel.name}</div>
                <span className="spec-sub-line">
                  {currentWheel.price === 0
                    ? 'Included'
                    : `+${formatCurrency(currentWheel.price)}`}
                </span>
              </div>
              {assets?.wheels[wheelIdx] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  ref={specThumbRef}
                  src={assets.wheels[wheelIdx].thumbUrl}
                  alt={currentWheel.name}
                  className="spec-thumb"
                />
              )}
            </button>

            <button
              type="button"
              className="spec-card span-2"
              onClick={() => enqueue({ type: 'step', target: 'interior' })}
            >
              <div className="spec-text">
                <div className="spec-label-row">
                  <span className="spec-label">Interior Atelier</span>
                  <span className="spec-edit">Edit</span>
                </div>
                <div className="spec-val">{currentMat.fullName}</div>
                <span className="spec-sub-line">
                  {currentMat.price === 0
                    ? 'Standard Touring Trim · Included'
                    : `Bespoke Cabin Package · +${formatCurrency(currentMat.price)}`}
                </span>
              </div>
              <div ref={specSwatchRef} className="spec-swatch">
                <div
                  className="mc-swatch-l"
                  style={
                    assets?.swatchUrls[matIdx]
                      ? { backgroundImage: `url(${assets.swatchUrls[matIdx]})` }
                      : undefined
                  }
                />
                <div
                  className="mc-swatch-r"
                  style={
                    assets?.swatchUrls[matIdx]
                      ? { backgroundImage: `url(${assets.swatchUrls[matIdx]})` }
                      : undefined
                  }
                />
              </div>
            </button>
          </div>

          <div className="price-breakdown">
            <div className="price-row">
              <span>Base Vehicle ({BRAND_NAME})</span>
              <span>{formatCurrency(BASE_PRICE)}</span>
            </div>
            <div className="price-row">
              <span>Configured Options</span>
              <span>
                {optionsPrice === 0 ? '$ 0' : `+${formatCurrency(optionsPrice)}`}
              </span>
            </div>
            <div className="price-total-row">
              <span className="price-total-label">Total Estimated Price</span>
              <span className="price-total-val">{formatCurrency(totalPrice)}</span>
            </div>
          </div>
        </div>

        {/* Allocation Modal */}
        {checkoutOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          >
            <div className="w-full max-w-md border border-[#ddd7cf] bg-[#faf8f5] p-7 text-[#1c1e22]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#7c7770]">
                    Build Allocation · {specCode}
                  </div>
                  <h2 id="checkout-title" className="mt-1 text-xl font-normal">
                    {BRAND_NAME} — {formatCurrency(totalPrice)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  aria-label="Close checkout"
                  className="flex h-9 w-9 items-center justify-center border border-[#ddd7cf] text-[#676561] transition-colors hover:text-[#1c1e22]"
                >
                  <X size={16} strokeWidth={1.6} />
                </button>
              </div>

              <div className="mt-5 space-y-2 border-y border-[#ddd7cf] py-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#7c7770]">Exterior</span>
                  <span>
                    {currentPaint.name} ({currentPaint.finishNote})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7c7770]">Wheels</span>
                  <span>{currentWheel.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7c7770]">Interior</span>
                  <span>{currentMat.title}</span>
                </div>
                <div className="flex justify-between pt-1 font-medium">
                  <span>Refundable Deposit</span>
                  <span className="tabular-nums">$ 5,000</span>
                </div>
              </div>

              {reservedCode ? (
                <div className="mt-5 space-y-4">
                  <div className="flex items-center gap-3 border border-[#ddd7cf] bg-[#f2efeb] p-4 text-sm">
                    <Check size={18} className="shrink-0 text-[#c46835]" />
                    <div>
                      <div className="font-medium">
                        Build Reserved ({reservedCode})
                      </div>
                      <div className="text-xs text-[#676561]">
                        Specification dispatched to {reservationEmail}.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckoutOpen(false)}
                    className="h-11 w-full bg-[#17191d] text-xs font-medium text-white transition-opacity hover:opacity-85"
                  >
                    Return to Summary
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReserveSubmit} className="mt-5 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="reserve-email"
                      className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#7c7770]"
                    >
                      Email for Build Sheet
                    </label>
                    <input
                      id="reserve-email"
                      type="email"
                      value={reservationEmail}
                      onChange={(e) => {
                        setReservationEmail(e.target.value);
                        if (reservationError) setReservationError('');
                      }}
                      placeholder="driver@domain.com"
                      className="mt-2 h-11 w-full border border-[#ddd7cf] bg-white px-3 text-sm text-[#1c1e22] outline-none focus:border-[#c46835]"
                    />
                    {reservationError && (
                      <p className="mt-1.5 text-xs text-[#c46835]">{reservationError}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="flex h-11 w-full items-center justify-center gap-2 bg-[#c46835] text-xs font-medium text-white transition-opacity hover:opacity-88"
                  >
                    <span>Confirm Reservation</span>
                    <ArrowRight size={13} strokeWidth={1.8} />
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
