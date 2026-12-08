# 互欧巴 1.1：AI 接手指南

## 当前任务状态

当前共享版本 **1.1.0**，基于用户指定的 1.0 基线。新增 API 配置占位入口、介绍页、GitHub Pages 单机子页面和自动发布工作流；不改变原有对战规则与 Node 联机协议。原始 1.0 ZIP 在用户本机保留，记录位于 `releases/1.0/`。

先理解当前实现，再在此工程内改动。无需原始聊天历史即可运行。共享仓库为 `https://github.com/shangjing123/huouba`；参与方式见 `CONTRIBUTING.md`。

## Pages 与 API 配置

- `site/` 是介绍页，`scripts/build-pages.mjs` 输出介绍页和 `/play/` 单机试玩。
- `src/config/assets.js` 统一处理公共资源子目录路径，不能把肖像、模型或 WASM 改成固定根路径。
- `src/main.js` 以 `import.meta.env.MODE === 'pages'` 区分静态版，禁用双人模式与 `/api/network` 检测。正常 Vite 构建保留完整联机。
- `src/ui/APISettings.js` / `api-settings.css` 是游戏与介绍页共用配置弹窗；存储在 `src/config/APISettingsStore.js`。目前没有任何付费 API 调用，不要把“保存”描述成“连接成功”。
- Key 默认只存标签页会话；勾选后才存本机浏览器。不得随联机消息、URL、日志、导出或 Git 提交传播。
- `.env.example` 是未来后端扩展模板，当前未接入。前端环境变量会公开打包，不可放服务端密钥。
- `.github/workflows/pages.yml`：PR 运行测试与构建；`main` 通过后自动部署。检查 Pages 修改需运行 `pnpm build:pages`，并验证项目子路径。

## 已确定的产品规则

最初提案有拳腿伤害、能量积累和大招；后来按 Gemini 讨论改为当前回合博弈，**1.0 沿用后者**：

1. 每人 5 HP。单机 3 秒盲选，揭晓 1.8 秒；联机使用 3200ms 排程并根据 RTT 等待同步。
2. 输入为 `STRIKE / ULTIMATE / SHIELD / IDLE`。伸臂、合掌、屈臂分别对应前三种；大招不需要能量。
3. 克制链：体术打断大招、大招击穿护盾、护盾反震体术；完整 16 格伤害矩阵在 `CombatResolver.js`。双方同时归零为平局。
4. 摄像头画面是玩家操作载体。AI 对手由预置/上传肖像生成深度网格，并非完整骨骼角色。真人联机目前显示对手动态图像和 Canvas 装扮，尚未生成完整真人 3D 角色。
5. 五个流派仅改变装扮与特效，不改变伤害。沿用照片风格，特效为 Three.js 几何体和 Canvas 程序化效果。
6. 手机可触控或自动演示，体感需主动开启前置摄像头。接手和自动测试时不要自动开启摄像头。

## 代码地图

| 改动目标 | 主要文件 |
| --- | --- |
| 页面、按钮、数据绑定和主渲染循环 | `src/main.js`（HTML 模板与部分逻辑较密集） |
| 桌面样式 | `src/style.css` |
| 手机布局、触控条、设置弹层 | `src/mobile.css`、`src/ui/MobileLobby.js` |
| 新手动画与摄像头校准 | `src/ui/OnboardingOverlay.js` |
| 伤害与回合 | `src/core/CombatResolver.js`、`GameStateMachine.js` |
| AI 性格与历史策略 | `src/core/AIOpponent.js` |
| 摄像头启停、迟到授权清理 | `src/vision/CameraManager.js` |
| 姿态 EMA、可见度、末 250ms 锁定与模拟点 | `src/vision/PoseClassifier.js` |
| 深度肖像、可选神经增强 | `src/render/Avatar3DBuilder.js` |
| 流派装扮、命中特效 | `src/render/CosplayRenderer.js`、`VFXEngine.js` |
| 客户端承诺/揭示、房间、WSS/WebRTC | `src/network/PeerManager.js` |
| 中继 JPEG 帧绘制 | `src/network/RelayVideo.js` |
| WebRTC 的备用 ICE 配置 | `src/network/iceConfig.js` |
| HTTP 静态服务、房间、限流、心跳 | `server/relay.mjs` |
| 无音频文件的音效 | `src/audio/SoundSynth.js` |

