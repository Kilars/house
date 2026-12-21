import * as THREE from 'three'

function canvasTexture(w: number, h: number, metres: [number, number], draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / metres[0], 1 / metres[1])
  t.anisotropy = 8
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** White vertical boards. */
export const boards = canvasTexture(64, 4, [0.16, 1], (c) => {
  c.fillStyle = '#f4f3ee'
  c.fillRect(0, 0, 64, 4)
  c.fillStyle = '#d3d2ca'
  c.fillRect(0, 0, 5, 4)
})

/** Red-brown roof tiles. */
export const tiles = canvasTexture(64, 64, [0.3, 0.34], (c) => {
  const g = c.createLinearGradient(0, 0, 64, 0)
  g.addColorStop(0, '#57342e')
  g.addColorStop(0.45, '#855045')
  g.addColorStop(1, '#5c3831')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  c.fillStyle = 'rgba(30,12,10,.55)'
  c.fillRect(0, 56, 64, 8)
})

/** Dark terrace boards. */
export const decking = canvasTexture(4, 64, [1, 0.14], (c) => {
  c.fillStyle = '#8a766b'
  c.fillRect(0, 0, 4, 64)
  c.fillStyle = '#54463f'
  c.fillRect(0, 0, 4, 6)
})
