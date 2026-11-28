"use client";

import React, { useRef } from "react";
import { YC27_CAMP } from "@/lib/camps/yc27";
import { useCampCountdown } from "@/hooks/useCampCountdown";
import { useScroll, useTransform, useReducedMotion, motion } from "framer-motion";
import styles from "./FreedomAnimation.module.css";

export default function FreedomAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  // Move from right to left as we scroll down
  const x = useTransform(scrollYProgress, [0, 1], ["50%", "-50%"]);

  const timeLeft = useCampCountdown();
  const reducedMotion = useReducedMotion();

  return (
    <div ref={containerRef} className={styles.horizontalWords}>
        
      <div className={styles.stickyContainer}>
        {/* Fixed Background inside Sticky Container */}
        <div className={styles.gradientOverlay} />
        <div className={styles.gridPattern} />
        
        <div className={styles.imageContainer}>
          <div className="px-6 text-center text-white" aria-label="Youth Camp 2027">
            <p className="text-sm font-bold uppercase tracking-[0.3em] md:text-lg">YESCA Youth Camp</p>
            <p className="mt-3 text-7xl font-black tracking-tight text-[#FFD700] md:text-9xl">{YC27_CAMP.year}</p>
            <p className="mt-4 text-base font-semibold md:text-2xl">{YC27_CAMP.shortDateLabel} · Kurnool</p>
          </div>
        </div>
        <motion.div style={{ x: reducedMotion ? 0 : x }} className={styles.horizontalRelative}>
          <span className={styles.teluguText} lang="te">{YC27_CAMP.themeTelugu}</span>
          <span className={styles.separator}>•</span>
          <h2 className={styles.h2}>{YC27_CAMP.theme}</h2>
          <span className={styles.separator}>•</span>
          <span className={styles.teluguText} lang="te">{YC27_CAMP.themeTelugu}</span>
        </motion.div>

        <div className={styles.mobileCountdown}>
            <div className={styles.countdownItem}>
                <span className={styles.countdownValue}>{timeLeft.days.toString().padStart(2, '0')}</span>
                <span className={styles.countdownLabel}>DAYS</span>
            </div>
            <div className={styles.countdownSeparator}>:</div>
            <div className={styles.countdownItem}>
                <span className={styles.countdownValue}>{timeLeft.hours.toString().padStart(2, '0')}</span>
                <span className={styles.countdownLabel}>HRS</span>
            </div>
            <div className={styles.countdownSeparator}>:</div>
            <div className={styles.countdownItem}>
                <span className={styles.countdownValue}>{timeLeft.minutes.toString().padStart(2, '0')}</span>
                <span className={styles.countdownLabel}>MIN</span>
            </div>
            <div className={styles.countdownSeparator}>:</div>
            <div className={styles.countdownItem}>
                <span className={styles.countdownValue}>{timeLeft.seconds.toString().padStart(2, '0')}</span>
                <span className={styles.countdownLabel}>SEC</span>
            </div>
        </div>
      </div>
    </div>
  );
}
