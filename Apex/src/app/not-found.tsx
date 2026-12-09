import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#040A1C] text-[#FFFFFF] flex flex-col items-center justify-center px-6 text-center">
      <div className="relative mb-6">
        <span className="font-display text-8xl md:text-9xl font-light tracking-tight text-[#B8C7E6]/20 select-none">
          404
        </span>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-display text-xs uppercase tracking-[0.4em] text-[#B8C7E6]">
            Page Not Found
          </span>
        </div>
      </div>

      <h1 className="font-display text-2xl md:text-3xl text-[#FFFFFF] font-light tracking-wide max-w-md mb-4">
        The requested address is currently unavailable.
      </h1>

      <p className="font-sans text-sm text-[#A8B8DA] max-w-sm mb-8 leading-relaxed">
        Discover exceptional properties across our international portfolio or return to the main showcase.
      </p>

      <Link
        href="/"
        className="inline-flex items-center justify-center px-8 py-3.5 rounded-full bg-[#0B1838] hover:bg-[#132659] text-[#FFFFFF] border border-[rgba(184,199,230,0.35)] hover:border-[rgba(255,255,255,0.45)] text-xs font-medium uppercase tracking-[0.25em] transition-all duration-300 shadow-[0_20px_50px_rgba(1,4,14,0.6)]"
      >
        Return Home
      </Link>
    </main>
  );
}

