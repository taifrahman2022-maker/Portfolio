// Screenshot gallery: click a thumbnail to see it large; arrows, swipe or keys to move, Esc to close.
(() => {
  const box = document.querySelector('.lightbox')
  const lists = document.querySelectorAll('.shots')
  if (!box || !lists.length || typeof box.showModal !== 'function') return
  const img = box.querySelector('img'), cap = box.querySelector('figcaption')
  let items = [], i = 0
  const show = (k) => {
    i = (k + items.length) % items.length
    img.src = items[i].href; img.alt = items[i].dataset.caption; cap.textContent = items[i].dataset.caption
  }
  lists.forEach((list) => {
    const links = [...list.querySelectorAll('a')]
    links.forEach((a, k) => a.addEventListener('click', (e) => {
      e.preventDefault(); items = links; show(k); box.showModal()
    }))
  })
  box.querySelector('.lb-prev').addEventListener('click', () => show(i - 1))
  box.querySelector('.lb-next').addEventListener('click', () => show(i + 1))
  box.querySelector('.lb-close').addEventListener('click', () => box.close())
  box.addEventListener('click', (e) => { if (e.target === box) box.close() })
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(i - 1)
    if (e.key === 'ArrowRight') show(i + 1)
  })
  let x0 = null
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX }, { passive: true })
  box.addEventListener('touchend', (e) => {
    if (x0 === null) return
    const dx = e.changedTouches[0].clientX - x0
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1))
    x0 = null
  })
})()
