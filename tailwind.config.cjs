module.exports = {
  content: ['./frontend/index.html', './frontend/assets/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        inter: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: 'var(--accent-primary, #4F46E5)',
          hover: 'var(--accent-hover, #4338CA)',
          soft: 'var(--accent-soft, #EEF2FF)',
          border: 'var(--accent-border, #C7D2FE)',
        },
        amberGold: {
          DEFAULT: '#F59E0B',
          soft: '#FEF3C7',
          text: '#B45309',
        }
      }
    }
  }
};
