// The opening globe: Earth spins and zooms through a round lens to Cumilla, Bangladesh,
// pulls back, flies along a glowing arc to Busan, then zooms in on Korea.
// Drawn on its own canvas with an orthographic projection; land data is in globe-data.js.
// Click the globe (or press Enter on it) to replay.
(() => {
  const host = document.querySelector('.globe')
  const data = window.GLOBE_DATA
  if (!host || !data) return
  const canvas = host.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ds = host.dataset
  const RAD = Math.PI / 180
  const A = { name: ds.from, lat: +ds.fromLat, lon: +ds.fromLon }
  const B = { name: ds.to, lat: +ds.toLat, lon: +ds.toLon, note: ds.toNote }
  const LAMP = '255,207,107', SEA = '127,182,255', PADDY = '95,208,143'

  const pairs = (flat, k) => {
    const out = []
    for (let i = 0; i < flat.length; i += 2) out.push([flat[i] / k * RAD, flat[i + 1] / k * RAD])
    return out
  }
  const dots = pairs(data.dots, 10)
  const coast = data.coast.map((r) => pairs(r, 10))
  const region = data.region.map((r) => pairs(r, 100))
  const bdBorder = data.bd.map((r) => pairs(r, 100))
  const krBorder = (data.kr || []).map((r) => pairs(r, 100))

  // --- small maths helpers -------------------------------------------------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const seg = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1))
  const vec = (lon, lat) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
  const unvec = ([x, y, z]) => [Math.atan2(y, x), Math.asin(clamp(z, -1, 1))]
  function slerp(p, q, k) {
    const a = vec(...p), b = vec(...q)
    const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(dot)
    if (om < 1e-6) return p
    const s1 = Math.sin((1 - k) * om) / Math.sin(om), s2 = Math.sin(k * om) / Math.sin(om)
    return unvec([a[0] * s1 + b[0] * s2, a[1] * s1 + b[1] * s2, a[2] * s1 + b[2] * s2])
  }
  const PA = [A.lon * RAD, A.lat * RAD], PB = [B.lon * RAD, B.lat * RAD]
  const ARC = Array.from({ length: 81 }, (_, i) => slerp(PA, PB, i / 80))

  // --- the timeline (seconds) ----------------------------------------------------
  const SPIN_END = 4.2, TRAVEL = [8.6, 11.6], ARC_DRAW = [8.8, 11.4]
  const ZOOMS = [[0, 1], [3.4, 1], [6.0, 9], [7.4, 9], [9.0, 1.8], [11.4, 1.8], [13.8, 7]]
  const END = 15
  const START_LON = A.lon * RAD - Math.PI * 2.6

  function zoomAt(t) {
    for (let i = 0; i < ZOOMS.length - 1; i++) {
      const [t1, z1] = ZOOMS[i], [t2, z2] = ZOOMS[i + 1]
      if (t <= t2) return Math.exp(Math.log(z1) + (Math.log(z2) - Math.log(z1)) * seg(t, t1, t2))
    }
    return ZOOMS[ZOOMS.length - 1][1]
  }
  function centreAt(t) {
    if (t < TRAVEL[0]) {
      const k = seg(t, 0, SPIN_END)
      return [START_LON + (PA[0] - START_LON) * k, (8 + (A.lat - 8) * k) * RAD]
    }
    return slerp(PA, PB, seg(t, TRAVEL[0], TRAVEL[1]))
  }

  let S = 0, dpr = 1
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    S = host.clientWidth
    canvas.width = Math.round(S * dpr); canvas.height = Math.round(S * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // Orthographic projection centred on (lon0, lat0).
  function projector(lon0, lat0, R, cx, cy) {
    const s0 = Math.sin(lat0), c0 = Math.cos(lat0)
    return ([lon, lat]) => {
      const cl = Math.cos(lat), dl = lon - lon0
      const cosc = s0 * Math.sin(lat) + c0 * cl * Math.cos(dl)
      return [cx + R * cl * Math.sin(dl), cy - R * (c0 * Math.sin(lat) - s0 * cl * Math.cos(dl)), cosc]
    }
  }

  function draw(t) {
    const [lon0, lat0] = centreAt(t)
    const zoom = zoomAt(t)
    const near = clamp((zoom - 1.4) / 4, 0, 1) // 0 = whole planet, 1 = close to the ground
    const lens = S * 0.46, cx = S / 2, cy = S / 2
    const R = lens * 0.92 * zoom
    const P = projector(lon0, lat0, R, cx, cy)
    ctx.clearRect(0, 0, S, S)

    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, lens, 0, Math.PI * 2); ctx.clip()
    const bg = ctx.createRadialGradient(cx, cy * 0.8, 0, cx, cy, lens)
    bg.addColorStop(0, `rgba(${SEA},${0.1 + near * 0.08})`); bg.addColorStop(1, 'rgba(5,8,13,.95)')
    ctx.fillStyle = '#060b12'; ctx.fillRect(0, 0, S, S)
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S)

    // planet disc and atmosphere, visible while the whole Earth fits in the lens
    const whole = clamp(1 - (zoom - 1) / 1.2, 0, 1)
    if (whole > 0) {
      ctx.globalAlpha = whole
      const atm = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.08)
      atm.addColorStop(0, `rgba(${SEA},0)`); atm.addColorStop(0.8, `rgba(${SEA},.25)`); atm.addColorStop(1, `rgba(${SEA},0)`)
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#071019'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1
    }

    const dot = Math.max(1.1, S / 380) * (1 + near * 1.6)
    for (const d of dots) {
      const [x, y, c] = P(d)
      if (c <= 0 || x < -5 || y < -5 || x > S + 5 || y > S + 5) continue
      ctx.fillStyle = `rgba(${PADDY},${(0.25 + 0.6 * c) * (1 - near * 0.55)})`
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot)
    }

    const strokeRings = (rings, style, width) => {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath()
      for (const ring of rings) {
        let pen = false
        for (const pt of ring) {
          const [x, y, c] = P(pt)
          if (c <= 0) { pen = false; continue }
          if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true }
        }
      }
      ctx.stroke()
    }
    strokeRings(coast, `rgba(${SEA},${0.45 * (1 - near)})`, 0.8)
    if (near > 0) strokeRings(region, `rgba(${SEA},${0.6 * near})`, 1)

    // countries light up: Bangladesh in lamp gold, then South Korea in harbour blue
    const country = (rings, rgb, a) => {
      if (a <= 0) return
      ctx.save()
      ctx.shadowColor = `rgba(${rgb},.8)`; ctx.shadowBlur = 14 * a
      ctx.fillStyle = `rgba(${rgb},${0.1 * a})`; ctx.strokeStyle = `rgba(${rgb},${0.95 * a})`; ctx.lineWidth = 1.6
      for (const ring of rings) {
        let any = false
        ctx.beginPath()
        ring.forEach((pt, i) => { const [x, y, c] = P(pt); if (c > 0) any = true; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) })
        if (any) { ctx.closePath(); ctx.fill(); ctx.stroke() }
      }
      ctx.restore()
    }
    country(bdBorder, LAMP, seg(t, 4.4, 6.2) * (1 - 0.5 * seg(t, 8, 10)))
    country(krBorder, SEA, seg(t, 12.2, 13.8))

    // the flight from Cumilla to Busan: an arc that bows north and draws itself,
    // with a comet at its head
    const p = seg(t, ARC_DRAW[0], ARC_DRAW[1])
    if (p > 0) {
      const n = Math.max(1, Math.round(p * (ARC.length - 1)))
      const [ax, ay] = P(PA), [bx, by] = P(PB)
      const len = Math.hypot(bx - ax, by - ay) || 1
      let nx = (ay - by) / len, ny = (bx - ax) / len // perpendicular to the route
      if (ny > 0) { nx = -nx; ny = -ny } // always bow upwards on screen
      const bow = Math.min(len * 0.22, S * 0.25)
      const pt = (i) => {
        const [x, y, c] = P(ARC[i])
        const k = bow * Math.sin(Math.PI * i / (ARC.length - 1))
        return [x + nx * k, y + ny * k, c]
      }
      ctx.save()
      ctx.lineCap = 'round'
      for (const [w, a] of [[6, 0.15], [1.8, 0.95]]) {
        ctx.strokeStyle = `rgba(${LAMP},${a})`; ctx.lineWidth = w
        ctx.beginPath()
        let pen = false
        for (let i = 0; i <= n; i++) {
          const [x, y, c] = pt(i)
          if (c < -0.15) { pen = false; continue }
          if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true }
        }
        ctx.stroke()
      }
      if (p < 1) {
        const [hx, hy] = pt(n)
        const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 16)
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, `rgba(${LAMP},.8)`); g.addColorStop(1, `rgba(${LAMP},0)`)
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 16, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()

    // lens rim and its orbiting gold arc
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(235,242,255,.75)'
    ctx.beginPath(); ctx.arc(cx, cy, lens, 0, Math.PI * 2); ctx.stroke()
    ctx.lineWidth = 2; ctx.strokeStyle = `rgba(${LAMP},.85)`
    const a = -Math.PI * 0.62 + (reduce ? 0 : t * 0.25)
    ctx.beginPath(); ctx.arc(cx, cy, lens + 9, a, a + 0.9); ctx.stroke()

    // pins and labels
    pin(P, PA, PADDY, seg(t, SPIN_END - 0.6, SPIN_END + 0.2), t, lens, cx, cy)
    label(P, PA, A.name, `${A.lat.toFixed(2)}°N  ${A.lon.toFixed(2)}°E`, '', seg(t, 5.4, 6.2) * (1 - seg(t, 7.6, 8.4)))
    pin(P, PB, LAMP, seg(t, 11.2, 11.8), t, lens, cx, cy)
    label(P, PB, B.name, `${B.lat.toFixed(2)}°N  ${B.lon.toFixed(2)}°E`, B.note, seg(t, 12.8, 13.8))
  }

  function pin(P, at, rgb, show, t, lens, cx, cy) {
    if (show <= 0) return
    const [x, y, c] = P(at)
    if (c <= 0 || Math.hypot(x - cx, y - cy) > lens) return
    const pulse = reduce && !asked ? 0.5 : (t * 0.8) % 1
    ctx.strokeStyle = `rgba(${rgb},${(1 - pulse) * show})`; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(x, y, 4 + pulse * 22, 0, Math.PI * 2); ctx.stroke()
    ctx.save()
    ctx.fillStyle = `rgba(${rgb},${show})`; ctx.shadowColor = `rgba(${rgb},1)`; ctx.shadowBlur = 16
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  function label(P, at, name, coords, note, a) {
    if (a <= 0) return
    const [x, y, c] = P(at)
    if (c <= 0) return
    // a dark outline keeps the label readable over the coastline
    const text = (str, tx, ty, fill) => {
      ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = `rgba(5,8,13,${0.85 * a})`
      ctx.strokeText(str, tx, ty); ctx.fillStyle = fill; ctx.fillText(str, tx, ty)
    }
    ctx.textAlign = x > S * 0.62 ? 'right' : 'left'
    const dx = ctx.textAlign === 'right' ? -16 : 16
    ctx.font = `italic ${Math.round(S / 13)}px "Instrument Serif", Georgia, serif`
    text(name, x + dx, y - 10, `rgba(235,242,255,${a})`)
    ctx.font = `600 ${Math.max(11, Math.round(S / 36))}px Manrope, system-ui, sans-serif`
    text(coords, x + dx, y + 14, `rgba(200,212,224,${a})`)
    if (note) text(note, x + dx, y + 14 + Math.max(14, S / 26), `rgba(${LAMP},${a})`)
    ctx.textAlign = 'left'
  }

  // --- playback ------------------------------------------------------------------
  let t0 = null, running = false, visible = true
  function frame(now) {
    if (t0 === null) t0 = now
    draw((now - t0) / 1000)
    // after the landing the Busan pin keeps pulsing; stop while the globe is off screen
    if (visible && !document.hidden) requestAnimationFrame(frame)
    else running = false
  }
  // With reduced motion turned on, the globe waits on the final view and only plays
  // when someone clicks it (motion they asked for).
  let asked = false
  function start() { if (!running && (!reduce || asked)) { running = true; requestAnimationFrame(frame) } }
  function play() { asked = true; host.classList.add('played'); t0 = null; start() }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start() }).observe(host)
  host.addEventListener('click', play)
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play() } })
  window.addEventListener('resize', () => { size(); if (reduce && !asked) draw(END) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start() })

  size()
  if (reduce) { draw(END); host.classList.add('still') } else start()
  if (document.fonts) document.fonts.ready.then(() => { if (reduce && !asked) draw(END) })
})()
