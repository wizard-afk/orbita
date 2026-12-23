import { efeitos } from './efeitos.js'
import { calmo, estrelas } from './base.js'

const cheias = [0, 6, 11, 17]
estrelas()
document.querySelector('#efeitos').innerHTML = efeitos.map((e, i) => `
<article class="faixa ${cheias.includes(i) ? 'cheia' : i % 2 ? 'vira' : ''}" id="${e.slug}">
  <a href="efeitos/${e.slug}.html">
    <div class="txt"><h2>${e.nome}</h2><p>${e.texto}</p>
      <p class="como">${e.como}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></p></div>
    <div class="tela"><video muted loop playsinline preload="none" poster="assets/previas/${e.slug}.webp" data-src="assets/previas/${e.slug}.mp4" aria-hidden="true" tabindex="-1"></video></div>
  </a>
</article>`).join('')
// O navegador procura a âncora antes de as faixas existirem
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })

// Prévia só carrega e toca enquanto está na tela
if (!calmo) {
  const olho = new IntersectionObserver(l => l.forEach(({ target: v, isIntersecting }) => {
    if (!isIntersecting) return v.pause()
    v.src ||= v.dataset.src
    v.play().catch(() => {})
  }), { rootMargin: '15% 0px' })
  document.querySelectorAll('video').forEach(v => olho.observe(v))
}

// Capa: eclipse total. A coroa do Sol escapa por trás do disco e pende para o lado do cursor.
const c = document.querySelector('.capa canvas'), g = c.getContext('webgl', { antialias: false, premultipliedAlpha: true })
if (g) {
  const compila = (tipo, fonte) => { const s = g.createShader(tipo); g.shaderSource(s, fonte); g.compileShader(s); return s }
  const p = g.createProgram()
  g.attachShader(p, compila(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
  g.attachShader(p, compila(g.FRAGMENT_SHADER, `precision highp float;uniform vec2 tela,mao;uniform float t,raio;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return n(p)*.52+n(p*2.1+7.)*.3+n(p*4.3+3.)*.18;}
  void main(){
    vec2 q=(gl_FragCoord.xy/tela-.5)*vec2(tela.x/tela.y,1.);float d=length(q)/raio;vec2 r=q/max(length(q),1e-4);
    vec2 luz=(mao-.5)*vec2(tela.x/tela.y,1.)+vec2(.0001);float lado=.5+.5*dot(r,normalize(luz));
    float perto=mix(1.,.25+1.5*pow(lado,2.2),smoothstep(0.,.35,length(luz)));
    // Filamentos: ruído esticado na direção do raio, sem emenda porque usa a direção e não o ângulo
    float fio=fbm(r*5.5+vec2(d*.35-t*.03,t*.02)),fino=fbm(r*17.+vec2(d*.5,-t*.05));
    float fora=max(0.,d-1.);
    float coroa=exp(-fora*(5.2-3.6*fio))*(.25+1.1*pow(fio,1.6)+.35*pow(fino,2.))*perto*.62;
    float borda=exp(-fora*46.)*(.45+.75*perto);
    float disco=smoothstep(.998,1.004,d);
    vec3 cor=mix(vec3(1.,.93,.82),vec3(.8,.87,1.),smoothstep(0.,.7,fora))*coroa+vec3(1.,.98,.94)*borda;
    // Brilho de "anel de diamante" no ponto mais perto da luz
    float gema=exp(-pow(distance(q,normalize(luz)*raio)/raio*9.,2.)*1.4)*smoothstep(.05,.3,length(luz));
    cor=(cor+gema*vec3(1.,.97,.9)*1.1)*disco;
    cor+=(h(gl_FragCoord.xy)-.5)*.012*disco;
    // Alfa cheio dentro do disco: ele cobre as estrelas de trás
    float a=mix(1.,clamp(max(cor.r,max(cor.g,cor.b)),0.,1.),disco);
    gl_FragColor=vec4(mix(vec3(.012,.014,.02),clamp(cor,0.,1.),disco),a);}`))
  g.linkProgram(p); g.useProgram(p)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
  g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0)
  const u = n => g.getUniformLocation(p, n), mao = { x: .78, y: .8, ax: .78, ay: .8 }
  const ajusta = () => {
    const d = Math.min(1.5, devicePixelRatio), l = c.clientWidth, a = c.clientHeight
    c.width = l * d; c.height = a * d; g.viewport(0, 0, c.width, c.height)
    g.uniform2f(u('tela'), c.width, c.height)
    // Em tela estreita o disco passa das laterais
    g.uniform1f(u('raio'), Math.max(.4 * Math.min(1, l / a * 1.05), Math.min(.36, l / a * .6)))
  }
  let visivel = true, t0 = 0, antes = 0
  const desenha = t => { g.uniform1f(u('t'), t); g.uniform2f(u('mao'), mao.x, mao.y); g.drawArrays(g.TRIANGLES, 0, 3) }
  const passo = agora => {
    if (!visivel) return
    t0 += Math.min(50, agora - antes) / 1000; antes = agora
    mao.x += (mao.ax - mao.x) * .05; mao.y += (mao.ay - mao.y) * .05
    desenha(t0); requestAnimationFrame(passo)
  }
  ajusta(); document.fonts.ready.then(() => { ajusta(); if (calmo) desenha(8) })
  addEventListener('resize', () => { ajusta(); if (calmo) desenha(8) })
  if (calmo) desenha(8)
  else {
    c.parentElement.addEventListener('pointermove', e => { mao.ax = e.clientX / innerWidth; mao.ay = 1 - (e.clientY + scrollY) / c.clientHeight })
    new IntersectionObserver(([e]) => { const era = visivel; visivel = e.isIntersecting; if (visivel && !era) { antes = performance.now(); requestAnimationFrame(passo) } }).observe(c)
    requestAnimationFrame(passo)
  }
}
