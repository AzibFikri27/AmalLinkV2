/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        amal: {
          burgundy: '#7A1E3A',
          burgundyDark: '#63152D',
          burgundyLight: '#FDF2F4',
          green: '#1E5E3A',
          greenDark: '#16482C',
          greenLight: '#EBF7EE',
          sand: '#F7F4EE',
          sandDark: '#EFE9DE',
          cream: '#FAF7F2',
          beige: '#F5EBE1',
          beigeDark: '#EADCCE',
        }
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif'
        ],
        display: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif'
        ]
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem'
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 39, 0.04), 0 1px 3px rgba(17, 24, 39, 0.06)'
      }
    },
  },
  plugins: [],
}

