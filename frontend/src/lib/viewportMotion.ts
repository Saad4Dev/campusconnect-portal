import { useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
let mediaPreference: MediaQueryList | undefined;
function motionMedia() { return mediaPreference ??= window.matchMedia(reducedMotionQuery); }
function subscribeToMotionPreference(notify: () => void) {
  const media = motionMedia();
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
function motionPreference() { return motionMedia().matches; }
export function useReducedMotionPreference() {
  return useSyncExternalStore(subscribeToMotionPreference, motionPreference, () => false);
}

const entered = new WeakSet<Element>();
const listeners = new Map<Element, Set<() => void>>();
let observer: IntersectionObserver | undefined;

// Counters and their graphs share an observer and a stable, untransformed scope.
export function whenVisible(element: Element, callback: () => void) {
  if (
    entered.has(element) ||
    !window.IntersectionObserver ||
    motionPreference()
  ) {
    callback();
    return () => {};
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entered.add(entry.target);
        const callbacks = listeners.get(entry.target);
        listeners.delete(entry.target);
        observer?.unobserve(entry.target);
        callbacks?.forEach((run) => run());
      }
    },
    { rootMargin: "0px 0px -24px 0px", threshold: 0 },
  );
  const callbacks = listeners.get(element) ?? new Set<() => void>();
  callbacks.add(callback);
  listeners.set(element, callbacks);
  observer.observe(element);
  return () => {
    callbacks.delete(callback);
    if (!callbacks.size) {
      listeners.delete(element);
      observer?.unobserve(element);
    }
  };
}

const cards = ".campus-hero,.overview-stat,.module-metric,.dashboard-panel,.panel-card,.module-panel,.timetable-day,.week-planner,.profile-identity,.list-card,.event-card,.chat-messages > div";
const targets = `${cards},[data-motion-chart],.MuiLinearProgress-root`;

export function usePageEntrances(
  root: RefObject<HTMLElement | null>,
  pageKey: string,
) {
  useLayoutEffect(() => {
    const main = root.current;
    if (!main) return;
    const cleanups = new Map<HTMLElement, () => void>();
    const register = (element: HTMLElement) => {
      if (cleanups.has(element)) return;
      if (element.matches(cards)) {
        element.dataset.entrance = "";
        const siblings = element.parentElement
          ? [...element.parentElement.children].filter((e) => e.matches(cards))
          : [];
        const delay = siblings.length > 1 ? (siblings.indexOf(element) % 4) * 55 : 0;
        element.style.setProperty("--entrance-delay", `${Math.max(0, delay)}ms`);
      }
      element.dataset.motion = "waiting";
      cleanups.set(element, whenVisible(element, () => {
        element.dataset.motion = "visible";
      }));
    };
    const scan = (element: HTMLElement) => {
      if (element.matches(targets)) register(element);
      element.querySelectorAll<HTMLElement>(targets).forEach(register);
    };
    scan(main);
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement) scan(node);
        }
      }
      for (const [element, stop] of cleanups) {
        if (!element.isConnected) {
          stop();
          cleanups.delete(element);
        }
      }
    });
    mutations.observe(main, { childList: true, subtree: true });
    return () => {
      mutations.disconnect();
      cleanups.forEach((stop) => stop());
    };
  }, [root, pageKey]);
}
