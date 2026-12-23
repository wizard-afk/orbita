import { efeitos } from './efeitos.js'

export const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
export const toque = matchMedia('(pointer: coarse)').matches
export const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mistura = (a, b, t) => a + (b - a) * t
export const trecho = (v, a, b) => limita((v - a) / (b - a))
export const suave = t => t * t * (3 - 2 * t)
export const fim = t => 1 - Math.pow(1 - t, 4)
// Aproximação que independe da taxa de quadros
export const segue = (a, b, forca, dt) => mistura(a, b, 1 - Math.exp(-forca * dt))

const seta = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`

function barra() {
  const slug = location.pathname.split('/').pop().replace('.html', '')
  const i = efeitos.findIndex(e => e.slug === slug), n = efeitos.length
  const e = efeitos[i], a = efeitos[(i + n - 1) % n], p = efeitos[(i + 1) % n]
  const nav = document.createElement('nav')
  nav.className = 'barra'
  nav.setAttribute('aria-label', 'Navegação da galeria')
  nav.innerHTML = `<a class="galeria" href="../index.html#${slug}">Galeria</a>
    <strong class="conta" aria-label="Efeito ${i + 1} de ${n}">${i + 1}<small>/${n}</small></strong>
    <p><b>${e.nome}</b><span>${toque ? e.como.replace('o cursor', 'o dedo') : e.como}</span></p>
    <a href="${a.slug}.html" aria-label="Efeito anterior: ${a.nome}">${seta('M15 5l-7 7 7 7')}</a>
    <a class="prox" href="${p.slug}.html" aria-label="Próximo efeito: ${p.nome}">${seta('M9 5l7 7-7 7')}</a>`
  document.body.append(nav)
}

/** Céu estrelado fixo atrás da página. Desenhado uma vez por tamanho de janela. */
export function estrelas() {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.className = 'estrelas'; c.setAttribute('aria-hidden', 'true'); document.body.append(c) // no fim: os efeitos usam o primeiro canvas da página
  const desenha = () => {
    const d = Math.min(2, devicePixelRatio), l = c.width = innerWidth * d, a = c.height = innerHeight * d
    let s = 77; const acaso = () => (s = s * 16807 % 2147483647) / 2147483647
    for (let i = innerWidth * innerHeight / 2100; i > 0; i--) {
      const brilho = acaso() ** 5
      g.globalAlpha = .22 + brilho * .78; g.fillStyle = ['#fff', '#fff', '#dfe6f5', '#ffeccf'][i % 4 | 0]
      g.beginPath(); g.arc(acaso() * l, acaso() * a, (.4 + brilho * 1.15) * d, 0, 7); g.fill()
    }
  }
  desenha(); addEventListener('resize', desenha)
}

function aviso(titulo, texto) {
  const d = document.createElement('div')
  d.className = 'aviso'
  d.innerHTML = `<h2>${titulo}</h2><p>${texto}</p>`
  document.body.append(d)
  return d
}

let falhou = false
export function falha(erro) {
  console.error(erro)
  if (falhou) return
  falhou = true
  aviso('Este efeito não abriu aqui', 'Ele precisa de WebGL. Tente em outro navegador ou ative a aceleração de hardware.')
}

/** Monta a barra e, para quem reduz animações no sistema, pede confirmação antes de começar. */
export async function iniciar() {
  estrelas()
  barra()
  addEventListener('unhandledrejection', e => falha(e.reason))
  addEventListener('error', e => e.error && falha(e.error))
  if (!calmo) return
  const d = aviso('Este efeito tem bastante movimento', 'Seu sistema está configurado para reduzir animações.')
  const b = document.createElement('button')
  b.textContent = 'Ver mesmo assim'
  d.append(b)
  await new Promise(ok => b.onclick = ok)
  d.remove()
}

/** Laço de animação. dt em segundos, limitado para não dar saltos ao voltar para a aba. */
export function quadro(fn) {
  let antes = performance.now(), t = 0
  requestAnimationFrame(function passo(agora) {
    const dt = Math.min(.05, Math.max(.001, (agora - antes) / 1000))
    antes = agora; t += dt
    fn(dt, t)
    requestAnimationFrame(passo)
  })
}

/** Progresso da rolagem (0 a 1) suavizado. Chame .atualiza(dt) uma vez por quadro. */
export function rolagem(forca = 7) {
  const alvo = () => limita(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))
  return {
    p: alvo(), v: 0,
    atualiza(dt) {
      const antes = this.p
      this.p = segue(this.p, alvo(), forca, dt)
      this.v = (this.p - antes) / dt
      return this.p
    },
  }
}

/** Ponteiro em 0..1. Sem uso por alguns segundos, passeia sozinho para mostrar o efeito. */
export function ponteiro({ espera = 2.5, passeio = t => [.5 + .27 * Math.sin(t * .9), .48 + .22 * Math.sin(t * 1.37 + 1)] } = {}) {
  const p = { x: .5, y: .5, auto: true, parado: 99, t: 0 }
  const move = e => { p.x = e.clientX / innerWidth; p.y = e.clientY / innerHeight; p.auto = false; p.parado = 0 }
  addEventListener('pointermove', move, { passive: true })
  addEventListener('pointerdown', move, { passive: true })
  p.atualiza = dt => {
    p.parado += dt
    if (p.parado > espera) {
      p.auto = true; p.t += dt
      const [x, y] = passeio(p.t)
      p.x = segue(p.x, x, 4, dt); p.y = segue(p.y, y, 4, dt)
    }
    return p
  }
  return p
}

/** Arraste horizontal com inércia. Devolve a velocidade em pixels por segundo. */
export function arraste(el) {
  const a = { v: 0, x: 0, ativo: false }
  let ux = 0, ut = 0
  el.style.cursor = 'grab'
  el.addEventListener('pointerdown', e => { a.ativo = true; ux = e.clientX; ut = e.timeStamp; a.v = 0; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing' })
  el.addEventListener('pointermove', e => {
    if (!a.ativo) return
    const d = e.clientX - ux
    a.x += d; a.v = mistura(a.v, d / Math.max(.008, (e.timeStamp - ut) / 1000), .4)
    ux = e.clientX; ut = e.timeStamp
  })
  const solta = () => { a.ativo = false; el.style.cursor = 'grab' }
  el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta)
  addEventListener('keydown', e => { if (e.key === 'ArrowLeft') a.v += 500; if (e.key === 'ArrowRight') a.v -= 500 })
  a.atualiza = dt => { if (!a.ativo) { a.x += a.v * dt; a.v *= Math.exp(-2.2 * dt) } return a.x }
  return a
}
