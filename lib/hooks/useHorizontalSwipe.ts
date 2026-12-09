"use client";

import { useRef, type MouseEvent, type PointerEvent } from "react";

export function useHorizontalSwipe(onSwipe?: (direction: "left" | "right") => void) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastSwipe = useRef(-Infinity);

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!onSwipe || event.pointerType !== "touch" || !event.isPrimary || !event.currentTarget.contains(event.target as Node)) return;
      start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      lastSwipe.current = -Infinity;
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      if (start.current?.id === event.pointerId) start.current = null;
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (!origin || origin.id !== event.pointerId) return;
      start.current = null;
      const horizontal = event.clientX - origin.x;
      const vertical = event.clientY - origin.y;
      if (Math.abs(horizontal) < 42 || Math.abs(horizontal) <= Math.abs(vertical) * 1.4) return;
      lastSwipe.current = event.timeStamp;
      onSwipe?.(horizontal > 0 ? "right" : "left");
    },
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (event.currentTarget.contains(event.target as Node) && event.detail !== 0 && event.timeStamp - lastSwipe.current < 400) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
