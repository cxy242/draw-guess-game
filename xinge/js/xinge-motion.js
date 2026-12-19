'use strict'
// Motion sequences take live DOM nodes, including the actual envelope flaps and the selected book cover.
window.XGMotion = (() => {
  const inside = (el, q) => el.querySelector(q)
  const glide = 'cubic-bezier(.43,.04,.19,1)'
  const pause = (t) => new Promise((done) => setTimeout(done, t))
  const run = (el, frames, ms, easing = glide, delay = 0) =>
    el.animate(frames, { duration: ms, easing, delay, fill: 'both' }).finished
  const clamp = (t) => Math.max(0, Math.min(1, t))
  // An engraved quill. Origin at the split of the brass nib.
  const quill = `<svg class="plume" viewBox="0 -178 144 178" fill="none" stroke-linejoin="round" aria-hidden="true">
    <path fill="#405e63" stroke="#263c46" d="M20-41C29-53 23-70 29-87L34-75L34-95Q42-119 67-137L64-124L73-141Q91-154 132-173C124-162 117-137 106-124L90-113L103-116Q92-99 70-92L81-91Q71-80 48-72L61-75Q37-48 20-41Z"/>
    <path fill="#9cb0a7" d="M20-41C49-95 76-131 132-173C117-151 118-136 106-124L90-113L102-116Q90-100 68-91L81-91Q64-78 47-71L61-75Z"/>
    <g stroke="#e8dab5" stroke-width=".66" opacity=".82">
    ${Array.from({ length: 25 }, (_, i) => {
      const t = i / 24,
        x = 22 + t * 60 + 42 * t * t,
        y = -44 - t * 123,
        k = Math.sin(Math.PI * Math.pow(t, 0.84))
      return `<path d="M${x},${y} q${-10 * k},${-14 * k} ${(-7 + t * 9) * k},${-32 * k} M${x},${y} q${24 * k},${-10 * k} ${30 * k},${-(16 + 7 * Math.sin(i)) * k}"/>`
    }).join('')}
    </g>
    <path stroke="#edd7a0" stroke-width="2.2" d="M10-20Q48-115 127-168"/><path stroke="#715738" d="M9-20Q47-115 127-168"/>
    <path fill="#ca9d56" stroke="#67442b" d="M21-51l7 4-14 29-7-3zM7-21l7 3 1 8L0 0l2-17z"/>
    <path d="M0 0l7-13M10-22l5 2M11-25l5 2M20-45l5 2M19-42l5 2" stroke="#4a3324"/>
    <circle cx="7" cy="-13" r="1.5" fill="#4f402b"/>
  </svg>`
  // A short inscription for each paper design. Sealed letters stay private until opened.
  const poems = [
    [
      '海水退去以后，',
      '滩上留了一只白贝。',
      '我把它贴在耳边，',
      '听见很远的地方，',
      '有人在摇一把旧扇。',
      '若你也听见了，',
      '就知道潮水要来了。',
    ],
    [
      '四月，墙头的花',
      '开到楼上的窗前。',
      '我去剪一枝蔷薇，',
      '衣袖却被钩住，',
      '只好陪它再站一会儿。',
      '寄来这一瓣，',
      '还带着午后的光。',
    ],
    [
      '有两扇小小的窗，',
      '一扇向东，一扇向西。',
      '夜深时，我打开一扇，',
      '星星穿过窗棂，',
      '在书页间落了座。',
      '另一扇留给你，',
      '等你那边也入夜。',
    ],
    [
      '箱子上的行李牌，',
      '还系着去年的棉线。',
      '沿途换过几趟车，',
      '住过几家小旅馆，',
      '有些地名已经模糊。',
      '只有归程那一行，',
      '我写得格外认真。',
    ],
    [
      '午后翻开旧书，',
      '落下一片榆钱。',
      '薄薄的一点绿，',
      '竟把那条小路，',
      '从几年前带了回来。',
      '我把它夹在这里，',
      '翻到春天时再看。',
    ],
    [
      '夜车经过小站，',
      '卖花的人已经回家。',
      '长椅上有一只猫，',
      '枕着最后一点灯光，',
      '睡得很熟。',
      '我放轻了脚步，',
      '也放轻了笔。',
    ],
    [
      '把有月光的那面，',
      '折在纸船的外头。',
      '等风穿过桥洞，',
      '小船就沿着水纹，',
      '去找下游的灯。',
      '若它在窗下靠岸，',
      '请替我收下月亮。',
    ],
  ]
  function scene({
    heading,
    address,
    sender,
    envelope,
    art,
    seal,
    caption,
    button,
    kind,
    accent,
    stamp,
    design,
  }) {
    const poem = poems[design] || poems[0]
    const rows = (from, num) =>
      poem
        .slice(from, from + num)
        .map((s) => `<span class="inkLine">${s}</span>`)
        .join('')

    return `<section class="dispatch" data-phase="writing">
      <div class="inkHead"><i>Correspondance</i><h2>${heading}</h2></div>
      <div class="desk" aria-hidden="true">
        <div class="outgoing released">${envelope}</div>
        <div class="foldSet">
          <div class="pleat start"><div class="recto"><span class="inkName">${address}：</span>${rows(0, 2)}</div>
            <div class="verso paperWrap"><div class="silkBand"></div>${seal}<span class="handle"></span></div></div>
          <div class="pleat middle"><div class="recto">${rows(2, 3)}</div></div>
          <div class="pleat end"><div class="recto">${rows(5, 2)}<span class="inkSign">${sender}</span></div><div class="verso">${art}</div></div>
          ${quill}
        </div>
        <div class="marginalia">${accent}${stamp}</div>
      </div>
      <div class="process" role="status"><strong>${caption}</strong><div class="inkVerse"></div><small>${kind}</small></div>
      <div class="pressButtons">${button}</div>
    </section>`
  }
  function setStage(root, tag, title, verse) {
    if (!root?.isConnected) return
    root.dataset.phase = tag
    inside(root, '.process strong').textContent = title
    const line = inside(root, '.inkVerse')
    line.textContent = verse
    if (!root.closest('.light'))
      line.animate(
        [
          { opacity: 0, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 340 },
      )
  }
  function writing(root, light) {
    const paper = inside(root, '.foldSet'),
      pen = inside(root, '.plume')
    const lines = [...paper.querySelectorAll('.inkLine,.inkSign')]
    const show = (i, t) => (lines[i].style.clipPath = `inset(0 ${(1 - t) * 100}% 0 0)`)
    if (light) {
      lines.forEach((_, i) => show(i, 1))
      return () => {}
    }
    let raf,
      origin = performance.now(),
      last = -1,
      off = false
    // The nib follows the reveal mask. Lift it off the paper before the next line.
    function draw(now) {
      if (off || !root.isConnected) return
      const elapsed = Math.max(0, now - origin)
      const t = elapsed < 3600 ? elapsed / 3600 : elapsed < 5000 ? 1 : ((elapsed - 5000) % 11500) / 9300
      const row = Math.min(lines.length - 1, Math.floor(t * lines.length)),
        f = clamp(t * lines.length - row)
      const part = clamp(f / 0.82)
      if (row !== last) {
        if (last >= 0 && row < last)
          paper.animate([{ transform: 'translateY(-4%) rotate(-2deg)' }, { transform: 'none' }], {
            duration: 380,
            easing: glide,
          })
        lines.forEach((_, i) => show(i, Number(i < row)))
        last = row
      }
      const point = (i, u) => {
        const q = lines[i]
        return [
          q.offsetLeft + u * q.offsetWidth,
          q.offsetTop + q.offsetHeight * 0.59 + q.offsetParent.offsetParent.offsetTop,
        ]
      }
      const pos = point(row, part),
        next = row === lines.length - 1 ? pos : point(row + 1, 0)
      const k = clamp((f - 0.82) / 0.18)
      const x = pos[0] * (1 - k) + next[0] * k,
        y = pos[1] * (1 - k) + next[1] * k
      const lift = Math.sin(Math.PI * k)
      const angle = (row < 1 ? 31 : row < 2 ? 16 : -7) - (18 * x) / paper.offsetWidth
      pen.style.transform = `translate3d(${x}px,${y - 8 * lift + 2 * Math.sin(elapsed * 0.104)}px,0) rotate(${angle + 1.6 * Math.sin(elapsed * 0.061)}deg)`
      show(row, part)
      raf = requestAnimationFrame(draw)
    }
    draw(origin)
    return () => {
      off = true
      cancelAnimationFrame(raf)
      lines.forEach((_, i) => show(i, 1))
    }
  }
  async function bind(root, light) {
    const el = (q) => inside(root, q)
    const stage = (...args) => setStage(root, ...args)
    const packet = el('.foldSet'),
      env = el('.outgoing'),
      spinner = el('.rotor')
    if (!root.isConnected) return
    if (light) {
      stage('sealed', '封缄', '信已写好，正待付邮。')
      return pause(100)
    }
    el('.tucked').replaceChildren()
    stage('folding', '折笺', '纸折三叠，留一句在最里面。')
    await Promise.all([
      run(
        el('.plume'),
        [
          { opacity: 1, translate: '0 0' },
          { opacity: 0, translate: '30% -28%' },
        ],
        260,
      ),
      run(el('.marginalia'), [{ opacity: 1 }, { translate: '-55% 45%', opacity: 0 }], 350),
      run(
        el('.pleat.end'),
        [{ transform: 'rotateX(0)' }, { transform: 'rotateX(180deg)' }],
        494,
        glide,
        83,
      ),
      run(
        el('.pleat.start'),
        [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-180deg)' }],
        520,
        glide,
        340,
      ),
    ])
    if (!root.isConnected) return
    stage('stamping', '缄印', '把未说尽的话，留在印下。')
    await Promise.all([
      run(el('.silkBand'), [{ clipPath: 'inset(0 50%)' }, { clipPath: 'inset(0 0%)' }], 290),
      run(
        el('.handle'),
        [
          { opacity: 0, translate: '20% -130%' },
          { opacity: 1, translate: '0 0', offset: 0.46 },
          { opacity: 1, translate: '0 4%', offset: 0.59 },
          { opacity: 0, translate: '-8% -75%' },
        ],
        570,
        'ease-in-out',
        110,
      ),
      run(
        el('.paperWrap .art'),
        [
          { opacity: 0, scale: 0.44 },
          { opacity: 1, scale: 1.08 },
          { opacity: 1, scale: 1 },
        ],
        270,
        'ease-out',
        345,
      ),
    ])
    if (!root.isConnected) return
    stage('inserting', '入封', '顺着折痕，轻轻收好。')
    await Promise.all([
      run(packet, [{ translate: '0 0' }, { translate: '0 -76%' }], 490),
      run(
        env,
        [
          { opacity: 0, transform: 'translateY(158%)' },
          { opacity: 1, transform: 'translateY(31.64%)' },
        ],
        490,
      ),
    ])
    if (!root.isConnected) return
    // Transfer this exact folded packet behind the die-cut pocket without changing its screen position.
    const tuck = el('.tucked')
    tuck.replaceChildren(packet)
    packet.getAnimations().forEach((a) => a.cancel())
    packet.classList.add('inserted')
    await Promise.all([
      run(tuck, [{ transform: 'translateY(-116%)' }, { transform: 'translateY(0%)' }], 610),
      run(env, [{ transform: 'translateY(31.64%)' }, { transform: 'translateY(0%)' }], 610),
    ])
    if (!root.isConnected) return
    env.classList.remove('released')
    stage('closing', '合封', '待你亲手启开。')
    await pause(950)
    if (!root.isConnected) return
    stage('sealed', '付邮', '山海有程，尺素有期。')
    await run(
      spinner,
      [
        { transform: 'rotateY(180deg)' },
        { transform: 'rotateY(96deg) translateZ(5px)' },
        { transform: 'rotateY(0deg)' },
      ],
      700,
    )
  }
  return { scene, setStage, writing, bind }
})()
