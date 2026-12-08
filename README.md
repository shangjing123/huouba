# 互欧巴 1.1

基于摄像头上半身动作的轻量对战 Demo，支持 AI、真实公网双端联机、手机触控和免操作演示。当前共享版为 **1.1.0**（2026-12-08），增加 API 配置入口与 GitHub Pages。用户指定的原始 **1.0** ZIP 已保留，记录见 `releases/1.0/`；此前 `2.x` 是内部开发编号。

**给接手 AI：先读 [AI_HANDOFF.md](AI_HANDOFF.md) 和 [AGENTS.md](AGENTS.md)。**

## 在线入口与共享开发

- 介绍页：<https://shangjing123.github.io/huouba/>
- 单机试玩：<https://shangjing123.github.io/huouba/play/>
- 共享仓库：<https://github.com/shangjing123/huouba>

其他开发者或 AI 可以 Fork、克隆、修改并提交 Pull Request；仓库维护者审查合并。拥有写入权限的协作者可推送自己的分支。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。公开仓库不代表所有访客都有写入权限。

每次合并到 `main` 后，GitHub Actions 自动测试、构建、部署 Pages。Pages 只提供介绍页和单机试玩；双人联机保留在完整 Node 版本中，需要单独运行中继服务。

## API 设置（预留）

介绍页导航的“API 设置”、电脑游戏侧栏、手机“流派 / 联机”菜单均有入口，可以填写接口地址、API Key 和模型名称。当前只是配置预留：**保存不会调用模型，基础游戏无需 Key**。

默认保存到当前标签页的 `sessionStorage`；勾选“在此浏览器记住配置”后改存 `localStorage`，可点击“清除配置”删除。浏览器存储不是加密保险库，不要在公共设备上记住 Key。配置不写入 GitHub、不发给对手，也不出现在邀请链接中。

开发者未来接入模型时应另行设计受控后端；`.env.example` 只列出空的服务端变量名，现阶段没有读取它们。不要把真实 Key 写入源码、`VITE_*` 构建变量、测试样本或提交记录。

## 在新电脑运行

本版验证环境是 Node.js **24.22.3**、pnpm **11.25.0**。建议使用 Node.js 24。Python 3 仅供可选启动脚本使用。完整联机需要运行 Node 服务；不能直接双击 `index.html`，也不能只把页面上传到静态托管就期望房间中继可用。

克隆仓库后进入项目目录：

```sh
git clone https://github.com/shangjing123/huouba.git
cd huouba
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

打开 <http://127.0.0.1:8770/>。Git 仓库不提交 `dist/`，首次和每次修改源码后都先执行 `pnpm build`。原始 1.0 ZIP 附有当时的生产构建。

`node_modules/` 不在交付包中，首次安装依赖需要联网。pnpm 锁文件和构建配置已经包含。请保留 `rollup` 到官方 WASM 版本的 override；这是当前机器的原生模块签名兼容措施。

## 开发与联机

```sh
# 热更新开发（默认与生产服务共用 8770 端口，不要同时启动）
pnpm dev

# 本地完整联机：构建后由 Node 同时提供静态页面与 /relay
pnpm build
pnpm start

# 可选：创建 Cloudflare 临时 HTTPS 入口
python3 launch_online.py
```

`pnpm dev` 是前端 Vite 服务，不提供 `/api/network` 和 WSS 中继；联机验收用 `pnpm build` + `pnpm start`。默认服务仅监听 `127.0.0.1:8770`。跨设备使用 HTTPS 反向代理或临时隧道，需同时转发 `/relay` 的 WebSocket 升级。

macOS 也可在安装依赖后双击 `启动新版互欧巴.command` 或 `启动双机联机.command`。macOS 联机脚本可以下载 Cloudflare 官方工具；Windows/Linux 请先安装官方 `cloudflared` 并放入 PATH，再运行 Python 脚本。

临时网址由脚本输出；两端打开同一网址，创建/加入四位房间，客人准备后房主开局。历史测试网址可能已失效，不要写死到代码。终端、服务及隧道须保持运行。

## 玩法与手机

- 每人 5 点生命；体术、大招、护盾互相克制。3 秒盲选，揭晓结算；大招无需能量。
- 默认摄像头关闭。三个按钮或键盘 `1/2/3` 选招，`0` 待机；“自动演示”免操作完成一局。
- 主动开启摄像头后使用上半身动作：伸臂出拳、胸前合掌、屈臂举手。未采集麦克风。
- 手机竖屏为对手大画面、自己小窗、底部出招；“流派 / 联机”打开设置。横屏按钮在右侧。
- 摄像头可以随时关闭；等待授权时可以取消；离开前台会停止采集，返回不自动开启。

## 包内内容

| 路径 | 用途 |
| --- | --- |
| `src/` | 完整前端源代码：规则、姿态、3D、联机、手机 UI、音效 |
| `server/relay.mjs` | Node HTTP/WSS 房间与动态画面中继 |
| `public/` | 肖像、深度图、本地姿态模型和 WASM；移动尺寸预览页 |
| `tests/` | 规则、状态机、姿态、摄像头取消、真实 WebSocket 与公网检查 |
| `scripts/prepare-vision.mjs` | 修复/补齐本地姿态资源 |
| `site/`、`scripts/build-pages.mjs` | 介绍页与 GitHub Pages 静态构建 |
| `src/ui/APISettings.js`、`src/config/APISettingsStore.js` | API 配置界面及浏览器存储 |
| `.github/workflows/pages.yml` | PR 测试、主分支自动发布 |
| `dist/`、`.pages-build/` | 本地生成的构建产物，不提交 Git |
| `launch*.py`、`*.command` | 可选启动脚本 |
| `requirements.json`、`verification.json` | 当前范围与历史验证证据 |
| `RELEASE.json`、`releases/1.0/` | 当前版本元数据及原始 1.0 打包记录 |

可选的神经肖像增强在使用时从 Hugging Face 下载 MODNet 和 Depth Anything V2 权重，这些远程权重不在源码包中；默认肖像、基础深度效果和姿态模型已附带。字体由 Google Fonts 加载，失败会回退系统字体。

## 验证范围

18 项自动测试、生产与 Pages 构建、浏览器 AI 完整对战、真实公网双端胜负/重赛/平局/重新加入已通过。手机布局在桌面浏览器固定尺寸 iframe 中验证，包括 390×844、360×740、320×568、844×390；这不是实体手机验收。

未完成：两台实体电脑真人摄像头测试、实体 iPhone/Android 摄像头与性能验收。历史公网 RTT 约 0.9–2.7 秒；中继画面约 8 帧/秒上限。服务不持久化画面，中继采用 HTTPS/WSS，**不是端到端加密**。

完整背景见 `交付说明.txt`；素材与依赖来源见 `THIRD_PARTY_NOTICES.txt`。

## 构建介绍网页

```sh
pnpm build:pages
python3 -m http.server 8774 --directory .pages-build
```

输出 `.pages-build/index.html` 和 `.pages-build/play/index.html`，使用相对资源路径，支持 GitHub 项目子目录。工作流使用 GitHub Pages 的 Actions 发布模式。若 Fork 后部署到自己的账号，先替换 `site/index.html` 与文档中的仓库链接，再在仓库 Settings → Pages 选择 GitHub Actions。
