import * as T from '../vendor/three.min.js'
export { T }

/** Renderizador em tela cheia que acompanha o tamanho da janela. */
export function cena3d({ canvas = document.querySelector('canvas'), fov = 45, fundo = null, sombras = false, dpr = 2, aoAjustar } = {}) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: fundo === null, powerPreference: 'high-performance' })
  r.setPixelRatio(Math.min(devicePixelRatio, dpr))
  if (sombras) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap }
  const cena = new T.Scene(), camera = new T.PerspectiveCamera(fov, 1, .1, 400)
  if (fundo !== null) cena.background = new T.Color(fundo)
  const ajusta = () => {
    const l = canvas.clientWidth, a = canvas.clientHeight
    r.setSize(l, a, false)
    camera.aspect = l / a
    aoAjustar?.(l, a, camera)
    camera.updateProjectionMatrix()
  }
  ajusta()
  addEventListener('resize', ajusta)
  return { r, cena, camera, ajusta }
}

const carregador = new T.TextureLoader()
export async function textura(nome, cor = true) {
  const t = await carregador.loadAsync(new URL(`../assets/img/${nome}.webp`, import.meta.url).href)
  if (cor) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
export const texturas = nomes => Promise.all(nomes.map(n => textura(n)))

/** Recorta a textura como background-size: cover para a proporção pedida. */
export function cobre(t, proporcao) {
  const c = t.clone(), p = t.image.width / t.image.height
  if (p > proporcao) { c.repeat.set(proporcao / p, 1); c.offset.set((1 - proporcao / p) / 2, 0) }
  else { c.repeat.set(1, p / proporcao); c.offset.set(0, (1 - p / proporcao) / 2) }
  c.needsUpdate = true
  return c
}

/** Textura desenhada com canvas 2D. Espera as fontes, senão o texto sai na fonte padrão. */
export async function desenho(l, a, fn) {
  await Promise.all(['800 40px Anybody', '500 40px "Albert Sans"'].map(f => document.fonts.load(f)))
  const c = document.createElement('canvas'); c.width = l; c.height = a
  const g = c.getContext('2d'); g.fontStretch = 'expanded'
  fn(g, l, a)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
  return t
}
