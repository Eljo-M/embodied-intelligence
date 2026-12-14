/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          canvas: '#07090D',
          elevated: '#0C1017',
          panel: '#111722',
          hover: '#161E2C',
        },
        ink: {
          primary: '#F2F5F9',
          secondary: '#9CA7B8',
          muted: '#7C889C',
        },
        steel: {
          DEFAULT: '#5B8EC9',
          bright: '#7FAEE3',
        },
        status: {
          active: '#10B981',
          dev: '#D97706',
          planned: '#7C889C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Space Grotesk', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
