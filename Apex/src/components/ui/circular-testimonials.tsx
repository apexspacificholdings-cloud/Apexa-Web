"use client";
import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";

export interface Testimonial {
  quote: string;
  name: string;
  designation: string;
  src: string;
}
export interface Colors {
  name?: string;
  designation?: string;
  testimony?: string;
  arrowBackground?: string;
  arrowForeground?: string;
  arrowHoverBackground?: string;
  arrowBorder?: string;
}
export interface FontSizes {
  name?: string;
  designation?: string;
  quote?: string;
}
export interface CircularTestimonialsProps {
  testimonials: Testimonial[];
  autoplay?: boolean;
  colors?: Colors;
  fontSizes?: FontSizes;
}

function calculateGap(width: number) {
  if (width < 640) return 16;
  if (width < 768) return 24;
  const minWidth = 1024;
  const maxWidth = 1456;
  const minGap = 50;
  const maxGap = 80;
  if (width <= minWidth) return minGap;
  if (width >= maxWidth)
    return Math.max(minGap, maxGap + 0.06018 * (width - maxWidth));
  return minGap + (maxGap - minGap) * ((width - minWidth) / (maxWidth - minWidth));
}

export const CircularTestimonials = ({
  testimonials,
  autoplay = true,
  colors = {},
  fontSizes = {},
}: CircularTestimonialsProps) => {
  // Color & font config
  const colorName = colors.name ?? "#F8FAFC";
  const colorDesignation = colors.designation ?? "#7DD3FC";
  const colorTestimony = colors.testimony ?? "#CBD5E1";
  const colorArrowBg = colors.arrowBackground ?? "#070E1C";
  const colorArrowFg = colors.arrowForeground ?? "#F8FAFC";
  const colorArrowHoverBg = colors.arrowHoverBackground ?? "#38BDF8";
  const colorArrowBorder = colors.arrowBorder ?? "rgba(255, 255, 255, 0.15)";
  const fontSizeName = fontSizes.name ?? "2rem";
  const fontSizeDesignation = fontSizes.designation ?? "0.85rem";
  const fontSizeQuote = fontSizes.quote ?? "1rem";

  // State
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPrev, setHoverPrev] = useState(false);
  const [hoverNext, setHoverNext] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1200);

  const imageContainerRef = useRef<HTMLDivElement>(null);
  const autoplayIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const testimonialsLength = useMemo(() => testimonials.length, [testimonials]);
  const activeTestimonial = useMemo(
    () => testimonials[activeIndex] || testimonials[0] || { quote: '', name: '', designation: '', src: '' },
    [activeIndex, testimonials]
  );

  // Responsive gap calculation
  useEffect(() => {
    function handleResize() {
      if (imageContainerRef.current) {
        setContainerWidth(imageContainerRef.current.offsetWidth);
      }
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Autoplay (pauses smoothly when user hovers over the cards or text)
  useEffect(() => {
    if (autoplay && testimonialsLength > 1 && !isHovered) {
      autoplayIntervalRef.current = setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % testimonialsLength);
      }, 5500);
    }
    return () => {
      if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
    };
  }, [autoplay, testimonialsLength, isHovered]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, testimonialsLength]);

  // Navigation handlers
  const handleNext = useCallback(() => {
    if (testimonialsLength <= 1) return;
    setActiveIndex((prev) => (prev + 1) % testimonialsLength);
    if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
  }, [testimonialsLength]);

  const handlePrev = useCallback(() => {
    if (testimonialsLength <= 1) return;
    setActiveIndex((prev) => (prev - 1 + testimonialsLength) % testimonialsLength);
    if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
  }, [testimonialsLength]);

  // Compute transforms for each image (always show 3: left, center, right)
  function getImageStyle(index: number): React.CSSProperties {
    if (testimonialsLength <= 1) {
      return {
        zIndex: 3,
        opacity: 1,
        pointerEvents: "auto",
        transform: "translateX(0px) translateY(0px) scale(1) rotateY(0deg)",
      };
    }
    const gap = calculateGap(containerWidth);
    const maxStickUp = containerWidth < 768 ? 0 : gap * 0.45;
    const isActive = index === activeIndex;
    const isLeft = (activeIndex - 1 + testimonialsLength) % testimonialsLength === index;
    const isRight = (activeIndex + 1) % testimonialsLength === index;
    if (isActive) {
      return {
        zIndex: 3,
        opacity: 1,
        pointerEvents: "auto",
        transform: `translateX(0px) translateY(0px) scale(1) rotateY(0deg)`,
        transition: "all 0.8s cubic-bezier(.4,2,.3,1)",
      };
    }
    if (isLeft) {
      return {
        zIndex: 2,
        opacity: 0.9,
        pointerEvents: "auto",
        transform: `translateX(-${gap}px) translateY(-${maxStickUp}px) scale(0.85) rotateY(15deg)`,
        transition: "all 0.8s cubic-bezier(.4,2,.3,1)",
      };
    }
    if (isRight) {
      return {
        zIndex: 2,
        opacity: 0.9,
        pointerEvents: "auto",
        transform: `translateX(${gap}px) translateY(-${maxStickUp}px) scale(0.85) rotateY(-15deg)`,
        transition: "all 0.8s cubic-bezier(.4,2,.3,1)",
      };
    }
    // Hide all other images
    return {
      zIndex: 1,
      opacity: 0,
      pointerEvents: "none",
      transition: "all 0.8s cubic-bezier(.4,2,.3,1)",
    };
  }

  // Framer Motion variants for quote
  const quoteVariants = {
<<<<<<< HEAD
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
=======
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
  };

  if (!testimonials || testimonials.length === 0) {
    return null;
  }

  return (
    <div
<<<<<<< HEAD
      className="w-full max-w-6xl px-4 sm:px-6 py-2 sm:py-8 mx-auto overflow-hidden"
=======
      className="w-full max-w-6xl px-4 sm:px-6 py-2 sm:py-6 mx-auto overflow-hidden"
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-10 md:gap-16 items-center">
        {/* Images 3D Container with Touch Swiping and Mobile Floating Arrow Controls */}
        <div
<<<<<<< HEAD
          className="relative w-full h-[13.5rem] sm:h-[20rem] md:h-[28rem] [perspective:1000px] touch-pan-y"
=======
          className="relative w-full h-[14rem] sm:h-[18rem] md:h-[28rem] [perspective:1000px] touch-pan-y"
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
          ref={imageContainerRef}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
            touchStartY.current = e.touches[0].clientY;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || touchStartY.current === null) return;
            const deltaX = e.changedTouches[0].clientX - touchStartX.current;
            const deltaY = e.changedTouches[0].clientY - touchStartY.current;
            if (Math.abs(deltaX) > 35 && Math.abs(deltaX) > Math.abs(deltaY)) {
              if (deltaX < 0) handleNext();
              else handlePrev();
            }
            touchStartX.current = null;
            touchStartY.current = null;
          }}
        >
          {testimonials.map((testimonial, index) => (
            <img
              key={testimonial.src + index}
              src={testimonial.src}
              alt={testimonial.name}
              className="absolute inset-0 w-full h-full object-cover rounded-2xl shadow-lg dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)] border border-white/10"
              data-index={index}
              style={getImageStyle(index)}
            />
          ))}

          {/* Mobile Direct Floating Arrows on Left & Right Edges */}
          <div className="md:hidden absolute inset-y-0 left-1 right-1 flex items-center justify-between pointer-events-none z-20 px-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handlePrev();
              }}
              style={{
                backgroundColor: colorArrowBg,
                borderColor: colorArrowBorder,
              }}
              className="w-10 h-10 rounded-full border flex items-center justify-center pointer-events-auto backdrop-blur-md active:scale-95 shadow-md cursor-pointer transition-colors"
              aria-label="Previous space image"
            >
              <FaArrowLeft size={13} color={colorArrowFg} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleNext();
              }}
              style={{
                backgroundColor: colorArrowBg,
                borderColor: colorArrowBorder,
              }}
              className="w-10 h-10 rounded-full border flex items-center justify-center pointer-events-auto backdrop-blur-md active:scale-95 shadow-md cursor-pointer transition-colors"
              aria-label="Next space image"
            >
              <FaArrowRight size={13} color={colorArrowFg} />
            </button>
          </div>
        </div>

        {/* Content Details */}
