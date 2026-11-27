// Actual open/close page host copied from main.js for isolated UI verification.
window.closePage = function(pageId) {
  var page = document.getElementById(pageId)
  if (page) {
    page.classList.add('is-closing')
    page.style.pointerEvents = 'none'
    page.style.overflow = 'hidden'
    page.style.transform = 'translateY(100%)'
    var done = false
    var cleanup = function() {
      if (done) return
      done = true
      page.removeEventListener('transitionend', cleanup)
      page.remove()
    }
    page.addEventListener('transitionend', cleanup)
    setTimeout(cleanup, 350)
  }
}

// ===== 打开全屏页面 =====
window.openPage = function(pageEl) {
  pageEl.classList.add('is-opening')
  pageEl.style.transform = 'translateY(100%)'
  document.getElementById('app').appendChild(pageEl)
  requestAnimationFrame(function() {
    pageEl.style.transition = 'transform 0.3s var(--ease)'
    pageEl.style.transform = 'translateY(0)'
    var cleanup = function() {
      pageEl.classList.remove('is-opening')
      pageEl.removeEventListener('transitionend', cleanup)
      // 关键: 清除内联 transform，否则 position:fixed 在页面内不生效
      pageEl.style.transform = ''
      pageEl.style.transition = ''
    }
    pageEl.addEventListener('transitionend', cleanup)
    setTimeout(cleanup, 350)
  })
}