## 联机结构及不要回退的修复

推荐运行 Node 服务，由它提供 `dist/`、`GET /api/network` 和 WebSocket `/relay`。客户端检测到 `relay: true` 即采用 WSS 中继；否则回退到旧 PeerJS WebRTC 路径。当前实际公网验收走中继，不依赖 UDP/ICE 成功。

房间四位码、最多两人。房主排程回合，双方先发送 SHA-256 承诺，双方承诺到齐才揭示动作及随机盐；最终校验后同步结算。房主是协议中的结算方，并非服务器权威竞技反作弊。

画面为 640×480 JPEG，约 8fps 上限，带发送背压。盲选时编码实际不透明遮罩，不发送当前姿态；接收端直接画到 Canvas，避免手机额外创建视频流。心跳按消息和 pong 更新活跃时间，90 秒无活动才清理，避免慢代理网络误掉线。

隧道临时域名由 `launch_online.py` 写到 `.runtime/public-url.txt`。该目录故意未打包。服务器也支持 `PORT`、`PUBLIC_URL`、`RELAY_DIAGNOSTICS` 环境变量；这些不需要 API 密钥。不要把旧临时域名当永久服务地址。

公网视频会经过中继及 Cloudflare；服务器不录制、不持久化帧，但不是端到端加密。产品应让每位玩家主动选择是否开启摄像头和进入房间，不应自动采集或转发。

## 摄像头与手机的注意事项

- `CameraManager` 使用请求序号，取消后迟到的授权流必须立刻停止。关闭操作不能变成“恢复识别”。
- 切换到触控时可能仍保留实时预览；关闭摄像头按钮始终关闭，恢复识别用独立的“切回体感”。
- `visibilitychange` 隐藏时停止摄像头；`pagehide` 清理摄像头、网络、渲染和音频。移动浏览器后台恢复/往返缓存尚未真机验收，应优先检查。
- `MobileLobby` 在断点变化时把同一个 sidebar 移进/移出原生 dialog，避免重复 ID 和重复房间状态。
- 手机固定底栏考虑安全区；HUD 使用 `minmax(0, 1fr)` 和可伸缩生命晶体，不能改回固定宽度导致小屏裁切。
- `/mobile-preview.html` 仅为尺寸检查工具，iframe 明确禁用摄像头，不能用它验证真实镜头。

## 如何验证修改

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

浏览器测试使用构建后的 `http://127.0.0.1:8770/`。视觉自检页面 `tests/vision.html`、`tests/ice.html` 需 Vite 开发服务；不要与默认 8770 生产服务冲突，可执行 `pnpm exec vite --host 127.0.0.1 --port 8772`。

公网集成脚本必须明确给定正在运行的 HTTPS 地址：

```sh
node tests/public-network.mjs https://你的实际游戏域名
```

此脚本只传内置测试 JPEG，进行 3 轮协议及 35 秒连续传帧，不申请摄像头。18 项常规测试包含真实本机 WebSocket 连接，不需要公网。

## 已验证、已知限制及下一步

- 历史浏览器验证：AI 终局、五流派、预置肖像、真实姿态模型图像推断、可选 MODNet/Depth Anything 推理、教学、手机尺寸布局。
- 历史真实公网双端：3 回合 5:0 / 0:5、重赛平局、离线提示、重新加入、持续帧传输；两个客户端均在同一台物理电脑。
- 未验收：两台物理电脑真人摄像头、实体手机兼容与姿态帧率、后台恢复、正式长期托管、竞技级反作弊。
- 角色是照片深度网格；完整骨骼/服饰/角色生成、美术品质、长期受击外观和自定义招式仍是后续工作。
- 可选神经增强权重首用下载较大，可能失败，始终保留基础效果；不应阻塞基础试玩。
- `src/main.js` 可逐步拆分，但要保留现有功能和规则。当前服务绑定本机回环，正式部署需要显式设计反向代理和服务启动方式。

建议把后续实际改动和验证结果写入 `CHANGELOG.md`，保留这份 1.0 ZIP 作为可回退基线。

## 原始依据

- 场景与照片深度角色参考：<https://github.com/xiaopu-ai/3d-avatar-gesture-lab>
- 已确认玩法规则已整理在本文及 `requirements.json`。
- 本包只含当前 `pose-to-power` 项目。更早的静态提案/原型和同级其他项目没有混入。
