# Antigravity Custom Loading Screen

一款零外部依赖的 **Antigravity Desktop** 自定义启动加载动画补丁：保留原版灰色 `A` 呼吸过渡，无缝衔接近似 Apple「hello」风格的蘸水笔霓虹手写欢迎语、流光拖尾、Gemini 四角星充盈以及 8 层 3D 同心星隧道透明揭幕，并在底层主界面完全就绪且无转圈加载时平滑进入应用。

> Zero-dependency custom boot animation patch for the Antigravity Desktop Electron app (Windows & macOS), featuring the stock Antigravity gray "A" fade-in, pointed-pen neon calligraphy, Gemini 4-point star morph, and an 8-layer 3D concentric star tunnel reveal.

---

## ✨ 特性 Highlights

- **完整 6 阶段电影级启动序列（约 9.3s）**：
  1. **原版灰色 `A` 呼吸开场（0.0–1.0s）**：深灰 `#131313` 背景展示原版 Antigravity Logo，柔和淡出并沉入纯黑 `#000000`。
  2. **液态霓虹蘸水笔手写（1.0–5.8s）**：采用等弧长重采样 + 高斯平滑笔压引擎，丝滑呈现粗细变化与双层光学辉光，内置三套预设：
     - **`xiaokun`（默认）**：`Welcome Xiaokun`
     - **`amara`**：`Welcome Amara`
     - **`antigravity`**：`Welcome Antigravity`（含 `g` / `y` 优雅下伸花体回环）
  3. **流光拖尾弧线（5.1–6.0s）**：顺着收笔切线飞出渐变拖尾弧线，直抵画面中央星尖。
  4. **Gemini 四角星描边与充盈（5.9–7.5s）**：四色星芒轮廓描绘并由内向外充盈为红/蓝/绿/黄渐变星体，伴随轻柔呼吸脉冲。
  5. **中心镂空与 8 层 3D 同心星隧道（7.5–8.5s）**：星体中心镂空展开为 8 层等比透视（`0.74^n`）霓虹星环。
  6. **视差扩张透明揭幕（8.5–9.3s）**：同心星环加速掠过屏幕边缘，黑色背景同步透明淡出，直接呈现已就绪的主界面。
- **0ms 防闪烁 + 无加载圈露出**：
  - 启动第 0 毫秒即由原生 `electron.View` 纯色遮罩完全覆盖底层视图，避免底层初始页闪屏；
  - 自动等待 React 主界面挂载完毕且主视区旋转加载圈（spinner）全部消失后再揭幕（含安全超时兜底）。
- **120 FPS 流畅渲染 & 完全离线**：
  - 离屏 Canvas 蒙版 + 单次 GPU `ctx.filter` 双层辉光合成，零外链字体/图片，遵循严格 CSP（`default-src 'none'`）。
- **保留原生窗口体验**：
  - 保留顶部窗口拖拽区及最小化/最大化/关闭按钮；支持**点击画布任意位置**或按 `Esc` / `Space` / `Enter` 随时快速跳过。
- **无痛升级与一键还原**：
  - 纯 Python 标准库动态修补当前已安装的 `app.asar`（自动校验所有打包文件的 SHA-256 完整性并保留原生 `unpacked` 模块），Antigravity 更新后只需重新执行一次安装脚本即可再次生效。

---

## 📁 目录结构

```text
antigravity-custom-loading/
├── src/
│   └── loadingOverlay.js   # 自定义加载层源码（替换 app.asar 内 dist/loadingOverlay.js）
├── scripts/
│   └── patch_asar.py       # 纯 Python 零依赖 ASAR 补丁与 SHA-256 校验工具
├── preview.html            # 独立浏览器预览页（双击直接预览、重播动画）
├── install.bat             # Windows 一键安装并重启 Antigravity
├── install.ps1             # Windows PowerShell 安装逻辑
├── restore.bat             # Windows 一键还原原版加载页
├── restore.ps1             # Windows PowerShell 还原逻辑
├── install.sh              # macOS 一键安装脚本
├── restore.sh              # macOS 一键还原脚本
├── LICENSE                 # MIT 开源协议
└── README.md
```

---

## 🚀 快速开始 Quick Start

### 1. 先在浏览器预览效果

直接双击打开 [`preview.html`](./preview.html) 即可实时查看默认 **`Welcome Xiaokun`** 动画，也可点击页面底部按钮或通过 URL 参数 `?preset=amara` / `?preset=antigravity` 切换预览三套预设。

