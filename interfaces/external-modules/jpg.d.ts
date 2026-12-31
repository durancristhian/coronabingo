// The webpack rule in next.config.js resolves imported JPGs to their URL.
declare module '*.jpg' {
  const src: string
  export default src
}
