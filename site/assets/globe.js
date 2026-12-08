// The opening globe: Earth spins, slows over South Asia, then zooms through a round lens
// down to Cumilla, Bangladesh. Drawn on its own canvas with an orthographic projection.
// Land data comes from globe-data.js. Click the globe (or press Enter on it) to replay.
(() => {
  const host = document.querySelector('.globe')
  const data = window.GLOBE_DATA
  if (!host || !data) return
  const canvas = host.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const PLACE = { lon: +host.dataset.lon, lat: +host.dataset.lat, name: host.dataset.place }
  const RAD = Math.PI / 180
  const LAMP = '255,207,107', SEA = '127,182,255', PADDY = '95,208,143'

  // Unpack the flat number lists into [lon, lat] pairs in radians.
  const pairs = (flat, k) => {
    const out = []
    for (let i = 0; i < flat.length; i += 2) out.push([flat[i] / k * RAD, flat[i + 1] / k * RAD])
    return out
  }
  const dots = pairs(data.dots, 10)
  const coast = data.coast.map((r) => pairs(r, 10))
  const region = data.region.map((r) => pairs(r, 100))
  const border = data.bd.map((r) => pairs(r, 100))

  let S = 0, dpr = 1
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    S = host.clientWidth
    canvas.width = Math.round(S * dpr); canvas.height = Math.round(S * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // Orthographic projection centred on (lon0, lat0) with radius R; the view can be shifted
  // so the zoomed point stays in the middle of the lens.
  function projector(lon0, lat0, R, cx, cy) {
    const s0 = Math.sin(lat0), c0 = Math.cos(lat0)
    return ([lon, lat]) => {
      const cl = Math.cos(lat), dl = lon - lon0
      const cosc = s0 * Math.sin(lat) + c0 * cl * Math.cos(dl)
      return [cx + R * cl * Math.sin(dl), cy - R * (c0 * Math.sin(lat) - s0 * cl * Math.cos(dl)), cosc]
    }
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const SPIN = 4.2, ZOOM = 2.6, ZOOM_AT = 3.4 // seconds
  const START_LON = PLACE.lon * RAD - Math.PI * 2.6
  const MAX_ZOOM = 9

  function state(t) {
    // spin: longitude winds towards the place while the tilt settles on its latitude
    const k = ease(Math.min(1, t / SPIN))
    const lon0 = START_LON + (PLACE.lon * RAD - START_LON) * k
    const lat0 = (8 + (PLACE.lat - 8) * k) * RAD
    const z = ease(clamp((t - ZOOM_AT) / ZOOM, 0, 1))
    const zoom = Math.exp(Math.log(MAX_ZOOM) * z)
    return { lon0, lat0, zoom, z }
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

  function draw(t) {
    const { lon0, lat0, zoom, z } = state(t)
    const lens = S * 0.46, cx = S / 2, cy = S / 2
    const R = lens * 0.92 * zoom
    const P = projector(lon0, lat0, R, cx, cy)
    ctx.clearRect(0, 0, S, S)

    // the lens: everything is drawn inside this circle
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, lens, 0, Math.PI * 2); ctx.clip()
    const bg = ctx.createRadialGradient(cx, cy * 0.8, 0, cx, cy, lens)
    bg.addColorStop(0, `rgba(${SEA},${0.10 + z * 0.08})`); bg.addColorStop(1, 'rgba(5,8,13,.95)')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S)

    // the planet's disc and atmosphere (fades once we are zoomed in close)
    if (z < 1) {
      ctx.globalAlpha = 1 - z
      const atm = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.08)
      atm.addColorStop(0, `rgba(${SEA},0)`); atm.addColorStop(0.8, `rgba(${SEA},.25)`); atm.addColorStop(1, `rgba(${SEA},0)`)
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#071019'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1
    }

    // land as glowing dots; they grow a little as we zoom
    const dot = Math.max(1.1, S / 380) * (1 + z * 1.6)
    for (const d of dots) {
      const [x, y, c] = P(d)
      if (c <= 0 || x < -5 || y < -5 || x > S + 5 || y > S + 5) continue
      ctx.fillStyle = `rgba(${PADDY},${(0.25 + 0.6 * c) * (1 - z * 0.55)})`
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot)
    }

    // coastlines: the world outline far out, a finer one near Bangladesh when close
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
    strokeRings(coast, `rgba(${SEA},${0.45 * (1 - z)})`, 0.8)
    if (z > 0) strokeRings(region, `rgba(${SEA},${0.6 * z})`, 1)

    // Bangladesh, lit up in lamp gold as the zoom arrives
    const glow = clamp((t - ZOOM_AT) / ZOOM, 0, 1)
    if (glow > 0) {
      ctx.save()
      ctx.shadowColor = `rgba(${LAMP},.8)`; ctx.shadowBlur = 14 * glow
      ctx.fillStyle = `rgba(${LAMP},${0.10 * glow})`
      ctx.strokeStyle = `rgba(${LAMP},${0.95 * glow})`; ctx.lineWidth = 1.6
      for (const ring of border) {
        ctx.beginPath()
        ring.forEach((pt, i) => { const [x, y] = P(pt); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) })
        ctx.closePath(); ctx.fill(); ctx.stroke()
      }
      ctx.restore()
    }
    ctx.restore()

    // lens rim
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(235,242,255,.75)'
    ctx.beginPath(); ctx.arc(cx, cy, lens, 0, Math.PI * 2); ctx.stroke()
    ctx.lineWidth = 2; ctx.strokeStyle = `rgba(${LAMP},.85)`
    const a = -Math.PI * 0.62 + (reduce ? 0 : t * 0.25)
    ctx.beginPath(); ctx.arc(cx, cy, lens + 9, a, a + 0.9); ctx.stroke()

    // the pin on Cumilla
    const [px, py, pc] = P([PLACE.lon * RAD, PLACE.lat * RAD])
    if (pc > 0) {
      const show = clamp((t - SPIN + 0.6) / 0.8, 0, 1)
      const pulse = reduce ? 0.5 : (t * 0.8) % 1
      ctx.strokeStyle = `rgba(${LAMP},${(1 - pulse) * show})`; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.arc(px, py, 4 + pulse * 22, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = `rgba(${LAMP},${show})`
      ctx.shadowColor = `rgba(${LAMP},1)`; ctx.shadowBlur = 16
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      const label = clamp((t - ZOOM_AT - ZOOM * 0.6) / 0.8, 0, 1)
      if (label > 0) {
        // a dark outline keeps the label readable over the coastline
        const text = (str, x, y, fill) => {
          ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = `rgba(5,8,13,${0.85 * label})`
          ctx.strokeText(str, x, y); ctx.fillStyle = fill; ctx.fillText(str, x, y)
        }
        ctx.font = `italic ${Math.round(S / 13)}px "Instrument Serif", Georgia, serif`
        text(PLACE.name, px + 16, py - 10, `rgba(235,242,255,${label})`)
        ctx.font = `600 ${Math.max(11, Math.round(S / 36))}px Manrope, system-ui, sans-serif`
        text(`${PLACE.lat.toFixed(2)}°N  ${PLACE.lon.toFixed(2)}°E`, px + 17, py + 14, `rgba(200,212,224,${label})`)
      }
    }
  }

  let t0 = null, running = false
  const END = ZOOM_AT + ZOOM + 2
  function frame(now) {
    if (t0 === null) t0 = now
    const t = (now - t0) / 1000
    draw(t)
    // after the zoom the pin keeps pulsing; stop drawing while the globe is off screen
    if (visible && !document.hidden) requestAnimationFrame(frame)
    else running = false
  }
  let visible = true
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible && !running && !reduce) { running = true; requestAnimationFrame(frame) }
  })

  function play() {
    if (reduce) { draw(END); return }
    t0 = null
    if (!running) { running = true; requestAnimationFrame(frame) }
  }
  host.addEventListener('click', play)
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play() } })
  window.addEventListener('resize', () => { size(); if (reduce) draw(END) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !running && !reduce) { running = true; requestAnimationFrame(frame) } })

  size()
  if (reduce) { draw(END) } else { running = true; requestAnimationFrame(frame); io.observe(host) }
  if (document.fonts) document.fonts.ready.then(() => { if (reduce) draw(END) })
})()
