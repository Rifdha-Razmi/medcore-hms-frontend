"use client";

import { motion, useReducedMotion } from "framer-motion";

/** Sign-in form column: settles in once when the page opens. */
export function AuthContent({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="w-full max-w-[400px]"
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
