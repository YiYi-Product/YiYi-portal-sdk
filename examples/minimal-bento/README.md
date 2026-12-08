# Minimal Bento — YiYi Custom Portal Theme

极简瑞士画廊 / Apple-Linear 网格风自定义登录页与用户门户示例。

## 特色设计

- **Editorial 50/50 分栏登录页**：左侧建筑感点阵画廊与实时状态指示灯，右侧零干扰键盘优先表单（支持密码 / Telegram 2FA / MFA / Google / Telegram Widget & MiniApp / 管理员 `/admin/` 防误登卡片）。
- **非对称 Bento Grid 概览**：SVG 环形有效期 & 流量仪表盘、内联签到胶囊 + 弹出算术验证码、实时线路测速卡片、续期码/积分兑换与 6 大原生自绘模块入口（网页播放器 / 追更求片 / 个人网盘 302 / Apple TV / 安全中心 / 登录设备，支持亮暗双色联动、零 `iframe`）。
- **底部悬浮 macOS Dock + 全局 `⌘K` / `Ctrl+K` 命令面板**：支持键盘方向键切换任意视图、触发全线路测速、手动切换亮/暗色主题（持久化至 `localStorage`）或直接进入任意原生功能模块。
- **100% Mode B CSP 合规**：无外链字体、无内联脚本、无 Service Worker，同源默认直连。

## 本地开发与打包

```bash
npm install
npm run dev:mock       # 离线 Mock 预览（测试账号: demo / tg2fa / mfa / admin）
npm run dev            # 代理本地 YiYi 服务（默认 http://127.0.0.1:18080）
npm run build:bundle   # 校验并生成 ../../examples/bundles/minimal-bento.zip
```
