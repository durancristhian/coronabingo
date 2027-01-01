// On their own, so a page with balls does not download the cage.
// Canvas cannot read CSS tokens: keep in step with design-system.css.
export const COLORS = ['#ffd166', '#75c9a7', '#ff8c82', '#c9bdf4', '#f4a261']
export const SHADES = ['#e6b440', '#58ab8a', '#e0695f', '#a898de', '#d98645']
export const INK = '#2c3850'
export const PAPER = '#fffdf8'
/** One colour per ten. */
export const colorIndex = (n: number) => Math.floor(n / 10) % COLORS.length