<<<<<<< HEAD
        <div className="flex flex-col justify-between min-h-[120px] sm:min-h-[160px] md:min-h-[220px] text-left">
=======
        <div className="flex flex-col justify-between min-h-[140px] md:min-h-[250px] text-left">
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
          <AnimatePresence mode="wait">
            <motion.div
              key={activeIndex}
              variants={quoteVariants}
              initial="initial"
              animate="animate"
              exit="exit"
<<<<<<< HEAD
              transition={{ duration: 0.28, ease: "easeInOut" }}
=======
              transition={{ duration: 0.3, ease: "easeInOut" }}
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
            >
              <h3
                className="heading-display font-light tracking-wide mb-1"
                style={{ color: colorName, fontSize: fontSizeName }}
              >
                {activeTestimonial?.name || ''}
              </h3>
              <p
                className="font-mono uppercase tracking-[0.2em] mb-2 sm:mb-4 font-medium"
                style={{ color: colorDesignation, fontSize: fontSizeDesignation }}
              >
                {activeTestimonial?.designation || ''}
              </p>
              <p
                className="font-sans font-light leading-relaxed max-w-xl text-pretty"
                style={{ color: colorTestimony, fontSize: fontSizeQuote }}
              >
<<<<<<< HEAD
                {activeTestimonial?.quote || ''}
=======
                {activeTestimonial.quote || ''}
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Desktop Navigation Arrows */}
          <div className="hidden md:flex items-center gap-3.5 pt-4 sm:pt-6">
            <button
              type="button"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300 border hover:scale-105 shadow-sm"
              onClick={handlePrev}
              style={{
                backgroundColor: hoverPrev ? colorArrowHoverBg : colorArrowBg,
                borderColor: colorArrowBorder,
              }}
              onMouseEnter={() => setHoverPrev(true)}
              onMouseLeave={() => setHoverPrev(false)}
              aria-label="Previous property feature"
            >
              <FaArrowLeft size={14} color={colorArrowFg} />
            </button>
            <button
              type="button"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300 border hover:scale-105 shadow-sm"
              onClick={handleNext}
              style={{
                backgroundColor: hoverNext ? colorArrowHoverBg : colorArrowBg,
                borderColor: colorArrowBorder,
              }}
              onMouseEnter={() => setHoverNext(true)}
              onMouseLeave={() => setHoverNext(false)}
              aria-label="Next property feature"
            >
              <FaArrowRight size={14} color={colorArrowFg} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CircularTestimonials;
