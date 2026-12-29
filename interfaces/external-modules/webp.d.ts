// The webpack rule in next.config.js resolves imported images to their URL.
declare module '*.webp' {
  const src: string
  export default src
}
