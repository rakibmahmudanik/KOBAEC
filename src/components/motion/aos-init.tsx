"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import AOS from "aos";

/**
 * Initializes smooth, restrained corporate scroll-reveal transitions via AOS.
 * Note: AOS CSS only supports duration/delay values in 50ms increments.
 */
export function AosInit() {
  const pathname = usePathname();

  useEffect(() => {
    AOS.init({
      duration: 600,
      easing: "ease-out-quart",
      once: true,
      offset: 50,
      throttleDelay: 30,
      disable: () =>
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    AOS.refresh();
  }, [pathname]);

  return null;
}
