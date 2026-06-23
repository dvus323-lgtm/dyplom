export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#0D0F14',
        surface: '#161923',
        card: '#1E2435',
        border: '#2A3347',
        accent: '#6C63FF',
        'accent-glow': '#8B5CF6',
        success: '#10B981',
        warning: '#F59E0B',
        muted: '#6B7280',
        text: '#E8ECF4',
        'text-secondary': '#9AA3B5',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(1)', opacity: '0.6' },
          '100%': { transform: 'scale(2.5)', opacity: '0' },
        },
        'eq-bar': {
          '0%, 100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 400ms ease-out both',
        'pulse-ring': 'pulse-ring 1.5s ease-out infinite',
        'eq-bar': 'eq-bar 0.9s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
