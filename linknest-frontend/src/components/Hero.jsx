export default function Hero() {
  return (
    <section data-hero className="relative overflow-hidden bg-zinc-950 px-4 py-24 sm:px-6 lg:px-8 flex justify-center items-center">
      {/* Subtle background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 max-w-4xl h-64 bg-brandOrange/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-center text-center gap-6 animate-fade-in-up">
        <h1 className="font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl md:text-7xl">
          LINKNEST
        </h1>
        <p className="text-xl font-medium tracking-wide text-zinc-400 max-w-2xl mx-auto">
          Keep it short. Scale your impact.
        </p>
        <div className="mt-8 h-2 w-full max-w-md rounded-full bg-brandOrange/80 shadow-glow animate-pulse-slow" />
      </div>
    </section>
  );
}