### 2. 一键安装到 Antigravity

**前置要求**：已安装 Python 3.8+ 与 Antigravity Desktop。

#### Windows
双击运行 **`install.bat`**（直接回车安装默认的 `Welcome Xiaokun`，输入 `2` 安装 `Welcome Amara`，输入 `3` 安装 `Welcome Antigravity`），或在终端直接指定预设：
```powershell
.\install.bat              # 交互选择（默认 Welcome Xiaokun）
.\install.bat xiaokun      # 直接安装 Welcome Xiaokun
.\install.bat amara        # 直接安装 Welcome Amara
.\install.bat antigravity  # 直接安装 Welcome Antigravity
```
脚本会自动完成：
1. 读取本机 `%LOCALAPPDATA%\Programs\antigravity\resources\app.asar` 并动态注入补丁；
2. 优雅关闭运行中的 Antigravity 并等待文件锁释放；
3. 自动将原版备份至 `resources\app.asar.bak`（重复安装不会覆盖原版备份）；
4. 写入补丁包并自动重启 Antigravity。

#### macOS
```bash
chmod +x install.sh restore.sh
./install.sh                       # 默认安装 Welcome Xiaokun
./install.sh --preset amara        # 安装 Welcome Amara
./install.sh --preset antigravity  # 安装 Welcome Antigravity
```
> 若 Antigravity 安装在非默认路径，可传入自定义路径：`./install.sh --preset antigravity /path/to/app.asar`

### 3. 随时还原原版

- **Windows**：双击运行 **`restore.bat`**
- **macOS**：运行 **`./restore.sh`**
- **手动命令行**：
  ```bash
  python scripts/patch_asar.py --restore
  ```

---

## 🎨 自定义指南 Customization

所有动画参数均集中在 [`src/loadingOverlay.js`](./src/loadingOverlay.js)（及预览页 [`preview.html`](./preview.html)）中，可直接按需修改：

- **修改欢迎语渐变配色**：搜索 `grad.addColorStop` 调整色标（当前为柔和冰蓝 → 钴蓝 → 薰衣草紫 → 玫瑰粉 → 蜜桃金 → 薄荷绿）。
- **修改手写文字轨迹**：编辑 `stroke1Ctrl`、`stroke2Ctrl` 和 `iDotLocal` 中的控制点坐标（Catmull-Rom 样条自动平滑并依据下笔方向计算蘸水笔粗细）。
- **调整动画总时长 / 节奏**：在 `renderFrame(t, ...)` 中按秒调整各阶段的时间窗。
- **跳过快捷键**：在 `keydown` 监听中增删按键（默认 `Escape`、`Space`、`Enter` 及点击画布）。

修改完成后，在 `preview.html` 中预览满意，再重新运行 `install.bat` / `./install.sh` 即可生效。

---

## 🔧 实现原理 How It Works

1. Antigravity Desktop 在窗口创建阶段会调用 `app.asar` 内的 `dist/loadingOverlay.js` 挂载一个覆盖在主窗口之上的 `WebContentsView`。
2. `scripts/patch_asar.py` 解析 Electron ASAR 二进制头（Chromium Pickle 格式），仅替换 `dist/loadingOverlay.js` 并重新计算其 `offset`、`size` 及 `SHA256` 分块 `integrity` 元数据，其余全部打包文件与 `unpacked` 原生插件原样保留。
3. 动画层通过与原版一致的 `https://agy-loading.invalid/<action>?token=<randomToken>` 拦截机制（`will-navigate`）与主进程安全通信，新增 `/reveal`（撤除底层纯色遮罩并切换透明表面）与 `/done`（销毁动画层并恢复窗口底色）信号，无需开启 `nodeIntegration` 或自定义 `preload`。

---

## ⚠️ 注意事项 & 免责声明

- 本项目仅修改本地桌面客户端的启动加载界面（`dist/loadingOverlay.js`），不涉及任何账号认证、网络代理或核心业务逻辑。
- Antigravity 官方自动更新可能会覆盖 `app.asar`；更新后重新运行一次 `install.bat` / `./install.sh` 即可重新应用。
- 本项目与 Google / Antigravity 官方无任何隶属关系，按 MIT 协议开源提供。

---

## 📄 License

[MIT License](./LICENSE)
