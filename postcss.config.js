const content = [
  './components/**/*.tsx',
  './pages/**/*.tsx',
  './utils/backgroundCell.ts',
]

const purgecss = [
  '@fullhuman/postcss-purgecss',
  {
    content,
    defaultExtractor: content => content.match(/[\w-/:]+(?<!:)/g) || [],
  },
]

module.exports = {
  plugins: [
    'postcss-import',
    'tailwindcss',
    'autoprefixer',
    ...(process.env.NODE_ENV !== 'development'
      ? [['./scripts/postcss-content-dependencies', { content }], purgecss]
      : []),
  ],
}
