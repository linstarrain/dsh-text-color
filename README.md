# dsh-text-color

作者：芝士仓鼠鼠

给 [DSH（DeepSeek Harness）](https://github.com/deepseek-ai) 单独调节界面文字颜色的插件：在「设置 → 通用设置」里多一行 **「文字颜色（字体 / 动态 / 描边）」**，可以让整套界面的文字**任意调色**、**按背景自动反色**，或者换成**彩虹 / 极光 / 霓虹流动字**，并带轻阴影 / 描边保底。

当前版本：**0.4.0**。本插件是从 `dsh-bg` 0.3.0 的字体颜色功能拆出来的独立插件；**可以单独使用**，也可以和 `dsh-bg` 搭配获得自动反色。

> 开发与实测环境：**Windows + DSH 桌面端 0.3.0-rc.3**。插件依赖 DSH 的设置页插槽与界面文字 CSS 变量，DSH 大版本升级后可能需要适配；其他系统未实测。

![界面示意图（示例内容为虚构）](assets/screenshots/overview.png)

## 功能清单

- **求 Star 小弹窗**：只在**真的换了字色之后**（不是切回「原样」，也不是随便滑一下就弹）提**至多一次**「觉得好用的话，去 GitHub 点个 Star 吧 ⭐」小卡片；整张用仓鼠大脸图 `assets/star-bg.jpg` 铺满（宿主路由 `/dsh-text-color/star-bg`，按原图 1440×1066 比例显示整只仓鼠，无实底），只在文字下方垫淡暗渐变 + 白字描边/阴影/加粗，仓库链接、两个按钮和 × 带半透明暗底，字清楚又不挡图。卡片一亮就记住「已经提过」，刷新 / 重启不会再弹；点「去 Star」或「知道了，不再提醒」后写入 localStorage 并和几个插件共用（`dsh-star-prompt:v1:shared`），以后都不再弹。

  ![求 Star 小卡片（整只仓鼠底图，无实底）](assets/screenshots/star-card.png)

- **小彩蛋**：打开文字颜色设置时，**同一天最多中一次**（1/4 概率）会在面板底部冒一句小话；不弹窗、不发声、不挡输入。那一行点「不再显示」就永久关掉（几个插件共用这个开关）。

### 字体颜色模式（整套界面文字一起变）

| 模式 | 说明 |
| --- | --- |
| 原样 | 关闭本插件对文字颜色的覆盖，恢复 DSH 默认字色。 |
| 自选颜色 | 点击色盘，或输入 `#RGB` / `#RRGGBB` 十六进制色值（不合法会提示并回退），也可直接点 7 个常用色圆点。 |
| 自动反色 | 读取 `dsh-bg` 当前背景（图片 / 视频 / 渐变，连同浓淡 `opacity` 与暗幕 `scrim`）计算亮暗：亮背景换黑字、暗背景换白字，并自带一圈反色柔光（黑字白晕、白字黑晕）。没装 `dsh-bg` 时按 DSH 当前深浅主题决定。每 2 秒重算一次，换背景或拖浓淡 / 暗幕后会自动跟着变。 |
| 彩虹流动 | 最近视口里最多 3 条可见消息按 18 秒一轮柔和流动；老消息静止为暖白（2026-12-23 性能修复）。 |
| 极光流动 | 蓝绿 / 暖金 / 粉紫等颜色 10 秒一轮缓慢流动。 |
| 霓虹呼吸 | 粉紫 / 青蓝之间 5 秒一轮明暗呼吸。 |

### 保底（可读性兜底）

| 选项 | 说明 |
| --- | --- |
| 阴影关 | 不加额外阴影 / 描边；自动反色模式仍会保留自带的柔光。 |
| 轻阴影 | 给文字加一层柔和的对比色阴影（亮字配黑晕、暗字配白晕）。 |
| 描边＋阴影 | 给文字加 1px 四向描边＋外发光；亮字配黑边、暗字配白边，在亮背景或花背景上也认得出。 |

### 其他细节

- 设置弹窗固定使用深底浅字，不会被当前字体颜色 / 动态效果干扰到看不清。
- 修改后立即生效并自动保存，无需重启 DSH。设置弹窗底部有「改完立刻生效，自动保存，不用重启 DSH」提示。
- 动态字色使用 CSS `@property` 自定义属性动画，只改文字颜色，不改动布局尺寸。
- **设置页可读性保护**：无论选了哪种字体颜色、动态字色或描边，DSH 设置页 / 设置弹窗都保持默认可读配色（浅色主题深字、深色主题浅字），不会被字色覆盖；本插件自己的设置弹窗固定深底浅字。
- **可选的独立小窗**：如果同时安装了 `dsh-appearance-window` 0.2.0+，点文字颜色行的「设置…」会优先打开 DSH 客户端外面的「外观设置独立小窗」，可以在小窗里边调边看主窗口变化；没装或小窗不可用时仍走原来的内嵌弹窗，功能完全一样。

## 安装

> 前提：已安装 DSH 桌面端，并找到你的 profile 目录（默认 `$DSH_HOME/profiles/desktop/`，`$DSH_HOME` 默认是 `~/.dsh`）。

1. 把本仓库下载或克隆到任意目录，例如 `~/dsh-plugins/dsh-text-color`。
2. 编辑 profile 的 `package.json`：
   - 在 `dependencies` 里加入（路径换成你的实际目录）：
     ```json
     "dsh-text-color": "link:<你的插件目录绝对路径>"
     ```
   - 在 `dsh.profile.bundles` 数组里加入 `"dsh-text-color"`。
3. 让 profile 的 `node_modules` 里有一个 `dsh-text-color`：
   - 在 profile 目录运行 `npm install`；或者
   - 手动创建目录联接：
     - Windows：`mklink /J "node_modules\dsh-text-color" "<你的插件目录>"`
     - macOS / Linux：`ln -s "<你的插件目录>" node_modules/dsh-text-color`
4. **重启 DSH**，打开「设置 → 通用设置」，找到「文字颜色（字体 / 动态 / 描边）」一行，点「设置…」。

包里的 `cordis.patch.yml` 会自动插入插件，通常不需要在 profile 的 `cordis.patch.yml` 里重复写同 id 一条。想显式禁用时写：

```yaml
- id: dsh-text-color
  name: dsh-text-color
  disabled: true
```

**从旧版 `dsh-bg` 迁移**：如果你之前用的是把字体颜色做进 `dsh-bg` 0.3.0 的版本，请把 `dsh-bg` 换回 0.2.0（纯背景），再安装本插件；旧的 `textMode / textColor / textEdge` 字段会被 `dsh-bg` 0.2.0 忽略，本插件第一次启动时使用默认配置，需要在设置里重新选一次颜色模式。

**卸载**：删掉 profile `package.json` 里加的两处依赖 / bundle 及 `node_modules` 链接，重启 DSH。数据目录会保留。

## 数据目录与配置

- 默认：`$DSH_HOME/text-color`（可用环境变量 `DSH_TEXT_COLOR_DIR` 覆盖）。
- `config.json` 只保存三项：

```json
{
  "textMode": "auto",
  "textColor": "#ffffff",
  "textEdge": "off"
}
```

| 字段 | 取值 | 说明 |
| --- | --- | --- |
| `textMode` | `theme` / `solid` / `auto` / `rainbow` / `aurora` / `neon` | 原样 / 自选颜色 / 自动反色 / 彩虹 / 极光 / 霓虹 |
| `textColor` | `#RGB` 或 `#RRGGBB` 等合法十六进制颜色 | 「自选颜色」模式使用的颜色 |
| `textEdge` | `off` / `soft` / `stroke` | 阴影关 / 轻阴影 / 描边＋阴影 |

- `debug.log` 仅记录宿主半边启动和出错信息；以上文件已在 `.gitignore` 中排除。

## 环境变量

| 变量 | 作用 | 默认 |
| --- | --- | --- |
| `DSH_HOME` | DSH 主目录 | `~/.dsh` |
| `DSH_TEXT_COLOR_DIR` | 文字颜色数据目录 | `$DSH_HOME/text-color` |

## 实现说明

- 浏览器半边覆盖的文字颜色 CSS 变量：`--dsw-alias-label-primary`、`--dsw-alias-label-secondary`、`--dsw-alias-label-tertiary`、`--dsw-alias-label-quaternary`、`--dsw-alias-label-caption`、`--dsw-alias-label-dimmed`、`--dsw-alias-label-primary-dimmed`。
- 自动反色通过给 `document.body` 设置 `data-dsh-text-auto="dark" | "light"` 驱动 CSS 选择器；每次用 32×32 缩略画布采样当前背景图 / 视频帧的平均亮度，或读取渐变颜色的平均亮度。
- 设置入口注册在 `settings.general.item` 槽，id / registrant 为 `dsh-text-color`，order 为 14。
- 样式标签 id 为 `dsh-text-color-active-style`，本地缓存 key 为 `dsh-text-color:state:v1`（先显示缓存再拉取宿主配置）。

## 已知不足

- 只统一覆盖界面「label」系列文字变量；不会改按钮品牌强调色、开关高亮、代码块语法高亮等非 label 配色，也不更改字体、字号、字重。
- 自动反色依赖 `dsh-bg` 的背景层 `#dsh-bg-layer` 与 `.dshbg-img / .dshbg-vid / .dshbg-grad / .dshbg-scrim` 类名；如果背景由别的插件实现，则只能按 DSH 深浅主题兜底。
- 自动反色按整张背景的平均亮度计算（每 2 秒一次），如果背景一半极亮一半极暗，局部区域可能对比度不够，建议开「描边＋阴影」。
- 动态字色会持续播放 CSS 动画；在低配电脑或省电模式下如觉卡顿，可切回「自选颜色 / 自动反色」或「原样」。
- 在 **Windows + DSH 0.3.0-rc.3** 上开发、实测；其他系统 / 版本未验证，依赖 DSH 内部 CSS 变量名，升级后可能需适配。
- 本 README 里的界面图为**示意图**（示例聊天、头像与背景均为虚构），不是真实用户数据截图。

## 许可

[MIT](./LICENSE)。随意使用、修改、再发布；欢迎 PR / issue。