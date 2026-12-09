'use client';

import { Sun, Moon } from 'lucide-react';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from 'next-themes';

export default function CinematicThemeSwitcher({ className }: { className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const isDark = mounted && (theme === 'dark' || resolvedTheme === 'dark');

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggle = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  if (!mounted) {
    return (
      <div className={`relative inline-block ${className || ''}`}>
        <div className="relative flex h-[34px] w-[58px] sm:h-[36px] sm:w-[62px] items-center rounded-full bg-slate-900/40 border border-white/10 p-1 opacity-0" />
      </div>
    );
  }

  return (
    <div className={`relative inline-block ${className || ''}`}>
      {/* Pill-shaped track container with scalable sizing */}
      <button
        type="button"
        onClick={handleToggle}
        className="relative flex h-[34px] w-[58px] sm:h-[36px] sm:w-[62px] items-center rounded-full p-[3px] transition-all duration-300 focus:outline-none cursor-pointer"
        style={{
          background: isDark
            ? '#071230'
            : 'radial-gradient(ellipse at top left, #ffffff 0%, #f1f5f9 40%, #cbd5e1 100%)',
          boxShadow: isDark
            ? `
              inset 3px 3px 8px rgba(1, 4, 14, 0.9),
              inset -3px -3px 8px rgba(184, 199, 230, 0.08),
              0 1px 2px rgba(184, 199, 230, 0.05),
              0 2px 6px rgba(1, 4, 14, 0.5)
            `
            : `
              inset 3px 3px 8px rgba(148, 163, 184, 0.5),
              inset -3px -3px 8px rgba(255, 255, 255, 1),
              0 1px 2px rgba(255, 255, 255, 1),
              0 2px 6px rgba(0, 0, 0, 0.1)
            `,
          border: isDark 
            ? '1.5px solid rgba(184, 199, 230, 0.35)' 
            : '1.5px solid rgba(203, 213, 225, 0.6)',
        }}
        aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        role="switch"
        aria-checked={isDark}
      >
        {/* Background Icons */}
        <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none">
          <Sun size={12} className={isDark ? 'text-[#FFFFFF]/50' : 'text-[#3E5558]'} />
          <Moon size={12} className={isDark ? 'text-[#FFFFFF]' : 'text-slate-700/50'} />
        </div>

        {/* Circular Thumb with Bouncy Spring Physics */}
        <motion.div
          className="relative z-10 flex h-[26px] w-[26px] sm:h-[28px] sm:w-[28px] items-center justify-center rounded-full overflow-hidden shadow-md"
          style={{
            background: isDark
              ? '#0B1838'
              : 'linear-gradient(145deg, #ffffff 0%, #fefefe 50%, #f8fafc 100%)',
            border: isDark
              ? '1.5px solid rgba(255, 255, 255, 0.35)'
              : '1.5px solid rgba(255, 255, 255, 0.9)',
          }}
          animate={{
            x: isDark ? 24 : 0,
          }}
          transition={{
            type: 'spring',
            stiffness: 450,
            damping: 28,
          }}
        >
          {/* Icon */}
          <div className="relative z-10 flex items-center justify-center">
            {isDark ? (
              <Moon size={13} className="text-[#FFFFFF]" />
            ) : (
              <Sun size={13} className="text-[#3E5558]" />
            )}
          </div>
        </motion.div>
      </button>
    </div>
  );
}

export { CinematicThemeSwitcher };
