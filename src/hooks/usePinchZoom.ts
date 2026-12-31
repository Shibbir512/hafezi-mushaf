import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT } from '../types/mushaf';

interface UsePinchZoomOptions {
  targetRef: RefObject<HTMLElement | null>;
  zoomPercent: number;
  onZoomChange: (nextZoom: number) => void;
  onPinchEnd?: (finalZoom: number) => void;
  disabled?: boolean;
  minZoom?: number;
  maxZoom?: number;
  snapThreshold?: number;
  cooldownMs?: number;
}

function getTouchDistance(t1: Touch, t2: Touch): number {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

/**
 * Smooth 2-finger pinch-to-zoom hook (100% <-> 220%) for mobile EPUB Reflow mode.
 * Calls e.preventDefault() only during 2-finger gestures so 1-finger scroll & tap stay native.
 */
export function usePinchZoom({
  targetRef,
  zoomPercent,
  onZoomChange,
  onPinchEnd,
  disabled = false,
  minZoom = MIN_ZOOM_PERCENT,
  maxZoom = MAX_ZOOM_PERCENT,
  snapThreshold = 104,
  cooldownMs = 250,
}: UsePinchZoomOptions) {
  const currentZoomRef = useRef(zoomPercent);
  const startDistRef = useRef<number>(0);
  const startZoomRef = useRef<number>(zoomPercent);
  const isPinchingRef = useRef(false);
  const lastEmittedRef = useRef<number>(zoomPercent);
  const lastPinchEndRef = useRef<number>(0);

  const onZoomChangeRef = useRef(onZoomChange);
  const onPinchEndRef = useRef(onPinchEnd);

  useEffect(() => {
    currentZoomRef.current = zoomPercent;
    if (!isPinchingRef.current) {
      lastEmittedRef.current = zoomPercent;
    }
  }, [zoomPercent]);

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  useEffect(() => {
    onPinchEndRef.current = onPinchEnd;
  }, [onPinchEnd]);

  const isPinchCooldownActive = useCallback(() => {
    return isPinchingRef.current || Date.now() - lastPinchEndRef.current < cooldownMs;
  }, [cooldownMs]);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || disabled) return;

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        const t1 = event.touches[0];
        const t2 = event.touches[1];
        const dist = getTouchDistance(t1, t2);
        if (dist > 0) {
          isPinchingRef.current = true;
          startDistRef.current = dist;
          startZoomRef.current = currentZoomRef.current;
          lastEmittedRef.current = currentZoomRef.current;
        }
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!isPinchingRef.current || event.touches.length !== 2) return;
      event.preventDefault();

      const t1 = event.touches[0];
      const t2 = event.touches[1];
      const dist = getTouchDistance(t1, t2);
      if (startDistRef.current <= 0 || dist <= 0) return;

      const scale = dist / startDistRef.current;
      let next = Math.round(startZoomRef.current * scale);
      if (next <= snapThreshold) {
        next = minZoom;
      } else {
        next = Math.max(minZoom, Math.min(maxZoom, next));
      }

      if (next !== lastEmittedRef.current) {
        lastEmittedRef.current = next;
        currentZoomRef.current = next;
        onZoomChangeRef.current(next);
      }
    };

    const finishPinch = (event: TouchEvent) => {
      if (!isPinchingRef.current) return;
      if (event.touches.length < 2) {
        isPinchingRef.current = false;
        startDistRef.current = 0;
        lastPinchEndRef.current = Date.now();
        onPinchEndRef.current?.(lastEmittedRef.current);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', finishPinch, { passive: true });
    el.addEventListener('touchcancel', finishPinch, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', finishPinch);
      el.removeEventListener('touchcancel', finishPinch);
    };
  }, [targetRef, disabled, minZoom, maxZoom, snapThreshold]);

  return {
    isPinchCooldownActive,
  };
}
