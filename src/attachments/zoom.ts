/** How far an image is enlarged and moved. `x` and `y` are its centre's offset from the stage's centre. */
export interface View {
  scale: number
  x: number
  y: number
}

/** Sizes in CSS pixels. `image` is the size at scale 1, when it fits the stage. */
export interface Bounds {
  stage: { width: number; height: number }
  image: { width: number; height: number }
  naturalWidth: number
}

export const FIT: View = { scale: 1, x: 0, y: 0 }

/** At least 4×, and always enough to show a tall screenshot's text at three times its real size. */
export const maxScale = ({ image, naturalWidth }: Bounds) => Math.max(4, (3 * naturalWidth) / Math.max(1, image.width))

/** Stops the image being dragged past its own edges. */
function clamp({ scale, x, y }: View, { stage, image }: Bounds): View {
  const limit = (value: number, imageSize: number, stageSize: number) => {
    const spare = Math.max(0, (imageSize * scale - stageSize) / 2)
    return Math.max(-spare, Math.min(spare, value))
  }
  return { scale, x: limit(x, image.width, stage.width), y: limit(y, image.height, stage.height) }
}

export const pan = (view: View, dx: number, dy: number, bounds: Bounds): View =>
  clamp({ scale: view.scale, x: view.x + dx, y: view.y + dy }, bounds)

/** Zooms while keeping whatever is under `point` (measured from the stage's centre) in place. */
export function zoomAt(view: View, factor: number, point: { x: number; y: number }, bounds: Bounds): View {
  const scale = Math.max(1, Math.min(maxScale(bounds), view.scale * factor))
  const ratio = scale / view.scale
  return clamp({ scale, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio }, bounds)
}
