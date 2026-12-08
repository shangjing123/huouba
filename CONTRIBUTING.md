# 一起开发互欧巴

这个公开仓库是源码协作入口。介绍页与单机试玩由 `main` 自动发布到 GitHub Pages。完整双人联机需要另行运行 Node 中继。

## 一次修改的流程

1. 没有写入权限时，先 Fork 仓库；有写入权限时直接克隆原仓库。
2. 阅读 `AGENTS.md`、`AI_HANDOFF.md`、`requirements.json`，安装 Node 24 与 pnpm 11.25.0。
3. 从最新 `main` 创建自己的分支，修改 `src/`、`public/` 或 `site/`。
4. 运行 `pnpm install --frozen-lockfile`、`pnpm test`、`pnpm build`、`pnpm build:pages`。检查受影响的桌面/手机界面。
5. 提交并推送分支，发起 Pull Request，描述改动、验证结果和已知限制。维护者合并后触发自动部署。

```sh
git switch main
git pull --ff-only
git switch -c feature/my-change
# 修改后
git add src site tests
git commit -m "Describe the change"
git push -u origin feature/my-change
```

不要直接覆盖别人已更新的 ZIP 或强制推送主分支。Fork 应先与上游同步；出现冲突时保留双方有效修改并重新验证。其他 AI 可以直接从此仓库继续工作，不需要原始聊天记录。

## 提交边界

- 不提交真实 API Key、`.env`、`node_modules/`、`.runtime/`、日志或临时隧道地址。
- `dist/` 与 `.pages-build/` 由源码构建，不提交生成文件。
- 摄像头默认关闭；自动测试使用模拟输入与内置图片，不自动打开摄像头或麦克风。
- 对战规则、手机布局和联机协议的变动需要相应验证。固定尺寸浏览器检查与真实手机测试应分别记录。
- 保留第三方来源说明；当前没有为全部代码与素材新增统一开源许可证。

## 发布

`main` 推送 → GitHub Actions 测试和构建 → Pages 部署。介绍页在根路径，单机试玩在 `play/`。发布失败时先查看 Actions 日志，修复后正常提交，不绕过测试。

后续有稳定发布时更新 `package.json`、界面标识、`CHANGELOG.md`、`RELEASE.json` 与接手文档，并保留已发布版本记录。
