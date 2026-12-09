export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Golos Text"', 'system-ui', 'sans-serif'], display: ['Unbounded', '"Golos Text"', 'system-ui', 'sans-serif'] },
      colors: {
        // Нейтральные и «мягкие» цвета — через CSS-переменные (src/index.css), чтобы работала тёмная тема
        paper: 'rgb(var(--paper) / <alpha-value>)', card: 'rgb(var(--card) / <alpha-value>)', ink: 'rgb(var(--ink) / <alpha-value>)', muted: 'rgb(var(--muted) / <alpha-value>)', faint: 'rgb(var(--faint) / <alpha-value>)', line: 'rgb(var(--line) / <alpha-value>)', line2: 'rgb(var(--line2) / <alpha-value>)', night: { DEFAULT: 'rgb(var(--night) / <alpha-value>)', ink: 'rgb(var(--night-ink) / <alpha-value>)', muted: 'rgb(var(--night-muted) / <alpha-value>)' }, map: { DEFAULT: 'rgb(var(--map) / <alpha-value>)', open: 'rgb(var(--map-open) / <alpha-value>)', water: 'rgb(var(--map-water) / <alpha-value>)', park: 'rgb(var(--map-park) / <alpha-value>)' },
        accent: { DEFAULT: '#2D6CDF', soft: 'rgb(var(--accent-soft) / <alpha-value>)', ink: 'rgb(var(--accent-ink) / <alpha-value>)' },
        ok: { DEFAULT: '#4E8A5B', soft: 'rgb(var(--ok-soft) / <alpha-value>)', ink: 'rgb(var(--ok-ink) / <alpha-value>)' },
        warn: { DEFAULT: '#D08A16', soft: 'rgb(var(--warn-soft) / <alpha-value>)', ink: 'rgb(var(--warn-ink) / <alpha-value>)' },
        err: { DEFAULT: '#C8553D', soft: 'rgb(var(--err-soft) / <alpha-value>)', ink: 'rgb(var(--err-ink) / <alpha-value>)' },
        gold: { DEFAULT: '#E0A526', soft: 'rgb(var(--gold-soft) / <alpha-value>)', ink: 'rgb(var(--gold-ink) / <alpha-value>)' },
        flame: { DEFAULT: '#C8553D', soft: 'rgb(var(--flame-soft) / <alpha-value>)' },
        violet: { DEFAULT: '#3E4A80', soft: 'rgb(var(--violet-soft) / <alpha-value>)', ink: 'rgb(var(--violet-ink) / <alpha-value>)' },
      },
      boxShadow: { card: '0 2px 0 rgb(var(--line))', pop: '0 10px 30px -10px rgba(10,8,30,.35)' },
      borderRadius: { '4xl': '2rem' },
    },
  },
};
