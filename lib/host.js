// dsh-text-color · 宿主半边（2026-12-20）
//
// 给浏览器半边「文字颜色（字体 / 动态 / 描边）」面板用：
//   GET  /dsh-text-color/state   读当前配置
//   POST /dsh-text-color/state   存配置
//
// 数据放在文字颜色数据目录（默认 $DSH_HOME/text-color，可用 DSH_TEXT_COLOR_DIR 覆盖）：
//   config.json  —— 只存 textMode / textColor / textEdge / flowTone，不含任何个人路径或账号信息。
// 不联网、不注册模型工具、不改 custom.css。

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-text-color'

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh')
const 根 = process.env.DSH_TEXT_COLOR_DIR || join(DSH_HOME, 'text-color')
const 配置文件 = join(根, 'config.json')
const 插件日志 = join(根, 'debug.log')
const 星图文件 = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'star-bg.jpg')

const 色板 = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const 文字模式 = ['theme', 'solid', 'auto', 'rainbow', 'aurora', 'neon']
const 描边模式 = ['off', 'soft', 'stroke']
const 流动档位 = ['soft', 'standard']

function 记(msg) {
  try {
    mkdirSync(根, { recursive: true })
    appendFileSync(插件日志, `[${new Date().toISOString()}] ${msg}\n`, 'utf8')
  } catch {
    /* 记日志失败不能连累主流程 */
  }
}

function 规整状态(raw) {
  const s = raw && typeof raw === 'object' ? raw : {}
  return {
    textMode: 文字模式.includes(s.textMode) ? s.textMode : 'auto',
    textColor: typeof s.textColor === 'string' && 色板.test(s.textColor) ? s.textColor.toLowerCase() : '#ffffff',
    textEdge: 描边模式.includes(s.textEdge) ? s.textEdge : 'off',
    flowTone: 流动档位.includes(s.flowTone) ? s.flowTone : 'soft',
  }
}

function 读配置() {
  try {
    if (existsSync(配置文件)) return 规整状态(JSON.parse(readFileSync(配置文件, 'utf8')))
  } catch (e) {
    记(`读配置失败（用默认）：${String((e && e.message) || e)}`)
  }
  return 规整状态({})
}

function 写配置(state) {
  mkdirSync(根, { recursive: true })
  const tmp = 配置文件 + '.tmp'
  writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
  renameSync(tmp, 配置文件)
}

function 读请求体(req, 上限) {
  return new Promise((resolve, reject) => {
    const 块 = []
    let 总 = 0
    let 坏 = false
    req.on('data', (c) => {
      if (坏) return
      总 += c.length
      if (总 > 上限) {
        坏 = true
        reject(new Error('请求太大了'))
        try { req.destroy() } catch {}
        return
      }
      块.push(c)
    })
    req.on('end', () => { if (!坏) resolve(Buffer.concat(块)) })
    req.on('error', (e) => { if (!坏) reject(e) })
  })
}

function 发JSON(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8')
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store' })
  res.end(body)
}

async function 处理(req, res) {
  const url = new URL(req.url || '/', 'http://local')
  const p = url.pathname

  if (req.method === 'GET' && p === '/dsh-text-color/state') {
    发JSON(res, 200, { ok: true, state: 读配置() })
    return
  }

  if (req.method === 'POST' && p === '/dsh-text-color/state') {
    const body = await 读请求体(req, 64 * 1024)
    let raw
    try {
      raw = JSON.parse(body.toString('utf8'))
    } catch {
      发JSON(res, 400, { ok: false, error: '不是合法 JSON' })
      return
    }
    const state = 规整状态(raw)
    写配置(state)
    发JSON(res, 200, { ok: true, state })
    return
  }

  if (req.method === 'GET' && p === '/dsh-text-color/star-bg') {
    try {
      const 字节 = readFileSync(星图文件)
      res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': 字节.length, 'cache-control': 'private, max-age=86400' })
      res.end(字节)
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('not found')
    }
    return
  }

  发JSON(res, 404, { ok: false, error: 'not found' })
}

export function apply(ctx) {
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['webServer'], (webCtx) => {
        webCtx.effect(() => webCtx.webServer.register({
          kind: 'prefix',
          path: '/dsh-text-color',
          handler: async (req, res) => {
            try {
              await 处理(req, res)
            } catch (e) {
              记(`处理 ${req.method} ${req.url} 出错：${String((e && e.stack) || e)}`)
              try { 发JSON(res, 500, { ok: false, error: String((e && e.message) || e) }) } catch {}
            }
          },
        }), 'dsh-text-color: web api')
      })
    }
  } catch (e) {
    记(`注册 web 路由失败：${String((e && e.stack) || e)}`)
  }
  记('［apply］dsh-text-color 宿主半边已起')
}