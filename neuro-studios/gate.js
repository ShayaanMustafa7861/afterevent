const $ = (id) => document.getElementById(id)
const wave = $('wave'),
  pass = $('pass'),
  message = $('note'),
  button = $('open')
function paint() {
  const scale = Math.min(2, devicePixelRatio),
    w = wave.clientWidth,
    h = wave.clientHeight
  wave.width = w * scale
  wave.height = h * scale
  const g = wave.getContext('2d')
  g.scale(scale, scale)
  for (let j = 0; j < 48; j++) {
    g.beginPath()
    for (let i = 0; i <= w; i += 2) {
      const a = i / w,
        u = (a - 0.5) * 7,
        t = j / 47,
        envelope = 0.2 + 0.8 * Math.pow(Math.sin(a * Math.PI * 3), 2)
      const y =
        h *
        (0.5 +
          (0.22 * Math.sin(3 * u + t * 3.1) + 0.108 * Math.sin(u * 5.2 + t * 1.8)) * envelope +
          0.09 * (t - 0.5))
      g.lineTo(i, y)
    }
    g.strokeStyle =
      'rgba(255,' +
      Math.floor(85 + j * 1.6) +
      ',60,' +
      (0.08 + 0.42 * Math.sin((Math.PI * j) / 48)) +
      ')'
    g.lineWidth = 0.82
    g.stroke()
  }
}
paint()
window.addEventListener('resize', paint)
$('show').onclick = () => {
  pass.type = pass.type === 'text' ? 'password' : 'text'
  $('show').textContent = pass.type === 'text' ? 'Show' : 'Hide'
}
const enc = new TextEncoder()
async function bytes(file) {
  const r = await fetch('./' + file, { credentials: 'omit', cache: 'no-cache' })
  if (!r.ok) throw Error('Studio files unavailable. Please refresh and try again.')
  return r.arrayBuffer()
}
$('unlock').onsubmit = async (ev) => {
  ev.preventDefault()
  if (!crypto.subtle) {
    message.textContent = 'Please use the secure HTTPS website.'
    return
  }
  button.disabled = true
  button.textContent = 'Unlocking…'
  message.textContent = ''
  let opened = false
  try {
    const master = await crypto.subtle.importKey(
      'raw',
      enc.encode(pass.value.trim()),
      'PBKDF2',
      false,
      ['deriveKey'],
    )
    const file = await bytes('studio.bin')
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: file.slice(0, 16), iterations: 600000, hash: 'SHA-256' },
      master,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt', 'encrypt'],
    )
    const decode = (b, id) =>
      crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc.encode(id) },
        key,
        b.slice(12),
      )
    const state = JSON.parse(new TextDecoder().decode(await decode(file.slice(16), 'studio')))
    opened = true
    pass.value = ''
    button.textContent = 'Opening workspace…'
    const css = document.createElement('style')
    css.textContent = state.css
    document.head.append(css)
    const url = URL.createObjectURL(new Blob([state.js], { type: 'text/javascript' }))
    const app = await import(url)
    URL.revokeObjectURL(url)
    await app.start(
      state.data,
      key,
      async (id, part) => decode(await bytes(part), id),
      (t) => {
        button.textContent = t
      },
    )
    window.removeEventListener('resize', paint)
    $('gate').remove()
    $('gateStyle').remove()
  } catch (e) {
    message.textContent = opened
      ? 'Could not open the studio. ' + e.message
      : e.name === 'OperationError'
        ? 'That password did not unlock the studio. Try again.'
        : e.message
    button.disabled = false
    button.textContent = 'Unlock studio'
    pass.focus()
    pass.select()
  }
}
