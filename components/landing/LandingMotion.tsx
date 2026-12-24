"use client";

import { useLayoutEffect, useRef } from "react";
import { mountLanding } from "./scenes";

/** Starts the scroll-driven demos on the server-rendered landing around it. */
export function LandingMotion() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = ref.current?.closest<HTMLElement>(".lp");
    return root ? mountLanding(root) : undefined;
  }, []);

  return <span ref={ref} hidden />;
}
