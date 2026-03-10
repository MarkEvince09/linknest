import { useState } from 'react';

const cards = [
  {
    title: "GET YOUR CUSTOM URL",
    points: [
      "Create short, clean, memorable links.",
      "Use your preferred keyword or brand name.",
      "Remove long, messy URLs.",
    ],
  },
  {
    title: "CREATE YOUR OWN LINK PAGE PROFILE",
    points: [
      "Create a personal link-in-bio page.",
      "Add unlimited links in one place.",
      "Add profile photo, bio and branding.",
    ],
  },
  {
    title: "LINK IN BIO FEATURE",
    points: [
      "Showcase all your important links.",
      "Customize your bio with themes and branding.",
      "Track clicks and engagement on your bio links.",
    ],
  },
];

export default function ServicesSection() {
  const [activeIndex, setActiveIndex] = useState(null);

  return (
    <section className="bg-black px-4 py-16 sm:px-6 lg:px-8 overflow-hidden">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-10 text-center text-3xl font-black uppercase underline text-white">
          SERVICES
        </h2>

        <div
          className="flex flex-col md:flex-row gap-4 w-full md:h-[500px]"
          onMouseLeave={() => setActiveIndex(null)}
        >
          {cards.map((card, idx) => {
            const isActive = activeIndex === idx;
            const isInactive = activeIndex !== null && !isActive;

            return (
              <article
                key={card.title}
                tabIndex={0}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onBlur={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isActive ? null : idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveIndex(isActive ? null : idx);
                  }
                }}
                className={`
                  relative isolate overflow-hidden rounded-xl bg-[#f0a260] text-black 
                  transition-all duration-[600ms] ease-[cubic-bezier(0.25,1,0.5,1)] cursor-pointer
                  focus:outline-none focus:ring-4 focus:ring-white/50
                  w-full 
                  ${isActive ? 'md:w-[44%] shadow-[0_0_30px_rgba(240,162,96,0.35)] z-10' : isInactive ? 'md:w-[28%] z-0' : 'md:w-[33.333%] z-0'}
                  ${isActive ? 'h-[400px] md:h-full' : isInactive ? 'h-[100px] md:h-full' : 'h-[120px] md:h-full'}
                `}
              >
                {/* Title */}
                <h3
                  className={`
                    absolute left-0 right-0 px-6 text-center font-black uppercase leading-snug
                    transition-all duration-[600ms] ease-[cubic-bezier(0.25,1,0.5,1)]
                    ${isActive
                      ? 'top-8 md:top-12 text-2xl md:text-3xl'
                      : 'top-1/2 -translate-y-1/2 text-xl md:text-2xl'
                    }
                    ${isInactive ? 'opacity-50 scale-90 md:scale-75' : 'opacity-100 scale-100'}
                  `}
                >
                  {card.title}
                </h3>

                {/* Bullet Points Container */}
                <div
                  className={`
                    absolute bottom-0 left-0 right-0 top-[100px] md:top-[120px] p-6 pt-0
                    flex flex-col justify-center
                    transition-all duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)]
                    ${isActive
                      ? 'opacity-100 translate-y-0 pointer-events-auto delay-100'
                      : 'opacity-0 translate-y-24 pointer-events-none'
                    }
                  `}
                >
                  <ul className="space-y-4 text-base md:text-lg font-semibold mx-auto w-full max-w-sm">
                    {card.points.map((point, i) => (
                      <li
                        key={i}
                        className={`
                          flex items-start text-left leading-relaxed
                          transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]
                          ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}
                        `}
                        style={{
                          // Stagger effect when opening, remove delay when closing
                          transitionDelay: isActive ? `${150 + i * 100}ms` : '0ms'
                        }}
                      >
                        <div className="mt-[0.4rem] mr-4 h-2 w-2 flex-shrink-0 rounded-full bg-black shadow-sm"></div>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
