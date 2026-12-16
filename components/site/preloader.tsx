"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { motion, useReducedMotion } from "framer-motion"

const STORAGE_KEY = "sk-intro-v1"
const IntroReady = createContext(true)

export function useIntroReady() {
  return useContext(IntroReady)
}

/**
 * A short, cinematic intro curtain. Plays once per browser session and is
 * skipped entirely for visitors who prefer reduced motion.
 */
export function Preloader({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion()
  const [phase, setPhase] = useState<"loading" | "leaving" | "done">("loading")
  const [progress, setProgress] = useState(0)
  const [introReady, setIntroReady] = useState(false)

  useEffect(() => {
    let alreadySeen = false
    try {
      alreadySeen = window.sessionStorage.getItem(STORAGE_KEY) === "1"
    } catch {
      // The intro can still play when storage is unavailable.
    }
    const isCompactScreen = !window.matchMedia("(min-width: 768px)").matches
    const saveData =
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ===
      true

    // Skip the intro entirely on small screens, data-saver connections and for
    // returning visitors so the hero paints immediately.
    if (prefersReducedMotion || alreadySeen || isCompactScreen || saveData) {
      setPhase("done")
      return
    }

    let frame = 0
    let exitTimer = 0
    let revealTimer = 0
    let finishTimer = 0
    const duration = 650
    const start = performance.now()
    const originalOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    let scrollLocked = true

    const unlockScroll = () => {
      if (!scrollLocked) return
      document.documentElement.style.overflow = originalOverflow
      scrollLocked = false
    }

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      setProgress(Math.round(eased * 100))
      if (elapsed < 1) {
        frame = window.requestAnimationFrame(tick)
      } else {
        exitTimer = window.setTimeout(() => {
          unlockScroll()
          setPhase("leaving")
          try {
            window.sessionStorage.setItem(STORAGE_KEY, "1")
          } catch {
            // Restricted storage only affects subsequent visits.
          }
          // Wait for the curtain to approach the hero text before starting its entrance.
          revealTimer = window.setTimeout(() => setIntroReady(true), 200)
          finishTimer = window.setTimeout(() => setPhase("done"), 760)
        }, 120)
      }
    }

    frame = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(exitTimer)
      window.clearTimeout(revealTimer)
      window.clearTimeout(finishTimer)
      unlockScroll()
    }
  }, [prefersReducedMotion])

  return (
    <IntroReady.Provider value={introReady || phase === "done"}>
      {phase !== "done" && (
        <motion.div
          key="preloader"
          className="preloader fixed inset-0 z-[150] hidden flex-col justify-between bg-ink px-5 py-6 motion-safe:md:flex print:!hidden sm:px-8 lg:px-12"
          initial={{ y: 0 }}
          animate={phase === "leaving" ? { y: "-100%" } : { y: 0 }}
          transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden="true"
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow text-white/60">Shahroz Khan / Portfolio</span>
            <span className="eyebrow text-white/60">Lahore, PK</span>
          </div>

          <div className="flex flex-col gap-6">
            <div className="overflow-hidden">
              <motion.p
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
                className="font-display text-[clamp(2.5rem,8vw,6rem)] leading-[0.9] tracking-tightest text-white"
              >
                Backend systems,
                <span className="font-serif italic text-primary"> built to last.</span>
              </motion.p>
            </div>

            <div className="flex items-end justify-between gap-6">
              <div className="w-full max-w-md">
                <div className="mb-3 flex items-center justify-between font-mono text-[0.65rem] uppercase tracking-label text-white/60">
                  <span>Initialising interface</span>
                  <span>{String(progress).padStart(3, "0")}%</span>
                </div>
                <div className="h-px w-full bg-white/15">
                  <motion.div
                    className="h-px bg-primary"
                    style={{ width: `${progress}%` }}
                    transition={{ ease: "linear" }}
                  />
                </div>
              </div>
              <span className="font-display text-[clamp(3rem,7vw,5rem)] leading-none tabular-nums text-white/90">
                {String(progress).padStart(3, "0")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between font-mono text-[0.65rem] uppercase tracking-label text-white/55">
            <span>Python · Django · FastAPI</span>
            <span className="hidden sm:inline">Scroll to explore</span>
          </div>
        </motion.div>
      )}
      {children}
    </IntroReady.Provider>
  )
}
