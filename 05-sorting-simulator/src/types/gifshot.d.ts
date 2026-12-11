declare module 'gifshot' {
  interface GifResult {
    error: boolean
    image: string | null
  }

  interface GifOptions {
    images: string[]
    gifWidth: number
    gifHeight: number
    interval: number
    numFrames: number
    sampleInterval: number
    numWorkers: number
    backgroundColor: string
    fontWeight: string
    fontFamily: string
    frameDuration: number
    onComplete: (result: GifResult) => void
  }

  const gifshot: {
    createGIF: (options: GifOptions) => void
  }

  export default gifshot
}
