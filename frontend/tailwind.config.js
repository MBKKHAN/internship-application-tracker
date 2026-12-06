/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: 'var(--bg-obsidian)',
        surface: 'var(--bg-surface)',
        cyan: 'var(--accent-cyan)',
        teal: 'var(--accent-teal)',
        periwinkle: 'var(--accent-periwinkle)',
      },
      borderRadius: {
        quiet: '18px',
      },
      transitionTimingFunction: {
        weightless: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
