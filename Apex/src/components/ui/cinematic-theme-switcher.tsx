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
            ? 'radial-gradient(ellipse at top left, #1e293b 0%, #0f172a 40%, #020617 100%)'
            : 'radial-gradient(ellipse at top left, #ffffff 0%, #f1f5f9 40%, #cbd5e1 100%)',
          boxShadow: isDark
            ? `
              inset 3px 3px 8px rgba(0, 0, 0, 0.9),
              inset -3px -3px 8px rgba(71, 85, 105, 0.4),
              0 1px 2px rgba(255, 255, 255, 0.05),
              0 2px 6px rgba(0, 0, 0, 0.4)
            `
            : `
              inset 3px 3px 8px rgba(148, 163, 184, 0.5),
              inset -3px -3px 8px rgba(255, 255, 255, 1),
              0 1px 2px rgba(255, 255, 255, 1),
              0 2px 6px rgba(0, 0, 0, 0.1)
            `,
          border: isDark 
            ? '1.5px solid rgba(51, 65, 85, 0.6)' 
            : '1.5px solid rgba(203, 213, 225, 0.6)',
        }}
        aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        role="switch"
        aria-checked={isDark}
      >
        {/* Background Icons */}
        <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none">
          <Sun size={12} className={isDark ? 'text-yellow-100/50' : 'text-amber-600'} />
          <Moon size={12} className={isDark ? 'text-yellow-100' : 'text-slate-700/50'} />
        </div>

        {/* Circular Thumb with Bouncy Spring Physics */}
        <motion.div
          className="relative z-10 flex h-[26px] w-[26px] sm:h-[28px] sm:w-[28px] items-center justify-center rounded-full overflow-hidden shadow-md"
          style={{
            background: isDark
              ? 'linear-gradient(145deg, #64748b 0%, #475569 50%, #334155 100%)'
              : 'linear-gradient(145deg, #ffffff 0%, #fefefe 50%, #f8fafc 100%)',
            border: isDark
              ? '1.5px solid rgba(148, 163, 184, 0.3)'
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
              <Moon size={13} className="text-yellow-200" />
            ) : (
              <Sun size={13} className="text-amber-500" />
            )}
          </div>
        </motion.div>
      </button>
    </div>
  );
}

export { CinematicThemeSwitcher };
