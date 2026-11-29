// Tailwind preset that maps to tokens.css variables.
// Usage: presets: [require('./tailwind.preset.js')] and import tokens.css + motion.css once.
module.exports = {
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: { DEFAULT: 'var(--surface)', 2: 'var(--surface-2)', sunk: 'var(--surface-sunk)', hover: 'var(--surface-hover)' },
        line: { DEFAULT: 'var(--border)', strong: 'var(--border-strong)', divider: 'var(--divider)' },
        ink: { DEFAULT: 'var(--text)', 2: 'var(--text-2)', muted: 'var(--muted)', faint: 'var(--faint)' },
        accent: { DEFAULT: 'var(--accent)', hi: 'var(--accent-hi)', deep: 'var(--accent-deep)', on: 'var(--on-accent)' },
        highlight: 'var(--highlight)',
        status: {
          confirmed: 'var(--st-confirmed)',
          escrow: 'var(--st-escrow)',
          refunded: 'var(--st-refunded)',
          blocked: 'var(--st-blocked)',
          frozen: 'var(--st-frozen)',
        },
      },
      fontFamily: { sans: ['Geist', 'Inter', 'system-ui', 'sans-serif'], mono: ['Geist Mono', 'JetBrains Mono', 'monospace'] },
      borderRadius: { card: '16px', panel: '20px', sheet: '26px' },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.8,.2,1)' },
      animation: {
        rise: 'rise .45s cubic-bezier(.2,.8,.2,1) both',
        fade: 'fade .5s ease both',
        pop: 'pop .5s cubic-bezier(.2,.8,.2,1) both',
        slideL: 'slideL .45s cubic-bezier(.2,.8,.2,1) both',
        sheet: 'sheet .45s cubic-bezier(.2,.8,.2,1) both',
        menuIn: 'menuIn .28s cubic-bezier(.2,.8,.2,1) both',
        spin: 'spin 26s linear infinite',
        scan: 'scan 2.8s ease-out infinite',
        draw: 'draw 1.3s cubic-bezier(.2,.8,.2,1) both',
        live: 'live 2s infinite',
        shake: 'shake .5s ease',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
};
