// The night journey behind the page: a hand-rolled perspective scene on a 2D canvas.
// Scrolling moves the camera forward from Cumilla (green lights) across the sea to
// Busan (harbour lights). Each section of the page has an object waiting at its stop.
(() => {
  const canvas = document.getElementById('scene')
  const ctx = canvas && canvas.getContext('2d')
  document.documentElement.classList.add('js')
  const stops = [...document.querySelectorAll('.stop')]
  const bar = document.getElementById('progress-bar')

  // Mark the section in view so its text eases in.
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('here') })
  }, { threshold: 0.25 })
  stops.forEach((s) => seen.observe(s))
  // On iPhone/iPad, open the Gmail app directly when it's installed; otherwise the
  // normal Gmail link (web) takes over after a moment.
  const mail = document.querySelector('.email a[data-email]')
  if (mail && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    mail.addEventListener('click', (e) => {
      e.preventDefault()
      const web = mail.href
      const timer = setTimeout(() => { window.location.href = web }, 900)
      window.addEventListener('pagehide', () => clearTimeout(timer), { once: true })
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer) }, { once: true })
      window.location.href = 'googlegmail:///co?to=' + encodeURIComponent(mail.dataset.email)
    })
  }

  if (!ctx) { stops.forEach((s) => s.classList.add('here')); return }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const GAP = 46     // world distance between stops
  const VIEW = 11    // how far ahead of the camera a stop's object sits
  const COLORS = { paddy: [95, 208, 143], harbour: [127, 182, 255], lamp: [255, 207, 107], white: [235, 242, 255] }

  let W = 0, H = 0, F = 1, HOR = 0, SIDE = 0, mobile = false
  let centers = []
  const cam = { x: 0, y: 1.7, z: VIEW, tz: VIEW, tx: 0, ty: 1.7 }

  // Pre-rendered glow sprites, one per colour.
  const sprites = {}
  for (const [name, [r, g, b]] of Object.entries(COLORS)) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g2 = c.getContext('2d')
    const grad = g2.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`)
    grad.addColorStop(0.18, `rgba(${r},${g},${b},.55)`)
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
    g2.fillStyle = grad; g2.fillRect(0, 0, 64, 64)
    sprites[name] = c
  }

  // Stars sit at infinity and drift a little as you travel.
  const rand = mulberry(7)
  const stars = Array.from({ length: 260 }, () => ({ u: rand(), v: rand() ** 1.6, s: 0.4 + rand() * 1.3, p: rand() * 6.28 }))

  // Light posts line the route; their colour changes from Cumilla to Busan.
  const posts = []
  for (let z = 6, i = 0; z > -(stops.length - 1) * GAP - 60; z -= 7, i++) {
    posts.push({ x: (i % 2 ? 1 : -1) * (8 + rand() * 5), z, h: 2.2 + rand() * 3.5 })
  }
  // Distant city lights for the Busan shore.
  const city = Array.from({ length: 140 }, () => ({ x: (rand() - 0.5) * 140, y: rand() ** 2 * 6, z: -(stops.length - 1) * GAP - 40 - rand() * 30 }))

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    W = window.innerWidth; H = window.innerHeight
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    mobile = W < 760
    F = Math.min(W, H * 1.4) * 0.9
    HOR = H * 0.6
    SIDE = mobile ? 0 : (W * 0.24) * VIEW / F
    centers = stops.map((s) => s.offsetTop + s.offsetHeight / 2 - H / 2)
    onScroll()
  }

  function onScroll() {
    const y = window.scrollY
    let pos = 0
    if (y <= centers[0]) pos = 0
    else if (y >= centers[centers.length - 1]) pos = centers.length - 1
    else {
      for (let i = 0; i < centers.length - 1; i++) {
        if (y >= centers[i] && y <= centers[i + 1]) { pos = i + (y - centers[i]) / (centers[i + 1] - centers[i]); break }
      }
    }
    cam.tz = VIEW - pos * GAP
    const max = document.documentElement.scrollHeight - H
    if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`
  }

  window.addEventListener('mousemove', (e) => {
    if (reduce) return
    cam.tx = (e.clientX / W - 0.5) * 1.2
    cam.ty = 1.7 - (e.clientY / H - 0.5) * 0.6
  })

  // --- projection helpers -------------------------------------------------------
  function P(x, y, z) {
    const d = cam.z - z
    if (d < 0.4) return null
    const k = F / d
    return { x: W / 2 + (x - cam.x) * k, y: HOR - (y - cam.y) * k, k, d }
  }
  const fog = (d) => clamp(1 - (d - 10) / 120, 0, 1) * clamp((d - 0.6) / 4, 0, 1)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
  const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`

  function routeColor(z) {
    const t = clamp(-z / ((stops.length - 1) * GAP), 0, 1)
    return t < 0.45 ? mix(COLORS.paddy, COLORS.harbour, t / 0.45) : mix(COLORS.harbour, COLORS.lamp, (t - 0.45) / 0.55)
  }

  function glow(x, y, z, size, name, alpha = 1) {
    const p = P(x, y, z); if (!p) return
    const a = alpha * fog(p.d); if (a <= 0.01) return
    const s = Math.max(2, size * p.k)
    ctx.globalAlpha = a
    ctx.drawImage(sprites[name], p.x - s / 2, p.y - s / 2, s, s)
    ctx.globalAlpha = 1
  }

  function line(a, b, col, alpha, width = 1, halo = true) {
    const p = P(...a), q = P(...b); if (!p || !q) return
    const fa = alpha * Math.min(fog(p.d), fog(q.d)); if (fa <= 0.01) return
    if (halo) {
      ctx.strokeStyle = rgba(col, fa * 0.18); ctx.lineWidth = width * 6
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke()
    }
    ctx.strokeStyle = rgba(col, fa); ctx.lineWidth = width
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke()
  }

  // --- scene pieces -------------------------------------------------------------
  // Sky colours, stars, sun and moon follow the real time in Busan (see sky.js).
  const NIGHT = { top: '#04070c', mid: '#0b1522', hor: '#101d2c', mist: [150, 180, 215], stars: 1, night: 1, lamps: 1, el: -40, az: 0, moon: { el: 40, az: 180 } }
  const skyNow = () => (window.BusanSky && window.BusanSky.get()) || NIGHT
  const skyX = (az) => W * (0.08 + 0.84 * clamp((az - 70) / 220, 0, 1))
  const skyY = (el) => HOR - clamp(el / 55, -0.1, 1) * HOR * 0.85

  function sky(t) {
    const S = skyNow()
    const g = ctx.createLinearGradient(0, 0, 0, H)
    const water = S.night > 0.5 ? '#03060a' : '#081a2a'
    g.addColorStop(0, S.top); g.addColorStop(HOR / H * 0.9, S.mid); g.addColorStop(HOR / H, S.hor); g.addColorStop(1, water)
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)

    if (S.stars > 0.02) {
      const drift = (cam.z - VIEW) * 0.6
      for (const s of stars) {
        const x = ((s.u * W * 1.3 - drift) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15
        const y = s.v * HOR * 0.92
        const tw = reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t * 1.3 + s.p)
        ctx.fillStyle = `rgba(220,232,255,${0.65 * tw * (1 - s.v * 0.6) * S.stars})`
        ctx.fillRect(x, y, s.s, s.s)
      }
    }

    // the sun, warmer and bigger near the horizon
    if (S.el > -4) {
      const x = skyX(S.az), y = skyY(S.el), low = clamp(1 - S.el / 20, 0, 1)
      const r = Math.min(W, H) * (0.035 + low * 0.015)
      const col = low > 0.5 ? '255,170,90' : '255,236,190'
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 9)
      halo.addColorStop(0, `rgba(${col},.55)`); halo.addColorStop(0.25, `rgba(${col},.18)`); halo.addColorStop(1, `rgba(${col},0)`)
      ctx.fillStyle = halo; ctx.fillRect(x - r * 9, y - r * 9, r * 18, r * 18)
      ctx.fillStyle = `rgba(255,${low > 0.5 ? 214 : 248},${low > 0.5 ? 160 : 225},.95)`
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    }
    // the moon at night
    if (S.night > 0.2 && S.moon.el > 2) {
      const x = skyX(S.moon.az), y = skyY(S.moon.el), r = Math.min(W, H) * 0.028
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6)
      halo.addColorStop(0, `rgba(220,232,255,${0.3 * S.night})`); halo.addColorStop(1, 'rgba(220,232,255,0)')
      ctx.fillStyle = halo; ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12)
      ctx.fillStyle = `rgba(232,238,250,${0.92 * S.night})`
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = S.mid // a soft crescent shadow
      ctx.globalAlpha = 0.85
      ctx.beginPath(); ctx.arc(x + r * 0.45, y - r * 0.15, r * 0.92, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  function floor() {
    const zNear = cam.z - 1, zFar = cam.z - 140
    for (let x = -70; x <= 70; x += 5) line([x, 0, zNear], [x, 0, zFar], COLORS.harbour, 0.1, 1, false)
    const start = Math.floor(zNear / 5) * 5
    for (let z = start; z > zFar; z -= 5) line([-70, 0, z], [70, 0, z], COLORS.harbour, 0.1, 1, false)
    // mist lying on the water at the horizon
    const m = ctx.createLinearGradient(0, HOR - 40, 0, HOR + 90)
    const [mr, mg, mb] = skyNow().mist
    m.addColorStop(0, `rgba(${mr},${mg},${mb},0)`); m.addColorStop(0.35, `rgba(${mr},${mg},${mb},.14)`); m.addColorStop(1, `rgba(${mr},${mg},${mb},0)`)
    ctx.fillStyle = m; ctx.fillRect(0, HOR - 40, W, 130)
  }

  function posts_() {
    const dim = skyNow().lamps
    for (const p of posts) {
      if (p.z > cam.z) continue
      const col = routeColor(p.z)
      line([p.x, 0, p.z], [p.x, p.h, p.z], col, 0.55, 1.2)
      line([p.x, 0, p.z], [p.x, -p.h * 0.6, p.z], col, 0.12, 1, false) // reflection
      const name = col[0] > 200 ? 'lamp' : col[1] > 200 && col[2] < 200 ? 'paddy' : 'harbour'
      glow(p.x, p.h, p.z, 1.6, name, 0.9 * dim)
    }
  }

  const hasPortrait = !!document.querySelector('.portrait, .globe')
  function ring(z0, t) {
    // Stop 0: a halo moon rising over the water. With a portrait, the page draws the ring
    // around the photo instead, so the scene only adds its reflection and drifting lights.
    if (hasPortrait) {
      for (let i = 0; i < 10; i++) glow(SIDE + 1.6 + Math.cos(i * 2.4 + t * 0.15) * 6, 1 + (i % 4) * 1.6, z0 - 8 - i, 0.4, i % 3 ? 'white' : 'lamp', 0.6)
      return
    }
    const cx = SIDE + (mobile ? 0 : 1.6), cy = 4.2, z = z0 - 6, r = 4.0
    const c = P(cx, cy, z); if (!c) return
    const a = fog(c.d); if (a <= 0) return
    const R = r * c.k
    ctx.lineWidth = 10; ctx.strokeStyle = `rgba(235,242,255,${0.06 * a})`
    ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, 7); ctx.stroke()
    ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(235,242,255,${0.75 * a})`
    ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, 7); ctx.stroke()
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,207,107,${0.5 * a})`
    ctx.beginPath(); ctx.arc(c.x, c.y, R * 1.12, Math.PI * 1.05 + t * 0.15, Math.PI * 1.55 + t * 0.15); ctx.stroke()
    for (let i = 0; i < 18; i++) {
      const ang = i / 18 * 6.283 + t * 0.2
      glow(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, z, i % 6 === 0 ? 0.9 : 0.35, i % 6 === 0 ? 'lamp' : 'white', 0.8)
    }
    // its reflection on the water
    const rf = P(cx, -cy, z)
    if (rf) {
      ctx.lineWidth = 1; ctx.strokeStyle = `rgba(235,242,255,${0.12 * a})`
      ctx.beginPath(); ctx.ellipse(rf.x, rf.y, R, R * 0.3, 0, 0, 7); ctx.stroke()
    }
  }

  function route(z0, t) {
    // Stop 1: the crossing, a dotted arc from Cumilla to Busan through two gateways.
    const n = 44
    for (let i = 0; i <= n; i++) {
      const s = i / n
      const x = SIDE - 5 + s * 9, y = 0.3 + Math.sin(s * Math.PI) * 3.4 + s * 1.2, z = z0 + 1 - s * 14
      const lit = reduce ? 1 : (Math.sin(s * 12 - t * 2.5) + 1) / 2
      glow(x, y, z, 0.28 + lit * 0.3, s < 0.35 ? 'paddy' : s < 0.7 ? 'harbour' : 'lamp', 0.6 + lit * 0.4)
    }
    for (const [dz, w, h] of [[-3, 5, 5.8], [-12, 3.8, 4.6]]) {
      const x = SIDE, z = z0 + dz
      const col = dz === 0 ? COLORS.harbour : COLORS.lamp
      line([x - w / 2, 0, z], [x - w / 2, h, z], col, 0.6)
      line([x + w / 2, 0, z], [x + w / 2, h, z], col, 0.6)
      line([x - w / 2, h, z], [x + w / 2, h, z], col, 0.6)
    }
    glow(SIDE - 5, 0.3, z0 + 1, 1.4, 'paddy')
    glow(SIDE + 4, 4.9, z0 - 13, 1.8, 'lamp')
  }

  function ledger(z0, t) {
    // Stop 2 (Friends And Family Funding): twelve months on a floating ledger,
    // lighting up one by one as each month is paid.
    const cx = SIDE, cy = 2.6 + (reduce ? 0 : Math.sin(t * 0.8) * 0.12), z = z0
    const cols = 3, rows = 4, tw = 0.9, th = 0.62, gap = 0.18
    const pw = cols * tw + (cols - 1) * gap, ph = rows * th + (rows - 1) * gap
    const frame = [[-pw / 2 - 0.35, -ph / 2 - 0.35], [pw / 2 + 0.35, -ph / 2 - 0.35], [pw / 2 + 0.35, ph / 2 + 0.35], [-pw / 2 - 0.35, ph / 2 + 0.35]]
    for (let i = 0; i < 4; i++) {
      const a = frame[i], b = frame[(i + 1) % 4]
      line([cx + a[0], cy + a[1], z], [cx + b[0], cy + b[1], z], COLORS.white, 0.5)
      line([cx + a[0], -cy - a[1], z], [cx + b[0], -cy - b[1], z], COLORS.white, 0.06, 1, false)
    }
    const paid = reduce ? 12 : Math.floor((t * 1.6) % 16)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c
        const x0 = cx - pw / 2 + c * (tw + gap), y0 = cy + ph / 2 - r * (th + gap) - th
        const p1 = P(x0, y0 + th, z), p2 = P(x0 + tw, y0, z); if (!p1 || !p2) continue
        const a = fog(p1.d)
        const on = i < paid
        const col = i === 1 || i === 10 ? COLORS.lamp : COLORS.paddy // June and November boosters
        ctx.fillStyle = on ? rgba(col, 0.55 * a) : `rgba(235,242,255,${0.05 * a})`
        ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y)
        ctx.strokeStyle = on ? rgba(col, 0.9 * a) : `rgba(235,242,255,${0.18 * a})`
        ctx.lineWidth = 1; ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y)
      }
    }
    glow(cx, cy, z - 0.5, 7, 'paddy', 0.25)
  }

  function campus(z0, t) {
    // Stop 3 (INNOVEXA): a turning wireframe campus building with reports rising from it.
    const cx = SIDE, z = z0, a = reduce ? 0.6 : t * 0.25
    const w = 2.2, d = 1.6, h = 3.6
    const base = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, zz]) => [x * Math.cos(a) - zz * Math.sin(a), x * Math.sin(a) + zz * Math.cos(a)])
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = base[i], [x2, z2] = base[(i + 1) % 4]
      for (const y of [0, h * 0.33, h * 0.66, h]) line([cx + x1, y, z + z1], [cx + x2, y, z + z2], COLORS.harbour, y === 0 || y === h ? 0.7 : 0.25, 1, y === h)
      line([cx + x1, 0, z + z1], [cx + x1, h, z + z1], COLORS.harbour, 0.7)
      line([cx + x1, 0, z + z1], [cx + x1, -h * 0.5, z + z1], COLORS.harbour, 0.08, 1, false)
    }
    for (let i = 0; i < 7; i++) {
      const k = reduce ? i / 7 : ((t * 0.35 + i / 7) % 1)
      const ang = i * 2.1
      glow(cx + Math.cos(ang) * 1.4, h + 0.3 + k * 4.5, z + Math.sin(ang) * 1.0, 0.5 + (1 - k) * 0.4, i % 3 === 0 ? 'lamp' : 'harbour', 1 - k)
    }
    glow(cx, h * 0.5, z, 8, 'harbour', 0.2)
  }

  function pillars(z0, t) {
    // Stop 4: four glowing pillars, one for each number on the page.
    const heights = [1.6, 4.8, 3.2, 1.6]
    const x0 = mobile ? -4.2 : SIDE * 0.55 - 3.6
    heights.forEach((hh, i) => {
      const grow = reduce ? 1 : clamp((VIEW + 6 - (cam.z - z0)) / 6, 0.05, 1)
      const h = hh * grow, x = x0 + i * 2.8, z = z0 - 2
      for (const dx of [-0.32, 0.32]) {
        line([x + dx, 0, z], [x + dx, h, z], COLORS.white, 0.45, 1, false)
        line([x + dx, 0, z], [x + dx, -h * 0.5, z], COLORS.white, 0.07, 1, false)
      }
      line([x - 0.32, h, z], [x + 0.32, h, z], COLORS.lamp, 1, 2.2)
      glow(x, h, z, 2.2, 'lamp', 0.8 + (reduce ? 0 : 0.2 * Math.sin(t * 2 + i)))
    })
  }

  function network(z0, t) {
    // Stop 5: a small neural network, signals travelling between layers.
    const layers = [4, 6, 6, 3], cx = SIDE, cy = 3, z = z0
    const nodes = layers.map((n, li) => Array.from({ length: n }, (_, i) => [cx - 3.3 + li * 2.2, cy + (i - (n - 1) / 2) * 0.85, z - li * 0.4]))
    for (let li = 0; li < nodes.length - 1; li++) {
      for (const a of nodes[li]) for (const b of nodes[li + 1]) line(a, b, COLORS.harbour, 0.12, 1, false)
    }
    nodes.forEach((layer, li) => layer.forEach((n) => glow(...n, li === nodes.length - 1 ? 0.9 : 0.6, li === nodes.length - 1 ? 'lamp' : 'white', 0.9)))
    if (!reduce) {
      for (let s = 0; s < 9; s++) {
        const k = (t * 0.5 + s / 9) % 1
        const li = Math.min(nodes.length - 2, Math.floor(k * (nodes.length - 1)))
        const f = k * (nodes.length - 1) - li
        const a = nodes[li][(s * 3) % nodes[li].length], b = nodes[li + 1][(s * 5) % nodes[li + 1].length]
        glow(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 0.45, 'lamp', 0.9)
      }
    }
  }

  function bridge(z0, t) {
    // Last stop: a suspension bridge strung with lights across Busan harbour.
    const z = z0 - 22, span = 34, towerH = 9, deck = 2.2
    const towers = [-span / 2, span / 2]
    for (const x of towers) {
      line([x - 0.5, 0, z], [x - 0.5, towerH, z], COLORS.white, 0.5)
      line([x + 0.5, 0, z], [x + 0.5, towerH, z], COLORS.white, 0.5)
      line([x - 0.5, towerH * 0.7, z], [x + 0.5, towerH * 0.7, z], COLORS.white, 0.4)
      glow(x, towerH, z, 1.4, 'lamp')
    }
    line([-60, deck, z], [60, deck, z], COLORS.white, 0.35)
    const cable = (x) => {
      if (x < towers[0]) return deck + (towerH - deck) * ((x + 60) / (towers[0] + 60)) ** 2
      if (x > towers[1]) return deck + (towerH - deck) * ((60 - x) / (60 - towers[1])) ** 2
      const u = x / (span / 2)
      return deck + 0.6 + (towerH - deck - 0.6) * u * u
    }
    for (let x = -60; x < 60; x += 1.2) {
      line([x, cable(x), z], [x + 1.2, cable(x + 1.2), z], COLORS.lamp, 0.5, 1, false)
      const lit = reduce ? 1 : 0.5 + 0.5 * Math.sin(x * 0.4 - t * 2)
      glow(x, cable(x), z, 0.35 + lit * 0.25, 'lamp', 0.5 + lit * 0.5)
      if (Math.round(x / 1.2) % 3 === 0) line([x, deck, z], [x, cable(x), z], COLORS.white, 0.1, 1, false)
      glow(x, -cable(x) * 0.6, z, 0.4, 'lamp', 0.12) // reflection
    }
    for (const c of city) glow(c.x, c.y, c.z, 0.35, c.x % 3 > 1 ? 'white' : 'lamp', 0.55)
  }

  const pieces = [ring, route, ledger, campus, pillars, network, bridge]

  // --- loop ---------------------------------------------------------------------
  let start = performance.now()
  function frame(now) {
    const t = reduce ? 0 : (now - start) / 1000
    const ease = reduce ? 1 : 0.08
    cam.z += (cam.tz - cam.z) * ease
    cam.x += (cam.tx - cam.x) * 0.05
    cam.y += (cam.ty - cam.y) * 0.05
    sky(t)
    ctx.globalCompositeOperation = 'lighter'
    floor()
    posts_()
    pieces.forEach((draw, i) => {
      const z0 = -i * GAP
      if (cam.z - z0 < 160 && cam.z - z0 > -10) draw(z0, t)
    })
    ctx.globalCompositeOperation = 'source-over'
    if (!document.hidden) requestAnimationFrame(frame)
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(frame) })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', resize)
  window.addEventListener('load', resize)
  resize()
  cam.z = cam.tz
  requestAnimationFrame(frame)

  function mulberry(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
})()
