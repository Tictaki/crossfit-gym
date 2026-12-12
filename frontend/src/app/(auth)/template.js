'use client';

import { motion } from 'framer-motion';

export default function AuthTemplate({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.995, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-dvh"
    >
      {children}
    </motion.div>
  );
}
