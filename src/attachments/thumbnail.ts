const MAX_WIDTH = 300
const MAX_HEIGHT = 600

/**
 * A small preview of an image, or `null` when the original is already small or cannot be drawn.
 * Very tall screenshots are cropped to their top so the preview stays legible.
 */
export async function makeThumbnail(blob: Blob): Promise<Blob | null> {
  if (!blob.type.startsWith('image/')) return null
  const url = URL.createObjectURL(blob)
  try {
    // An <img> also decodes SVG and applies photo rotation, which createImageBitmap does not do reliably.
    const image = new Image()
    image.src = url
    await image.decode()
    const { naturalWidth, naturalHeight } = image
    const scale = Math.min(1, MAX_WIDTH / naturalWidth)
    if (scale === 1 && naturalHeight <= MAX_HEIGHT) return null
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(Math.min(MAX_HEIGHT, naturalHeight * scale)))
    const context = canvas.getContext('2d')
    if (!context) return null
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, naturalHeight * scale)
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85))
  } catch (error) {
    console.warn('No preview could be made for this image', error)
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}
