/**
 * dsh-text-color · 浏览器半边（2026-12-20）
 *
 * 独立字体颜色插件：给 DSH 整套界面文字换色 ——
 *   原样 / 自选颜色（色盘 + #RRGGBB + 常用色圆点）/ 自动反色（读 dsh-bg 背景亮暗换黑/白字）
 *   / 彩虹流动 / 极光流动 / 霓虹呼吸；保底：轻阴影 / 描边＋阴影。
 *
 * 入口：设置 → 通用设置 → 「文字颜色（字体 / 动态 / 描边）」一行 → 「设置…」
 * 配置存在宿主数据目录的 config.json（POST /dsh-text-color/state），localStorage 留缓存先画后拉。
 */
window.__ModuleLoader__.load({
  id: 'dsh-text-color',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    const React = require('react')
    let ReactDOM
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = undefined
    }
    const h = React.createElement

    const API = '/dsh-text-color'
    const STYLE_ID = 'dsh-text-color-active-style'
    const BASE_CSS_TAG = 'dsh-text-color/base.css'
    const CACHE_KEY = 'dsh-text-color:state:v1'

    const TEXT_MODES = [
      { id: 'theme', name: '原样' },
      { id: 'solid', name: '自选颜色' },
      { id: 'auto', name: '自动反色' },
      { id: 'rainbow', name: '彩虹流动' },
      { id: 'aurora', name: '极光流动' },
      { id: 'neon', name: '霓虹呼吸' },
    ]
    const TEXT_EDGES = [
      { id: 'off', name: '阴影关' },
      { id: 'soft', name: '轻阴影' },
      { id: 'stroke', name: '描边＋阴影' },
    ]
    const TEXT_TONES = [
      { id: 'soft', name: '柔和（慢、稳，默认）' },
      { id: 'standard', name: '标准（稍快、更亮）' },
    ]
    const TEXT_SWATCHES = ['#ffffff', '#141418', '#ffd166', '#ff9ebc', '#7ee8fa', '#b8f2a6', '#c4b5fd']
    const TEXT_TOKENS = ['primary', 'secondary', 'tertiary', 'quaternary', 'caption', 'dimmed', 'primary-dimmed']
    const 色板 = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

    function normalize(raw) {
      const s = raw && typeof raw === 'object' ? raw : {}
      return {
        textMode: TEXT_MODES.some((m) => m.id === s.textMode) ? s.textMode : 'auto',
        textColor: typeof s.textColor === 'string' && 色板.test(s.textColor) ? s.textColor.toLowerCase() : '#ffffff',
        textEdge: TEXT_EDGES.some((m) => m.id === s.textEdge) ? s.textEdge : 'off',
        flowTone: TEXT_TONES.some((m) => m.id === s.flowTone) ? s.flowTone : 'soft',
      }
    }

    function loadCache() {
      try {
        const raw = localStorage.getItem(CACHE_KEY)
        if (raw) return JSON.parse(raw)
      } catch {}
      return undefined
    }

    let state = normalize(loadCache())
    const listeners = new Set()
    let saveTimer = null

    function emit() {
      for (const l of [...listeners]) {
        try { l() } catch {}
      }
    }
    function subscribe(l) {
      listeners.add(l)
      return () => { listeners.delete(l) }
    }
    function snapshot() { return state }

    function scheduleSave() {
      if (saveTimer !== null) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        saveTimer = null
        api('/state', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(state),
        }).catch(() => {})
      }, 300)
    }

    function setState(next, opts) {
      const prev = state
      state = normalize(next)
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(state)) } catch {}
      paint()
      emit()
      if (!opts || opts.save !== false) {
        scheduleSave()
        const changed = JSON.stringify(prev) !== JSON.stringify(state)
        // 2026-12-24：求 Star 收敛 —— 只在真的换了字色（不是「原样」）之后才提，而且一辈子至多一次
        if (changed && (!opts || opts.user !== false) && state.textMode !== 'theme') maybeStarCard()
      }
    }
    function patch(p) { setState({ ...state, ...p }) }

    async function api(path, init) {
      const r = await fetch(API + path, { credentials: 'same-origin', ...(init || {}) })
      const p = await r.json().catch(() => undefined)
      if (!r.ok || !p || p.ok !== true) throw new Error((p && p.error) || ('http ' + r.status))
      return p
    }

    /* ── 颜色 / 亮度工具 ─────────────────────────────────────────────── */

    function toHex6(v) {
      let c = String(v || '').replace('#', '')
      if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]
      if (c.length === 4) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]
      if (c.length === 8) c = c.slice(0, 6)
      if (!/^[0-9a-fA-F]{6}$/.test(c)) return '#888888'
      return '#' + c.toLowerCase()
    }

    function 线性化(v) {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    }
    function 线性亮度(r, g, b) {
      return 0.2126 * 线性化(r) + 0.7152 * 线性化(g) + 0.0722 * 线性化(b)
    }
    function hex亮度(hex) {
      const c = toHex6(hex).slice(1)
      const n = parseInt(c, 16)
      return 线性亮度((n >> 16) & 255, (n >> 8) & 255, n & 255)
    }

    function 解析颜色(str) {
      const m = /rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)(?:[,\s/]+([0-9.]+))?\s*\)/i.exec(String(str || ''))
      if (!m) return null
      const a = m[4] === undefined ? 1 : Number(m[4])
      return [Number(m[1]), Number(m[2]), Number(m[3]), Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1]
    }

    function 画布平均亮度(src) {
      try {
        const cw = src.naturalWidth || src.videoWidth || 0
        const ch = src.naturalHeight || src.videoHeight || 0
        if (!cw || !ch) return null
        const cv = document.createElement('canvas')
        cv.width = 32; cv.height = 32
        const ctx = cv.getContext('2d', { willReadFrequently: true })
        if (!ctx) return null
        ctx.drawImage(src, 0, 0, 32, 32)
        const d = ctx.getImageData(0, 0, 32, 32).data
        let sum = 0, cnt = 0
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3] / 255
          if (a <= 0.02) continue
          sum += 线性亮度(d[i], d[i + 1], d[i + 2]) * a
          cnt += a
        }
        return cnt > 0 ? sum / cnt : null
      } catch { return null }
    }

    function 渐变背景亮度(el) {
      let bg = ''
      try { bg = getComputedStyle(el).backgroundImage || '' } catch {}
      const m = bg.match(/rgba?\([^)]+\)/g)
      if (!m || m.length === 0) return null
      let sum = 0, cnt = 0
      for (const s of m) {
        const c = 解析颜色(s)
        if (!c) continue
        sum += 线性亮度(c[0], c[1], c[2]) * c[3]
        cnt += c[3]
      }
      return cnt > 0 ? sum / cnt : null
    }

    // 有 dsh-bg 背景层就按它的图 / 视频 / 渐变算；没有就按 DSH 当前深浅主题算
    function 当前背景亮度() {
      const layer = document.getElementById('dsh-bg-layer')
      if (layer) {
        let st
        try { st = getComputedStyle(layer) } catch {}
        if (st && st.display !== 'none' && st.visibility !== 'hidden') {
          const img = layer.querySelector('.dshbg-img')
          const vid = layer.querySelector('.dshbg-vid')
          const grad = layer.querySelector('.dshbg-grad')
          const scrim = layer.querySelector('.dshbg-scrim')
          const 可见 = (el) => {
            if (!el) return false
            try {
              const cs = getComputedStyle(el)
              return cs.display !== 'none' && cs.visibility !== 'hidden'
            } catch { return false }
          }
          let raw = null
          if (可见(img) && img.complete && img.naturalWidth) raw = 画布平均亮度(img)
          else if (可见(vid) && vid.readyState >= 2 && vid.videoWidth) raw = 画布平均亮度(vid)
          else if (可见(grad)) raw = 渐变背景亮度(grad)
          if (raw !== null) {
            const op = Number(st.opacity)
            const opv = Number.isFinite(op) ? Math.max(0, Math.min(1, op)) : 1
            let sc = 0
            if (scrim) {
              const c = 解析颜色(getComputedStyle(scrim).backgroundColor)
              if (c) sc = c[3]
            }
            let L = raw * opv + 0.003 * (1 - opv)
            L = L * (1 - sc) + 0.002 * sc
            return L
          }
        }
      }
      const body = document.body
      const 深色 = !body || body.hasAttribute('data-ds-dark-theme') || !body.hasAttribute('data-ds-light-theme')
      return 深色 ? 0.02 : 0.85
    }

    // 自动反色：把当前背景亮暗写到 body 的 data 属性供 CSS 用（0.18 ≈ 黑白字对比度打平点）
    function 更新自动字色() {
      if (typeof document === 'undefined' || !document.body) return
      if (state.textMode !== 'auto') {
        delete document.body.dataset.dshTextAuto
        return
      }
      const L = 当前背景亮度()
      document.body.dataset.dshTextAuto = L >= 0.18 ? 'dark' : 'light'
    }

    /* ── 生成样式 ─────────────────────────────────────────────────────── */

    function buildCss(st) {
      const css = []
      const 字模式 = st.textMode || 'auto'
      const 档 = st.flowTone === 'standard' ? 'standard' : 'soft'
      /* 2026-12-22 04:40：动态字色降速 + 收窄明暗/饱和摆幅（同亮度带内流动），默认带柔光/细描边保底 */
      const 动态 = {
        soft: {
          rainbow: { name: 'dshtxTextRainbow', anim: 'dshtxTextRainbow 18s linear infinite', stops: '0%{--dshtx-flow-color:#ffb3c1}14%{--dshtx-flow-color:#ffd0a6}28%{--dshtx-flow-color:#ffedb3}42%{--dshtx-flow-color:#b9e8c4}56%{--dshtx-flow-color:#a8e6ef}70%{--dshtx-flow-color:#b3d4fa}84%{--dshtx-flow-color:#cdbdf7}100%{--dshtx-flow-color:#ffb3c1}' },
          aurora: { name: 'dshtxTextAurora', anim: 'dshtxTextAurora 22s linear infinite', stops: '0%{--dshtx-flow-color:#a8e4f0}20%{--dshtx-flow-color:#bdeee2}40%{--dshtx-flow-color:#f5e0ba}60%{--dshtx-flow-color:#f4c3c3}80%{--dshtx-flow-color:#c9bef5}100%{--dshtx-flow-color:#a8e4f0}' },
          neon: { name: 'dshtxTextNeon', anim: 'dshtxTextNeon 11s ease-in-out infinite', stops: '0%{--dshtx-flow-color:#f7b3c9}25%{--dshtx-flow-color:#c9bdf5}50%{--dshtx-flow-color:#a8e4f2}75%{--dshtx-flow-color:#c9bdf5}100%{--dshtx-flow-color:#f7b3c9}' },
        },
        standard: {
          rainbow: { name: 'dshtxTextRainbow', anim: 'dshtxTextRainbow 12s linear infinite', stops: '0%{--dshtx-flow-color:#ff8fa8}14%{--dshtx-flow-color:#ffc078}28%{--dshtx-flow-color:#ffe27a}42%{--dshtx-flow-color:#99e2a8}56%{--dshtx-flow-color:#7fdcf0}70%{--dshtx-flow-color:#8fc0ff}84%{--dshtx-flow-color:#b79cff}100%{--dshtx-flow-color:#ff8fa8}' },
          aurora: { name: 'dshtxTextAurora', anim: 'dshtxTextAurora 14s linear infinite', stops: '0%{--dshtx-flow-color:#7bdff2}20%{--dshtx-flow-color:#b8f2e6}40%{--dshtx-flow-color:#ffd6a5}60%{--dshtx-flow-color:#ffadad}80%{--dshtx-flow-color:#bdb2ff}100%{--dshtx-flow-color:#7bdff2}' },
          neon: { name: 'dshtxTextNeon', anim: 'dshtxTextNeon 7s ease-in-out infinite', stops: '0%{--dshtx-flow-color:#ff9ebc}25%{--dshtx-flow-color:#c4b5fd}50%{--dshtx-flow-color:#7ee8fa}75%{--dshtx-flow-color:#c4b5fd}100%{--dshtx-flow-color:#ff9ebc}' },
        },
      }
      const 动态项 = 动态[档] || 动态.soft
      const 是动态 = !!动态项[字模式]

      if (字模式 === 'solid') {
        const tc = st.textColor || '#ffffff'
        css.push('html body,html body[data-ds-dark-theme]{' + TEXT_TOKENS.map((k) => '--dsw-alias-label-' + k + ':' + tc + ';').join('') + '}')
      } else if (动态项[字模式]) {
        const d = 动态项[字模式]
        css.push('@property --dshtx-flow-color{syntax:"<color>";inherits:true;initial-value:#ffffff}')
        css.push('@keyframes ' + d.name + '{' + d.stops + '}')
        // 2026-12-23 22:2x：动态字色只在可见的 .dshtx-live-flow 上生效；body 不再挂全量 alias 覆盖，
        // 其余字（老消息/侧栏/输入框）回到 DSH 主题原色，灰阶分级保留。
        // 2026-12-23 22:3x 他看见主界面字全黑了：非动态节点回退到暖白/浅米灰阶（黑描边还留着），不回到 DSH 主题的黑字
        var __静态底 = { primary: '#fff6ea', secondary: '#ffeadb', tertiary: '#f5ddcf', quaternary: '#eedbd0', caption: '#f2decf', dimmed: '#e6d4ca', 'primary-dimmed': '#f2e1d5' }
        css.push('html body,html body[data-ds-dark-theme]{' + TEXT_TOKENS.map((k) => '--dsw-alias-label-' + k + ':' + (__静态底[k] || '#fff6ea') + ';').join('') + '}')
        css.push('html body [data-shortcut-modal="settings"]{--dsw-alias-label-primary:#0f1115!important;--dsw-alias-label-secondary:#61666b!important;--dsw-alias-label-tertiary:#8a8f98!important}')
        css.push('html body .dshtx-live-flow{animation:' + d.anim + '!important}')
        css.push('html body .dshtx-live-flow{' + TEXT_TOKENS.map((k) => '--dsw-alias-label-' + k + ':var(--dshtx-flow-color);').join('') + '}')
      } else if (字模式 === 'auto') {
        const 黑字 = TEXT_TOKENS.map((k) => '--dsw-alias-label-' + k + ':#141418;').join('')
        const 白字 = TEXT_TOKENS.map((k) => '--dsw-alias-label-' + k + ':#ffffff;').join('')
        css.push('html body[data-dsh-text-auto="dark"]{' + 黑字 + '}')
        css.push('html body[data-dsh-text-auto="light"]{' + 白字 + '}')
      }

      const 影 = {
        黑轻: '0 1px 2px rgba(0,0,0,.88),0 0 6px rgba(0,0,0,.55)',
        白轻: '0 1px 2px rgba(255,255,255,.9),0 0 5px rgba(255,255,255,.55)',
        黑描: '-1px -1px 0 rgba(0,0,0,.9),1px -1px 0 rgba(0,0,0,.9),-1px 1px 0 rgba(0,0,0,.9),1px 1px 0 rgba(0,0,0,.9),0 0 5px rgba(0,0,0,.65)',
        白描: '-1px -1px 0 rgba(255,255,255,.92),1px -1px 0 rgba(255,255,255,.92),-1px 1px 0 rgba(255,255,255,.92),1px 1px 0 rgba(255,255,255,.92),0 0 5px rgba(255,255,255,.7)',
        黑柔: '0 1px 2px rgba(4,6,12,.94),0 -1px 1px rgba(4,6,12,.76),1px 0 1px rgba(4,6,12,.82),-1px 0 1px rgba(4,6,12,.82),0 0 7px rgba(4,6,12,.58)',
        黑强描: '-1px -1px 0 rgba(4,6,12,.97),1px -1px 0 rgba(4,6,12,.97),-1px 1px 0 rgba(4,6,12,.97),1px 1px 0 rgba(4,6,12,.97),0 1px 2px rgba(0,0,0,.96),0 0 8px rgba(0,0,0,.8)',
      }
      const 字暗 = 字模式 === 'solid' ? hex亮度(st.textColor || '#ffffff') < 0.32 : false
      if (字模式 === 'auto') {
        const 暗字影 = st.textEdge === 'stroke' ? 影.白描 : 影.白轻
        const 亮字影 = st.textEdge === 'stroke' ? 影.黑描 : 影.黑轻
        css.push('html body[data-dsh-text-auto="dark"]{text-shadow:' + 暗字影 + '!important}')
        css.push('html body[data-dsh-text-auto="light"]{text-shadow:' + 亮字影 + '!important}')
      } else if (是动态) {
        /* 2026-12-23 22:3x：描边只给被染的 .dshtx-live-flow（text-shadow 会继承到它的子元素），不再给 html body 全量挂 */
        css.push('html body .dshtx-live-flow{text-shadow:' + (st.textEdge === 'stroke' ? 影.黑强描 : 影.黑柔) + '!important}')
      } else if (st.textEdge === 'soft') {
        css.push('html body,html body[data-ds-dark-theme]{text-shadow:' + (字暗 ? 影.白轻 : 影.黑轻) + '!important}')
      } else if (st.textEdge === 'stroke') {
        css.push('html body,html body[data-ds-dark-theme]{text-shadow:' + (字暗 ? 影.白描 : 影.黑描) + '!important}')
      }
      if (css.length > 0) {
        /* 2026-12-20：DSH 设置页保持默认可读配色，不受所选字体颜色 / 动态 / 描边影响 */
        css.push('html body:not([data-ds-dark-theme]) [data-shortcut-modal="settings"]{--dsw-alias-label-primary:#0f1115!important;--dsw-alias-label-secondary:#61666b!important;--dsw-alias-label-tertiary:#8a8f98!important;--dsw-alias-label-quaternary:#a0a5ad!important;--dsw-alias-label-caption:#8a8f98!important;--dsw-alias-label-dimmed:#a0a5ad!important;--dsw-alias-label-primary-dimmed:#61666b!important;text-shadow:none!important}')
        css.push('html body[data-ds-dark-theme] [data-shortcut-modal="settings"]{--dsw-alias-label-primary:#e8e8ee!important;--dsw-alias-label-secondary:#b8bdc7!important;--dsw-alias-label-tertiary:#9aa0aa!important;--dsw-alias-label-quaternary:#8a90a0!important;--dsw-alias-label-caption:#9aa0aa!important;--dsw-alias-label-dimmed:#8a90a0!important;--dsw-alias-label-primary-dimmed:#b8bdc7!important;text-shadow:none!important}')
        css.push('html body [data-shortcut-modal="settings"] *{text-shadow:none!important}')
      }
      return css.join('\n')
    }

    /* 2026-12-23 性能 v2：彩虹只染「当前视口里看得见」的聊天流节点——滚动到哪染哪；
       折叠/隐藏/离屏的不染。IntersectionObserver 盯住所有候选，进出视口自动加/摘类。 */
    const LIVE_SEL = '[data-chat-turn]:not([data-step-process]):not([data-turn-process-hidden]):not([hidden]):not([hidden] *)'
    let __liveObs = null
    let __liveSeen = new Set()
    let __liveHit = new Set()
    const __LIVE_VISIBLE_MAX = 3
    function __applyLiveHits() {
      try {
        const arr = Array.from(__liveHit).filter((el) => el.isConnected)
        arr.sort((a, b) => ((a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1))
        const keep = new Set(arr.slice(-__LIVE_VISIBLE_MAX))
        for (const el of document.querySelectorAll('.dshtx-live-flow')) {
          if (!keep.has(el)) el.classList.remove('dshtx-live-flow')
        }
        for (const el of keep) el.classList.add('dshtx-live-flow')
      } catch {}
    }
    function liveObserver() {
      if (__liveObs) return __liveObs
      // 热重载：window 上还挂着上一份实例的观察者就先 disconnect，别让旧的接着盯旧节点
      try { if (typeof window !== 'undefined' && window.__dshtxLiveIO) window.__dshtxLiveIO.disconnect() } catch {}
      __liveObs = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) __liveHit.add(e.target)
          else __liveHit.delete(e.target)
        }
        __applyLiveHits()
      })
      try { if (typeof window !== 'undefined') window.__dshtxLiveIO = __liveObs } catch {}
      return __liveObs
    }
    function syncLiveFlow() {
      if (typeof document === 'undefined') return
      try {
        const on = ['rainbow', 'aurora', 'neon'].includes(state.textMode)
        const obs = liveObserver()
        // 嵌套去重：ChatGroupSeat 和 flowItem 都可能带 data-chat-turn，只认最内层那个（自身不含 [data-chat-turn] 后代）
        const nodes = on
          ? Array.from(document.querySelectorAll(LIVE_SEL)).filter((el) => el.querySelector('[data-chat-turn]') === null)
          : []
        const keep = new Set(nodes)
        for (const el of __liveSeen) {
          if (!keep.has(el)) { obs.unobserve(el); __liveHit.delete(el) }
        }
        for (const el of nodes) {
          if (!__liveSeen.has(el)) obs.observe(el)
        }
        __liveSeen = keep
        // 不在候选里的（含热重载前旧实例留下的 .dshtx-live-flow）一律摘掉
        for (const el of document.querySelectorAll('.dshtx-live-flow')) {
          if (!keep.has(el)) el.classList.remove('dshtx-live-flow')
        }
      } catch {}
    }
    function paint() {
      if (typeof document === 'undefined') return
      let style = document.getElementById(STYLE_ID)
      const css = buildCss(state)
      if (css === '') {
        if (style) style.textContent = ''
      } else {
        if (!style) {
          style = document.createElement('style')
          style.id = STYLE_ID
          style.dataset.plugin = 'dsh-text-color'
          document.head.appendChild(style)
        }
        style.textContent = css
      }
      更新自动字色()
      syncLiveFlow()
    }

    /* ── 样式 ───────────────────────────────────────────────────────── */

    const BASE_CSS = [
      '.dshtx_row{border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(128,128,140,.25));display:flex;flex-direction:column;gap:8px;padding:16px 0}',
      '.dshtx_head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '.dshtx_headText{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.dshtx_title{color:var(--dsw-alias-label-primary,#e8e8ee);font-size:14px;font-weight:400;line-height:22px}',
      '.dshtx_sub{color:var(--dsw-alias-label-tertiary,#9aa0aa);font-size:12px;line-height:18px}',
      '.dshtx_btn{background:rgba(128,128,140,.18);height:32px;padding:0 12px;border:none;border-radius:var(--dsw-radius-md,8px);color:var(--dsw-alias-label-primary,#e8e8ee);cursor:pointer;font:inherit;font-size:13px;line-height:1;white-space:nowrap}',
      '.dshtx_btn:hover:not(:disabled){background:rgba(128,128,140,.3)}',
      '.dshtx_btn[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(128,128,140,.34));color:#ffd1dc}',
      '.dshtx_overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,6,12,.82);backdrop-filter:blur(6px);--dsw-alias-label-primary:#e8e8ee;--dsw-alias-label-secondary:#b8bdc7;--dsw-alias-label-tertiary:#9aa0aa;--dsw-alias-label-caption:#9aa0aa}',
      '.dshtx_overlay,.dshtx_overlay *{text-shadow:none!important}',
      '.dshtx_dialog{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(88vh,720px);display:flex;flex-direction:column;border-radius:16px;border:.5px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:#1c1f26;color:#e8e8ee;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden}',
      '.dshtx_dhead{display:flex;align-items:center;gap:8px;padding:14px 16px 8px}',
      '.dshtx_dtitle{font-size:15px;font-weight:600;line-height:22px;margin-right:auto}',
      '.dshtx_dbody{flex:1 1 auto;overflow-y:auto;padding:4px 16px 12px;display:flex;flex-direction:column;gap:16px}',
      '.dshtx_dfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px 14px;border-top:.5px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1))}',
      '.dshtx_sec{display:flex;flex-direction:column;gap:8px}',
      '.dshtx_seclabel{font-size:12px;color:var(--dsw-alias-label-tertiary,#9aa0aa)}',
      '.dshtx_seg{display:inline-flex;align-self:flex-start;gap:4px;padding:3px;border-radius:10px;background:rgba(128,128,140,.16);flex-wrap:wrap}',
      '.dshtx_colors{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-secondary,#b8bdc7)}',
      '.dshtx_color{width:34px;height:26px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.2));background:transparent;padding:0;cursor:pointer}',
      '.dshtx_hex{width:92px;height:26px;padding:0 8px;border-radius:6px;border:.5px solid var(--dsw-alias-border-l2,rgba(255,255,255,.2));background:rgba(128,128,140,.14);color:var(--dsw-alias-label-primary,#e8e8ee);font:inherit;font-size:12px;font-family:ui-monospace,Consolas,monospace}',
      '.dshtx_swatch{width:24px;height:24px;border-radius:50%;border:2px solid rgba(255,255,255,.28);cursor:pointer;padding:0}',
      '.dshtx_swatch[aria-pressed="true"]{border-color:#ff9ebc;box-shadow:0 0 0 2px rgba(255,158,188,.3)}',
      '.dshtx_chips{display:flex;gap:6px;flex-wrap:wrap}',
      '.dshtx_chip{height:26px;padding:0 8px;border-radius:7px;border:.5px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:transparent;color:var(--dsw-alias-label-secondary,#b8bdc7);cursor:pointer;font:inherit;font-size:11px;white-space:nowrap}',
      '.dshtx_chip[aria-pressed="true"]{border-color:#ff9ebc;color:#ffd1dc}',
      '.dshtx_note{font-size:12px;color:var(--dsw-alias-label-tertiary,#9aa0aa);line-height:18px}',
      '.dshtx_ok{color:var(--dsw-alias-state-success-primary,#79d99a);font-size:12px}',
      '.dshtx_err{color:var(--dsw-alias-state-error-primary,#ff7c7c);font-size:12px}',
    ].join('\n')

    function installBaseCss() {
      if (typeof document === 'undefined') return
      if (document.querySelector('style[data-plugin-css=' + JSON.stringify(BASE_CSS_TAG) + ']') !== null) return
      const s = document.createElement('style')
      s.dataset.plugin = 'dsh-text-color'
      s.dataset.pluginCss = BASE_CSS_TAG
      s.textContent = BASE_CSS
      document.head.appendChild(s)
    }

    /* ── 小彩蛋（2026-12-24）──────────────────────────────────────────────
      · 打开文字颜色设置时，同一天最多中一次（1/4 概率）冒一句小话
      · 不弹窗、不发声、不挡输入；点「不再显示」写 localStorage（几个插件共用），以后不再出现
   ────────────────────────────────────────────────────────────────── */
    const EGG_KEY = 'dsh-egg:v1:dsh-text-color'
    const EGG_OFF_KEY = 'dsh-egg:v1:off'
    const EGG_LINES = ['字有点花了？那是彩虹在偷偷撒糖 ✨']
    function eggToday() {
      const d = new Date()
      return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
    }
    function eggRoll() {
      try {
        if (localStorage.getItem(EGG_OFF_KEY)) return ''
        if (localStorage.getItem(EGG_KEY) === eggToday()) return ''
        if (Math.random() >= 0.25) return ''
        localStorage.setItem(EGG_KEY, eggToday())
        return EGG_LINES[Math.floor(Math.random() * EGG_LINES.length)]
      } catch { return '' }
    }
    function eggOff() {
      try { localStorage.setItem(EGG_OFF_KEY, '1') } catch {}
    }

    /* ── UI ─────────────────────────────────────────────────────────── */

    function summary(st) {
      const 名 = { theme: '原样', solid: '自选 ' + String(st.textColor || '#ffffff').toUpperCase(), auto: '自动反色', rainbow: '彩虹流动', aurora: '极光流动', neon: '霓虹呼吸' }[st.textMode] || '自动反色'
      const 动态 = ['rainbow', 'aurora', 'neon'].includes(st.textMode)
      const 边 = 动态 ? ' · ' + (st.flowTone === 'standard' ? '标准' : '柔和') + (st.textEdge === 'stroke' ? ' · 强描边' : ' · 柔光保底') : ({ off: '', soft: ' · 轻阴影', stroke: ' · 描边＋阴影' }[st.textEdge] || '')
      return '当前：' + 名 + 边
    }

    function portal(el) {
      if (!el) return null
      if (ReactDOM && typeof ReactDOM.createPortal === 'function') return ReactDOM.createPortal(el, document.body)
      return el
    }

    function TxDialog(props) {
      const st = React.useSyncExternalStore(subscribe, snapshot, snapshot)
      const [msg, setMsg] = React.useState(null)
      const [hexDraft, setHexDraft] = React.useState(st.textColor || '#ffffff')
      const [egg, setEgg] = React.useState('')
      React.useEffect(() => { setHexDraft(st.textColor || '#ffffff') }, [st.textColor])
      React.useEffect(() => { setEgg(eggRoll()) }, [])
      React.useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') props.onClose() }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [props.onClose])

      const applyHex = () => {
        let v = String(hexDraft || '').trim()
        if (v && !v.startsWith('#')) v = '#' + v
        if (/^#[0-9a-fA-F]{3}$/.test(v)) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]
        if (/^#[0-9a-fA-F]{6}$/.test(v)) {
          patch({ textColor: v.toLowerCase(), textMode: 'solid' })
          setMsg(null)
        } else {
          setHexDraft(st.textColor || '#ffffff')
          setMsg({ ok: false, text: '颜色要写成 #RRGGBB 这种（比如 #ffd166）' })
        }
      }

      const pickMode = (id) => {
        patch({ textMode: id })
        if (id === 'auto') {
          const v = document.body && document.body.dataset.dshTextAuto
          setMsg({ ok: true, text: '自动反色：按现在的背景用' + (v === 'dark' ? '黑字' : '白字') + '（换背景或调浓淡、暗幕后会自动重算）' })
        } else if (id === 'theme' || id === 'solid') {
          setMsg(null)
        }
      }

      const isDynamic = st.textMode === 'rainbow' || st.textMode === 'aurora' || st.textMode === 'neon'
      const dialog = h('div', {
        className: 'dshtx_overlay',
        onPointerDown: (e) => { if (e.target === e.currentTarget) props.onClose() },
      },
      h('div', { className: 'dshtx_dialog', role: 'dialog', 'aria-label': '文字颜色设置' },
        h('div', { className: 'dshtx_dhead' },
          h('span', { className: 'dshtx_dtitle' }, '文字颜色设置'),
          h('button', { type: 'button', className: 'dshtx_btn', title: '关闭', onClick: props.onClose }, '✕')),
        h('div', { className: 'dshtx_dbody' },
          h('div', { className: 'dshtx_sec' },
            h('div', { className: 'dshtx_seclabel' }, '字体颜色模式（整套界面文字一起变）'),
            h('div', { className: 'dshtx_seg', role: 'group', 'aria-label': '文字颜色模式' },
              TEXT_MODES.map((m) => h('button', {
                key: m.id,
                type: 'button',
                className: 'dshtx_btn',
                'aria-pressed': st.textMode === m.id ? 'true' : 'false',
                onClick: () => pickMode(m.id),
              }, m.name)))),
          st.textMode === 'solid' ? h('div', { className: 'dshtx_colors' },
            h('span', null, '色盘：'),
            h('input', {
              className: 'dshtx_color', type: 'color', title: '自选字体颜色',
              value: toHex6(st.textColor), onChange: (e) => patch({ textColor: e.target.value.toLowerCase() }),
            }),
            h('span', null, '十六进制：'),
            h('input', {
              className: 'dshtx_hex', type: 'text', value: hexDraft, maxLength: 7, placeholder: '#ffffff',
              spellCheck: false, 'aria-label': '字体颜色十六进制',
              onChange: (e) => setHexDraft(e.target.value),
              onBlur: applyHex,
              onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); applyHex() } },
            }),
            h('button', { type: 'button', className: 'dshtx_btn', onClick: applyHex }, '用这个色'),
            h('div', { className: 'dshtx_chips' },
              TEXT_SWATCHES.map((c) => h('button', {
                key: c, type: 'button', className: 'dshtx_swatch', title: c, 'aria-label': '用 ' + c,
                style: { background: c },
                'aria-pressed': toHex6(st.textColor) === c ? 'true' : 'false',
                onClick: () => patch({ textColor: c }),
              })))) : null,
          st.textMode === 'auto'
            ? h('div', { className: 'dshtx_note' }, '自动反色：读取 dsh-bg 背景的亮暗（图片 / 视频 / 渐变，连同浓淡与暗幕），亮背景换黑字、暗背景换白字，并自带一圈反色柔光（黑字白晕、白字黑晕）；没装背景插件就按 DSH 当前深浅主题决定。每 2 秒自动重算。')
            : (st.textMode === 'rainbow' || st.textMode === 'aurora' || st.textMode === 'neon')
              ? h('div', { className: 'dshtx_note' }, '动态字色：整套界面的文字一起缓慢流动变色（柔和档：彩虹 18 秒一轮 / 极光 22 秒 / 霓虹呼吸 11 秒；已收窄明暗摆幅并默认带黑柔光描边，比旧版稳、不晃眼）。想稍快更亮可切「标准」；要更硬朗的黑边就选下面「描边＋阴影」。')
              : null,
          (st.textMode === 'rainbow' || st.textMode === 'aurora' || st.textMode === 'neon')
            ? h('div', { className: 'dshtx_colors' },
              h('span', null, '流动档位：'),
              h('div', { className: 'dshtx_chips' },
                TEXT_TONES.map((e) => h('button', {
                  key: e.id, type: 'button', className: 'dshtx_chip',
                  'aria-pressed': (st.flowTone || 'soft') === e.id ? 'true' : 'false',
                  onClick: () => patch({ flowTone: e.id }),
                }, e.name))))
            : null,
          h('div', { className: 'dshtx_colors' },
            h('span', null, '保底：'),
            h('div', { className: 'dshtx_chips' },
              TEXT_EDGES.map((e) => h('button', {
                key: e.id, type: 'button', className: 'dshtx_chip',
                'aria-pressed': st.textEdge === e.id ? 'true' : 'false',
                onClick: () => patch({ textEdge: e.id }),
              }, (e.id === 'off' && isDynamic) ? '自动柔光（动态默认）' : e.name)))),
          h('div', { className: 'dshtx_note' }, '「自选颜色」点色盘或输 #RRGGBB 都行，也能点下面圆点换色；「动态」会一直慢慢变；「保底」给文字加深色阴影或描边，亮字配黑边、暗字配白边，亮背景上也认得出。'),
          msg ? h('div', { className: msg.ok ? 'dshtx_ok' : 'dshtx_err' }, msg.text) : null,
          egg ? h('div', { className: 'dshtx_note', style: { marginTop: '4px' } },
            egg,
            h('button', {
              type: 'button',
              onClick: () => { eggOff(); setEgg('') },
              style: { marginLeft: '8px', background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', textDecoration: 'underline', cursor: 'pointer', opacity: 0.7 },
            }, '不再显示')) : null),
        h('div', { className: 'dshtx_dfoot' },
          h('span', { className: 'dshtx_note' }, '改完立刻生效，自动保存，不用重启 DSH'),
          h('button', { type: 'button', className: 'dshtx_btn', onClick: props.onClose }, '好了'))))
      return portal(dialog)
    }

    function 试开外观小窗() {
      try {
        if (typeof window === 'undefined' || typeof CustomEvent !== 'function') return false
        const ev = new CustomEvent('dsh-appearance-window:open', { detail: { focus: 'text' }, cancelable: true })
        window.dispatchEvent(ev)
        return ev.defaultPrevented === true
      } catch { return false }
    }

    function TxRow() {
      const st = React.useSyncExternalStore(subscribe, snapshot, snapshot)
      const [open, setOpen] = React.useState(false)
      const close = React.useCallback(() => setOpen(false), [])
      return h('div', { className: 'dshtx_row' },
        h('div', { className: 'dshtx_head' },
          h('div', { className: 'dshtx_headText' },
            h('div', { className: 'dshtx_title' }, '文字颜色（字体 / 动态 / 描边）'),
            h('div', { className: 'dshtx_sub' }, summary(st))),
          h('button', { type: 'button', className: 'dshtx_btn', onClick: () => { if (!试开外观小窗()) setOpen(true) } }, '设置…')),
        open ? h(TxDialog, { onClose: close }) : null)
    }

    /* ── 接入 ───────────────────────────────────────────────────────── */

/* ── 求 Star 小弹窗（2026-12-20）────────────────────────────────────
       · 第一次成功用后弹一次整张仓鼠底图卡片（无实底，淡暗渐变 + 描边阴影保字清楚）
       · 按钮：去 Star / 知道了，不再提醒 / ×；点任一后写入 localStorage，以后不再弹
       · 多个插件同时触发时用 window.__dshStarCards 排队，避免两张卡片叠在一起
    ─────────────────────────────────────────────────────────────────── */
    const STAR_ID = 'dsh-text-color'
    const STAR_REPO = 'https://github.com/linstarrain/dsh-text-color'
    const STAR_KEY = 'dsh-star-prompt:v1:' + STAR_ID
    const STAR_SHARED_KEY = 'dsh-star-prompt:v1:shared'
    const STAR_GRACE_MS = 2500
    const STAR_START_AT = Date.now()
    let starShownThisSession = false

    function starAlreadyDone() {
      try {
        if (localStorage.getItem(STAR_KEY) || localStorage.getItem(STAR_SHARED_KEY)) return true
        // 兼容旧版：三个插件任意一个点过「不再提醒 / × / 去 Star」后，全部共用同一份不再提醒状态
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i)
          if (k && k.indexOf('dsh-star-prompt:v1:') === 0 && k !== STAR_SHARED_KEY && localStorage.getItem(k)) {
            try { localStorage.setItem(STAR_SHARED_KEY, localStorage.getItem(k)) } catch {}
            return true
          }
        }
        return false
      } catch { return false }
    }
    // 2026-12-24：卡片一亮就算「已经提过」，刷新 / 重启也不会再弹（点过按钮再覆写成 done）
    function starMarkShown() {
      try { if (!localStorage.getItem(STAR_KEY)) localStorage.setItem(STAR_KEY, JSON.stringify({ shown: true, at: new Date().toISOString() })) } catch {}
    }
    function starMarkDone(choice) {
      const data = JSON.stringify({ done: true, choice: choice, at: new Date().toISOString() })
      try {
        localStorage.setItem(STAR_KEY, data)
        localStorage.setItem(STAR_SHARED_KEY, data)
        window.dispatchEvent(new CustomEvent('dsh-star-prompt-done', { detail: { id: STAR_ID, choice: choice } }))
      } catch {}
      if (STAR_ID === 'dsh-sticker') {
        try { postJSON('/star', { action: choice === 'star' ? 'star' : 'dismiss' }) } catch {}
      }
    }
    function installStarCss() {
      if (typeof document === 'undefined') return
      if (!document.getElementById('dsh-star-prompt-style')) {
        const s = document.createElement('style')
        s.id = 'dsh-star-prompt-style'
        s.dataset.plugin = 'dsh-star-prompt'
        s.textContent = [
          '.dshStar_card{position:fixed!important;right:22px!important;bottom:96px!important;z-index:2147483647!important;box-sizing:border-box!important;width:400px!important;max-width:calc(100vw - 28px)!important;aspect-ratio:1440 / 1066!important;max-height:calc(100vh - 116px)!important;padding:16px!important;border-radius:16px!important;background:transparent!important;background-color:transparent!important;display:flex!important;flex-direction:column!important;justify-content:flex-end!important;overflow:hidden!important;color:#ffffff!important;border:1px solid rgba(255,255,255,.5)!important;box-shadow:0 14px 38px rgba(0,0,0,.42)!important;backdrop-filter:none!important;opacity:1!important;filter:none!important;text-shadow:none!important;font-family:inherit!important;font-size:14px!important;line-height:1.5!important;text-align:left!important;pointer-events:auto!important;visibility:visible!important;transform:none!important;}',
          '.dshStar_card *{box-sizing:border-box!important;text-shadow:none!important;font-family:inherit!important;}',
          '.dshStar_top{display:flex;align-items:flex-start;gap:8px;margin-bottom:4px;}',
          '.dshStar_title{margin:0;flex:1;color:#ffffff!important;font-size:15px!important;font-weight:800!important;line-height:1.45!important;letter-spacing:.1px;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 5px rgba(0,0,0,.9),0 0 12px rgba(0,0,0,.7)!important;-webkit-text-stroke:.25px rgba(0,0,0,.35);paint-order:stroke fill;}',
          '.dshStar_x{flex:0 0 auto;width:25px!important;height:25px!important;margin:-2px -3px 0 0!important;padding:0!important;border:1px solid rgba(255,255,255,.65)!important;border-radius:8px!important;background:rgba(12,14,22,.7)!important;color:#ffffff!important;font-size:16px!important;line-height:21px!important;cursor:pointer;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.8)!important;box-shadow:0 2px 8px rgba(0,0,0,.35)!important;}',
          '.dshStar_text{margin:0 0 6px!important;color:#fbfcff!important;font-size:13px!important;font-weight:600!important;line-height:1.5!important;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 6px rgba(0,0,0,.85)!important;}',
          '.dshStar_repo{display:inline-block;align-self:flex-start;margin:0 0 9px!important;padding:1px 7px!important;border-radius:6px!important;background:rgba(8,10,16,.45)!important;color:#f4f8ff!important;font-size:12px!important;font-weight:600!important;text-decoration:none!important;word-break:break-all;text-shadow:0 1px 2px rgba(0,0,0,.9)!important;}',
          '.dshStar_actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap;width:100%;}',
          '.dshStar_go,.dshStar_ok{display:inline-flex;align-items:center;justify-content:center;min-height:38px!important;padding:8px 15px!important;border-radius:10px!important;font-size:14px!important;font-weight:800!important;line-height:1.2!important;text-decoration:none!important;cursor:pointer;text-shadow:none!important;white-space:nowrap!important;box-sizing:border-box!important;}',
          '.dshStar_go{background:#f6c453!important;color:#18140b!important;border:1px solid #ffe08a!important;box-shadow:0 3px 10px rgba(0,0,0,.35)!important;}',
          '.dshStar_ok{flex:1 1 auto!important;background:#ffffff!important;color:#141a2e!important;border:2px solid #9fd4ff!important;box-shadow:0 4px 14px rgba(0,0,0,.45)!important;}',
        ].join('\n')
        document.head.appendChild(s)
      }
      // 2026-12-20 补单：整张卡片用仓鼠大脸底图铺满（按原图 1440×1066 比例、不裁掉整只仓鼠），
      // 只在文字下方垫一层淡暗渐变 + 描边阴影，不再用 #17181d 实底挡住下半截。
      // 单独一张 style（带插件 id），避免三个插件共用基础样式时后加载的把底图冲掉。
      const bgId = 'dsh-star-prompt-bg-' + STAR_ID
      if (document.getElementById(bgId)) return
      let bgUrl = API + '/star-bg'
      try { bgUrl = new URL(API + '/star-bg', document.baseURI).href } catch {}
      const scope = '.dshStar_card[data-star-id="' + STAR_ID + '"]'
      const bg = document.createElement('style')
      bg.id = bgId
      bg.dataset.plugin = 'dsh-star-prompt'
      bg.textContent = [
        scope + '{width:400px!important;max-width:calc(100vw - 28px)!important;aspect-ratio:1440 / 1066!important;max-height:calc(100vh - 116px)!important;padding:16px!important;display:flex!important;flex-direction:column!important;justify-content:flex-end!important;background:transparent!important;background-color:transparent!important;background-image:linear-gradient(180deg,rgba(8,9,15,0) 0%,rgba(8,9,15,0) 47%,rgba(8,9,15,.18) 60%,rgba(8,9,15,.42) 74%,rgba(8,9,15,.62) 87%,rgba(8,9,15,.72) 100%),url("' + bgUrl + '")!important;background-size:100% 100%,cover!important;background-position:center,center center!important;background-repeat:no-repeat!important;border:1px solid rgba(255,255,255,.5)!important;border-radius:16px!important;box-shadow:0 14px 38px rgba(0,0,0,.42)!important;overflow:hidden!important;}',
        scope + ' .dshStar_title{color:#ffffff!important;font-size:15px!important;font-weight:800!important;line-height:1.45!important;letter-spacing:.1px;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 5px rgba(0,0,0,.9),0 0 12px rgba(0,0,0,.7)!important;-webkit-text-stroke:.25px rgba(0,0,0,.35);paint-order:stroke fill;}',
        scope + ' .dshStar_x{width:25px!important;height:25px!important;margin:-2px -3px 0 0!important;border:1px solid rgba(255,255,255,.65)!important;border-radius:8px!important;background:rgba(12,14,22,.7)!important;color:#ffffff!important;font-size:16px!important;line-height:21px!important;text-shadow:0 1px 2px rgba(0,0,0,.8)!important;box-shadow:0 2px 8px rgba(0,0,0,.35)!important;}',
        scope + ' .dshStar_text{color:#fbfcff!important;font-size:13px!important;font-weight:600!important;line-height:1.5!important;margin:0 0 6px!important;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 6px rgba(0,0,0,.85)!important;}',
        scope + ' .dshStar_repo{align-self:flex-start!important;margin:0 0 9px!important;padding:1px 7px!important;border-radius:6px!important;background:rgba(8,10,16,.45)!important;color:#f4f8ff!important;font-size:12px!important;font-weight:600!important;text-decoration:none!important;text-shadow:0 1px 2px rgba(0,0,0,.9)!important;}',
        scope + ' .dshStar_go{background:#f6c453!important;color:#18140b!important;border:1px solid #ffe08a!important;font-weight:700!important;box-shadow:0 3px 10px rgba(0,0,0,.35)!important;}',
        scope + ' .dshStar_ok{flex:1 1 auto!important;background:#ffffff!important;color:#141a2e!important;border:2px solid #9fd4ff!important;font-weight:800!important;box-shadow:0 4px 14px rgba(0,0,0,.45)!important;}',
      ].join('\n')
      document.head.appendChild(bg)
    }

    function starQueueNext() {
      const q = window.__dshStarCards
      if (!q) return
      const next = q.list.shift()
      if (next) { q.active = true; setTimeout(next, 60) } else { q.active = false }
    }
    function showStarCard() {
      if (typeof document === 'undefined') return
      const run = () => {
        if (starAlreadyDone()) { starQueueNext(); return }
        installStarCss()
        try {
          const old = document.querySelector('.dshStar_card[data-star-id="' + STAR_ID + '"]')
          if (old) old.remove()
        } catch {}
        const card = document.createElement('div')
        card.className = 'dshStar_card'
        card.dataset.starId = STAR_ID
        card.setAttribute('role', 'dialog')
        card.setAttribute('aria-label', '给 ' + STAR_ID + ' 点个 Star')
        const top = document.createElement('div'); top.className = 'dshStar_top'
        const title = document.createElement('div'); title.className = 'dshStar_title'; title.textContent = '觉得好用的话，去 GitHub 点个 Star 吧 ⭐'
        const x = document.createElement('button'); x.type = 'button'; x.className = 'dshStar_x'; x.setAttribute('aria-label', '知道了，不再提醒'); x.title = '知道了，不再提醒'; x.textContent = '×'
        top.appendChild(title); top.appendChild(x)
        const text = document.createElement('div'); text.className = 'dshStar_text'; text.textContent = '用着顺手的话，给个小 Star 就算支持啦～'
        const repo = document.createElement('a'); repo.className = 'dshStar_repo'; repo.href = STAR_REPO; repo.target = '_blank'; repo.rel = 'noopener noreferrer'; repo.textContent = STAR_REPO.replace('https://', '')
        const actions = document.createElement('div'); actions.className = 'dshStar_actions'
        const go = document.createElement('a'); go.className = 'dshStar_go'; go.href = STAR_REPO; go.target = '_blank'; go.rel = 'noopener noreferrer'; go.textContent = '去 Star'
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'dshStar_ok'; ok.textContent = '知道了，不再提醒'
        actions.appendChild(go); actions.appendChild(ok)
        card.appendChild(top); card.appendChild(text); card.appendChild(repo); card.appendChild(actions)
        document.body.appendChild(card)
        let closed = false
        const close = (choice, delay) => {
          if (closed) return
          closed = true
          starMarkDone(choice)
          try { if (typeof 停Star轮询 === 'function') 停Star轮询() } catch {}
          const remove = () => {
            try { card.remove() } catch {}
            starQueueNext()
          }
          if (delay) setTimeout(remove, delay); else remove()
        }
        x.addEventListener('click', () => close('dismiss', 0))
        ok.addEventListener('click', () => close('dismiss', 0))
        go.addEventListener('click', () => close('star', 120))
      }
      const q = window.__dshStarCards || (window.__dshStarCards = { active: false, list: [] })
      if (q.active) { q.list.push(run); return }
      q.active = true
      run()
    }
    function maybeStarCard(force) {
      try {
        if (starShownThisSession || starAlreadyDone()) return
        if (!force && Date.now() - STAR_START_AT < STAR_GRACE_MS) return
        starShownThisSession = true
        starMarkShown()
        showStarCard()
      } catch {}
    }

    function apply(ctx) {
      installBaseCss()
      paint()
      // 2026-12-23：聊天流增删时，节流 300ms 重新标最近的 30 个节点
      try {
        let __liveT = null
        const __liveSched = () => { if (__liveT) return; __liveT = setTimeout(() => { __liveT = null; syncLiveFlow() }, 300) }
        const mo = new MutationObserver(__liveSched)
        mo.observe(document.body, { childList: true, subtree: true })
        __liveSched()
      } catch {}
      api('/state').then((p) => {
        if (p && p.state) setState(p.state, { save: false })
      }).catch(() => {})
      // 供「外观设置独立小窗」实时套用改动（没装小窗插件时不会有事件，完全不影响原功能）
      try {
        if (typeof window !== 'undefined' && !window.__dshTextColorAppBridge) {
          window.__dshTextColorAppBridge = (ev) => {
            const d = ev && ev.detail
            if (d && d.plugin === 'text' && d.state && typeof d.state === 'object') {
              const changed = JSON.stringify(normalize(d.state)) !== JSON.stringify(state)
              try { setState(d.state, changed ? undefined : { save: false }) } catch {}
            }
          }
          window.addEventListener('dsh-appearance:apply', window.__dshTextColorAppBridge)
        }
      } catch {}
      // 轻量轮询：只在自动反色模式下重算背景亮暗（2 秒一次，32x32 采样，不跑重任务）
      try {
        const timer = setInterval(() => {
          try {
            if (state.textMode === 'auto' && document.visibilityState !== 'hidden') 更新自动字色()
          } catch {}
        }, 2000)
        if (timer && typeof timer.unref === 'function') timer.unref()
      } catch {}
      try {
        ctx.slots.inject('settings.general.item', () => ctx.slots.register({
          name: 'settings.general.item',
          id: 'dsh-text-color',
          order: 14,
          registrant: 'dsh-text-color',
        }, TxRow))
      } catch (e) {
        try { console.warn('[dsh-text-color] 注册设置行失败：', e) } catch {}
      }
    }

    const inject = ['slots']

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})