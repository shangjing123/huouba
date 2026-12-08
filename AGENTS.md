# 给接手开发代理

- 这是 **互欧巴 / pose-to-power** 的独立 Vite + 原生 JavaScript 项目，不是 Next.js 应用。
- 开始改动前读取 `README.md`、`AI_HANDOFF.md`、`requirements.json`；验证证据在 `verification.json`。
- `src/` 和 `public/` 是源文件；不要只改 `dist/`。改动后用 `pnpm build` 同步构建。
- 规则、状态机、姿态、摄像头生命周期或联机协议改动，运行 `pnpm test`。界面改动检查竖屏、横屏和桌面；预览页为 `/mobile-preview.html`。
- 摄像头保持默认关闭，不因进入页面、房间或自动演示而开启。测试优先使用内置图片和模拟输入。不要自动开启麦克风。
- 保持盲选时的视频遮蔽和姿态隐藏、双方承诺后揭示的协议，以及对等的伤害结算。
- 不把固定尺寸浏览器检查描述成实体手机测试，不把同机两个公网端描述成两台物理电脑验收。
- 使用锁文件安装，保留 Rollup WASM override。不要把临时 Cloudflare URL、运行日志、node_modules 或 .runtime 打进源码包。
- `1.0.0` 是 2026-12-08 的用户确认基线；后续变更应按用户要求更新版本与变更记录，保留原始 ZIP。

- 当前共享版本为 1.1.0。介绍页在 `site/`；涉及 Pages 需运行 `pnpm build:pages` 并检查项目子目录资源。API 设置仅为占位，不要把密钥写入 Git 或前端环境变量。
