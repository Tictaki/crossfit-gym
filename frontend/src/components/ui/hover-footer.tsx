'use client';

import * as React from 'react';
import { motion } from 'motion/react';

import { cn } from '@/lib/utils';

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
        <rect width="1000" height="300" fill="#f04427" />
        <motion.circle
          cx="0"
          cy="0"
          r="190"
          fill="#ff5938"
          initial={{ x: -160, y: 110 }}
          animate={{ x: [980, -160, 980], y: [110, 250, 110] }}
          transition={{ duration, repeat: Infinity, ease: 'linear' as const }}
        />
      </g>
    </svg>
  );
}
