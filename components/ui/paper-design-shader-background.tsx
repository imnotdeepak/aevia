"use client"

import { useSyncExternalStore } from "react"
import { GrainGradient } from "@paper-design/shaders-react"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

function subscribe(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION)
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

export function GradientBackground() {
  // Speed 0 stops the animation loop entirely, for people who ask their system for less motion.
  const reduceMotion = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED_MOTION).matches, () => false)

  return (
    <div className="absolute inset-0 -z-10">
      <GrainGradient
        style={{ height: "100%", width: "100%" }}
        // The gradient is soft and has no grain, so rendering above 1x density or about 1080p
        // looks the same and only costs GPU time (the library defaults are 2x and 4K).
        minPixelRatio={1}
        maxPixelCount={1920 * 1080}
        colorBack="hsl(0, 0%, 0%)"
        softness={0.76}
        intensity={0.45}
        noise={0}
        shape="corners"
        offsetX={0}
        offsetY={0}
        scale={1}
        rotation={0}
        speed={reduceMotion ? 0 : 1}
        colors={["hsl(14, 100%, 57%)", "hsl(45, 100%, 51%)", "hsl(340, 82%, 52%)"]}
      />
    </div>
  )
}
