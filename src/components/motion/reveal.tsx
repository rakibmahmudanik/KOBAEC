"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  effect?: "fade" | "up" | "down" | "left" | "right" | "scale";
  stagger?: boolean;
  className?: string;
};

/**
 * Plays an entrance once when content scrolls into view.
 * Content is server rendered visible; only items still below the screen are hidden after hydration.
 * With `stagger`, each direct child enters in turn. Use for static lists, not filtered or paginated ones.
 */
export function Reveal({
  children,
  effect = "up",
  stagger = false,
  className,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (
      !root ||
      !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const items = (
      stagger ? Array.from(root.children) : [root]
    ) as HTMLElement[];
    const below = items.filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight,
    );
    if (!below.length) return;
    below.forEach((el) => {
      el.classList.add(`m-${effect}`);
      el.dataset.m = "hidden";
    });
    let order: HTMLElement[] = [];
    const show = (el: HTMLElement, i: number) => {
      el.style.setProperty(
        "--m-delay",
        `calc(var(--m-step) * ${Math.min(i, 7)})`,
      );
      el.dataset.m = "shown";
    };
    const observer = new IntersectionObserver(
      (entries) => {
        order = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement);
        order.forEach((el, i) => {
          show(el, i);
          observer.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    const reset = (el: HTMLElement) => {
      delete el.dataset.m;
      el.classList.remove(`m-${effect}`);
      el.style.removeProperty("--m-delay");
    };
    const done = (e: AnimationEvent) => {
      const el = e.target as HTMLElement;
      if (below.includes(el)) reset(el);
    };
    root.addEventListener("animationend", done);
    // Keyboard users may focus something not yet revealed.
    const focus = (e: FocusEvent) =>
      below
        .filter(
          (el) => el.contains(e.target as Node) && el.dataset.m === "hidden",
        )
        .forEach(reset);
    root.addEventListener("focusin", focus);
    below.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      root.removeEventListener("animationend", done);
      root.removeEventListener("focusin", focus);
      below.forEach(reset);
    };
  }, [effect, stagger]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
