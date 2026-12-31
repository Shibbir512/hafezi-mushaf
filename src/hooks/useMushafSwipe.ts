import { useCallback, useEffect, useRef } from 'react';
import type { RefObject, TouchEvent } from 'react';

export type PageTransitionDir = 'next-h' | 'prev-h' | 'next-v' | 'prev-v';

interface UseMushafSwipeOptions {
  /** Scroll container used for EPUB reflow mode (> 100% zoom). */
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  /** True when zoom > 100% (EPUB vertical scroll mode). */
  isReflowMode: boolean;
  /** Disable gestures when any modal/sheet is open or outside Mushaf view. */
  disabled: boolean;
  /** Returns true while pinching or during the 250ms post-pinch cooldown. */
  shouldIgnoreGesture?: () => boolean;
  canGoNext: boolean;
  canGoPrev: boolean;
  /** When true, ArrowDown reveals the next Lukma Test line instead of turning pages. */
  blockArrowDownForLukma?: boolean;
  onNextPage: (dir: PageTransitionDir) => void;
  onPrevPage: (dir: PageTransitionDir) => void;
  minDistance?: number;
}

interface TouchStartSnapshot {
  x: number;
  y: number;
  startedAtTop: boolean;
  startedAtBottom: boolean;
  multiTouch: boolean;
}

const EDGE_TOLERANCE_PX = 4;
const AXIS_DOMINANCE_RATIO = 1.15;

/**
 * 4-direction swipe & desktop keyboard navigation for the 15-Line Indo-Pak Mushaf:
 *  - Horizontal (RTL book standard): Swipe Right → Next, Swipe Left → Previous
 *  - Vertical: Swipe Up → Next, Swipe Down → Previous
 *    (In EPUB reflow mode > 100%, vertical swipe turns pages ONLY at top/bottom scroll edges.)
 *  - Keyboard: ArrowLeft / ArrowDown / PageDown → Next, ArrowRight / ArrowUp / PageUp → Previous
 */
export function useMushafSwipe({
  scrollContainerRef,
  isReflowMode,
  disabled,
  shouldIgnoreGesture,
  canGoNext,
  canGoPrev,
  blockArrowDownForLukma = false,
  onNextPage,
  onPrevPage,
  minDistance = 55,
}: UseMushafSwipeOptions) {
  const startRef = useRef<TouchStartSnapshot | null>(null);

  const handleTouchStart = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      if (disabled || shouldIgnoreGesture?.()) {
        startRef.current = null;
        return;
      }

      if (event.touches.length >= 2) {
        startRef.current = {
          x: 0,
          y: 0,
          startedAtTop: false,
          startedAtBottom: false,
          multiTouch: true,
        };
        return;
      }

      const touch = event.touches[0];
      if (!touch) return;

      const el = scrollContainerRef.current;
      const startedAtTop = !el || el.scrollTop <= EDGE_TOLERANCE_PX;
      const startedAtBottom =
        !el || el.scrollTop + el.clientHeight >= el.scrollHeight - EDGE_TOLERANCE_PX;

      startRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        startedAtTop,
        startedAtBottom,
        multiTouch: false,
      };
    },
    [disabled, shouldIgnoreGesture, scrollContainerRef],
  );

  const handleTouchMove = useCallback((event: TouchEvent<HTMLElement>) => {
    if (event.touches.length >= 2 || shouldIgnoreGesture?.()) {
      if (startRef.current) startRef.current.multiTouch = true;
    }
  }, [shouldIgnoreGesture]);

  const handleTouchEnd = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || start.multiTouch || disabled || shouldIgnoreGesture?.()) return;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;
      const absDx = Math.abs(deltaX);
      const absDy = Math.abs(deltaY);

      // Ignore short taps so word selection remains 100% crisp
      if (absDx < minDistance && absDy < minDistance) return;

      // Dominant horizontal swipe (always turns pages cleanly, even in reflow mode)
      if (absDx >= minDistance && absDx >= absDy * AXIS_DOMINANCE_RATIO) {
        if (deltaX > 0) {
          if (canGoNext) onNextPage('next-h');
        } else if (canGoPrev) {
          onPrevPage('prev-h');
        }
        return;
      }

      // Dominant vertical swipe
      if (absDy >= minDistance && absDy >= absDx * AXIS_DOMINANCE_RATIO) {
        const el = scrollContainerRef.current;
        if (isReflowMode && el) {
          const isAtTopNow = el.scrollTop <= EDGE_TOLERANCE_PX;
          const isAtBottomNow =
            el.scrollTop + el.clientHeight >= el.scrollHeight - EDGE_TOLERANCE_PX;

          // Swipe Up (Next) only when already at bottom before AND after gesture
          if (deltaY < 0) {
            if (start.startedAtBottom && isAtBottomNow && canGoNext) {
              onNextPage('next-v');
            }
            return;
          }

          // Swipe Down (Prev) only when already at top before AND after gesture
          if (start.startedAtTop && isAtTopNow && canGoPrev) {
            onPrevPage('prev-v');
          }
          return;
        }

        if (deltaY < 0) {
          if (canGoNext) onNextPage('next-v');
        } else if (canGoPrev) {
          onPrevPage('prev-v');
        }
      }
    },
    [
      disabled,
      shouldIgnoreGesture,
      minDistance,
      canGoNext,
      canGoPrev,
      isReflowMode,
      scrollContainerRef,
      onNextPage,
      onPrevPage,
    ],
  );

  // Desktop keyboard navigation
  useEffect(() => {
    if (disabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageDown') {
        if (canGoNext) {
          event.preventDefault();
          onNextPage(event.key === 'ArrowLeft' ? 'next-h' : 'next-v');
        }
      } else if (event.key === 'ArrowRight' || event.key === 'PageUp') {
        if (canGoPrev) {
          event.preventDefault();
          onPrevPage(event.key === 'ArrowRight' ? 'prev-h' : 'prev-v');
        }
      } else if (event.key === 'ArrowDown') {
        if (!blockArrowDownForLukma && canGoNext) {
          event.preventDefault();
          onNextPage('next-v');
        }
      } else if (event.key === 'ArrowUp') {
        if (canGoPrev) {
          event.preventDefault();
          onPrevPage('prev-v');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, canGoNext, canGoPrev, blockArrowDownForLukma, onNextPage, onPrevPage]);

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
