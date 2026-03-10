/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brandOrange: "#ff6a00",
        cardOrange: "#f0a260",
        zinc: {
          950: '#09090b',
          900: '#18181b',
          800: '#27272a',
        }
      },
      boxShadow: {
        float: "0 14px 30px -15px rgba(0, 0, 0, 0.55)",
        glow: "0 0 20px -5px rgba(255, 106, 0, 0.3)",
      },
      fontFamily: {
        sans: ["Space Grotesk", "sans-serif"],
        display: ["Space Grotesk", "sans-serif"],
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.8s ease-out forwards',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
};
