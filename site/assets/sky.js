// Live Busan sky: works out where the sun is over Busan right now and gives the scene
// matching sky colours (night, dawn, day, sunset), plus the clock in the header.
// Preview another time with ?hour=18.5 (Busan time, 24-hour) in the address bar.
(() => {
  const LAT = 35.18, LON = 129.08, RAD = Math.PI / 180
  const params = new URLSearchParams(location.search)
  const fixedHour = params.has('hour') ? parseFloat(params.get('hour')) : null

  // Busan is UTC+9 all year (no daylight saving), so its local time is simple to compute.
  function now() {
    const ms = Date.now()
    if (fixedHour === null || Number.isNaN(fixedHour)) return ms
    const day = Math.floor((ms + 9 * 3600e3) / 86400e3) * 86400e3 - 9 * 3600e3 // Busan midnight
    return day + fixedHour * 3600e3
  }

  // Sun position (low-precision solar formulas, good to a fraction of a degree).
  function sun(ms) {
    const d = (ms - 946728000000) / 86400000 // days since J2000
    const g = (357.529 + 0.98560028 * d) * RAD
    const q = 280.459 + 0.98564736 * d
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
    const e = (23.439 - 0.00000036 * d) * RAD
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))
    const dec = Math.asin(Math.sin(e) * Math.sin(L))
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24
    let ha = (gmst * 15 + LON) * RAD - ra
    ha = Math.atan2(Math.sin(ha), Math.cos(ha))
    const lat = LAT * RAD
    const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha))
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat))
    return { el: el / RAD, az: (az / RAD + 180 + 360) % 360, rising: ha < 0 }
  }

  // Sky colours by sun height (degrees). Each row: top, middle, horizon, mist (r,g,b).
  const KEYS = [
    [-90, '#04070c', '#0b1522', '#101d2c', [150, 180, 215]],
    [-14, '#04070c', '#0b1522', '#101d2c', [150, 180, 215]],
    [-8, '#060d1e', '#13264a', '#28406a', [150, 175, 225]],
    [-3, '#0b1733', '#33366a', '#b8604a', [240, 150, 120]],
    [2, '#16305a', '#4d5f8f', '#ee9a55', [255, 190, 130]],
    [10, '#1b467a', '#3d74aa', '#8db6d8', [190, 215, 235]],
    [45, '#1e5790', '#4a8ac2', '#a8cce6', [205, 225, 240]],
  ]
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k))
  const css = ([r, g, b]) => `rgb(${r},${g},${b})`

  function palette(el, rising) {
    let i = 0
    while (i < KEYS.length - 2 && el > KEYS[i + 1][0]) i++
    const a = KEYS[i], b = KEYS[i + 1]
    const k = Math.max(0, Math.min(1, (el - a[0]) / (b[0] - a[0])))
    let hor = mixc(hex(a[3]), hex(b[3]), k)
    // dawn is a little pinker than sunset
    if (rising && el > -6 && el < 6) hor = mixc(hor, [236, 140, 160], 0.3 * (1 - Math.abs(el) / 6))
    return {
      top: css(mixc(hex(a[1]), hex(b[1]), k)),
      mid: css(mixc(hex(a[2]), hex(b[2]), k)),
      hor: css(hor),
      mist: mixc(a[4], b[4], k),
    }
  }

  function phase(el, rising, hour) {
    if (el < -6) return hour >= 18 || hour < 1 ? 'evening' : 'night'
    if (el < 4) return rising ? 'dawn' : 'sunset'
    return hour < 12 ? 'morning' : 'afternoon'
  }

  let state = null
  function update() {
    const ms = now()
    const s = sun(ms)
    const hour = ((ms / 3600e3 + 9) % 24 + 24) % 24
    const night = Math.max(0, Math.min(1, (-s.el - 3) / 9)) // 1 = full night
    // The moon is approximated: it rides opposite the sun, which reads right on a page.
    const moonEl = -s.el * 0.8, moonAz = (s.az + 180) % 360
    state = {
      ...palette(s.el, s.rising),
      el: s.el, az: s.az, rising: s.rising, hour, night,
      stars: night,
      lamps: 0.45 + 0.55 * night, // street lamps glow less in daylight
      phase: phase(s.el, s.rising, hour),
      moon: { el: moonEl, az: moonAz },
    }
    const clock = document.getElementById('busan-clock')
    if (clock) {
      const h = Math.floor(hour), m = Math.floor((hour - h) * 60)
      const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
      clock.querySelector('.clock-time').textContent = `${time} in Busan`
      clock.querySelector('.clock-phase').textContent = state.phase
      clock.dataset.phase = state.phase
    }
  }

  update()
  setInterval(update, 30000)
  window.BusanSky = { get: () => state }
})()
