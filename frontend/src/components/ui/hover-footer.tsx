'use client';

import * as React from 'react';
import { motion } from 'motion/react';

import { cn } from '@/lib/utils';

export function FooterBackgroundGradient({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
      style={{
        background:
          'radial-gradient(125% 125% at 50% 10%, var(--ff-bg, #17191e) 40%, var(--ff-hero, #351408) 72%, var(--ff-primary, #f04427) 145%)',
      }}
    />
  );
}

export function TextHoverEffect({
  text,
  duration = 15,
  className,
}: {
  text: string;
  duration?: number;
  className?: string;
}) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const baseGradientId = `${uid}-base`;
  const glowGradientId = `${uid}-glow`;
  const maskId = `${uid}-mask`;
  const fontSize = Math.max(52, Math.min(132, Math.round(1500 / Math.max(text.length, 1))));

  return (
    <svg
      className={cn('h-auto w-full', className)}
      viewBox="0 0 1000 300"
      role="img"
      aria-label={text}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={baseGradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f04427" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <radialGradient id={glowGradientId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff5938" />
          <stop offset="100%" stopColor="#f04427" stopOpacity="0" />
        </radialGradient>
        <mask id={maskId}>
          <rect width="1000" height="300" fill="black" />
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={fontSize}
            fontWeight={800}
            letterSpacing="-0.04em"
            fill="white"
          >
            {text}
          </text>
        </mask>
      </defs>

      <g mask={`url(#${maskId})`}>
        <rect width="1000" height="300" fill={`url(#${baseGradientId})`} />
        <motion.circle
          cx="0"
          cy="0"
          r="190"
          fill={`url(#${glowGradientId})`}
          initial={{ x: -160, y: 110 }}
          animate={{ x: [980, -160, 980], y: [110, 250, 110] }}
          transition={{ duration, repeat: Infinity, ease: 'linear' as const }}
        />
      </g>
    </svg>
  );
}
