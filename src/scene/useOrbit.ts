import { useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { PanResponder, Platform, View, type GestureResponderEvent } from 'react-native';
import { initialView } from './Viewer';

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value));
}

export function useOrbit(play: () => void, hasPet: boolean) {
  const surface = useRef<ComponentRef<typeof View>>(null);
  const view = useRef({ ...initialView }).current;
  useEffect(() => {
    if (Platform.OS !== 'web' || !hasPet) return;
    const node = surface.current as unknown as HTMLElement;
    node.style.touchAction = 'none';
    function zoom(event: WheelEvent) {
      event.preventDefault();
      view.zoom = clamp(view.zoom * Math.exp(-event.deltaY * 0.0015), 0.66, 1.65);
    }
    node.addEventListener('wheel', zoom, { passive: false });
    return () => node.removeEventListener('wheel', zoom);
  }, [view, hasPet]);

  const responder = useMemo(() => {
    let x = 0,
      y = 0,
      gap = 0,
      moved = false;
    function start(event: GestureResponderEvent) {
      const [a, b] = event.nativeEvent.touches;
      if (!a) return;
      x = a.pageX;
      y = a.pageY;
      gap = b ? Math.hypot(x - b.pageX, y - b.pageY) : 0;
      if (b) moved = true;
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant(event) {
        moved = false;
        start(event);
      },
      onPanResponderStart: start,
      onPanResponderEnd: start,
      onPanResponderMove(event) {
        const [a, b] = event.nativeEvent.touches;
        if (!a) return;
        if (b) {
          const next = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
          if (gap > 0) view.zoom = clamp((view.zoom * next) / gap, 0.66, 1.65);
          gap = next;
          moved = true;
        } else {
          if (!moved && Math.hypot(a.pageX - x, a.pageY - y) < 5) return;
          moved = true;
          view.yaw -= (a.pageX - x) * 0.012;
          view.elevation = clamp(view.elevation + (a.pageY - y) * 0.006, 0.06, 0.8);
          x = a.pageX;
          y = a.pageY;
        }
      },
      onPanResponderRelease() {
        if (!moved) play();
      },
    });
  }, [play, view]);
  return {
    view,
    surface,
    handlers: responder.panHandlers,
    reset: () => Object.assign(view, initialView),
  };
}
