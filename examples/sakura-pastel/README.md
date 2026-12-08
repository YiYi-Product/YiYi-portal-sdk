# Sakura Pastel（二次元柔光樱花风示例主题）

二次元柔光 / 奶油动漫轻社区风自定义登录页与用户门户示例。

## 特色设计

- **暖樱花奶油渐变画布与柔光悬浮花瓣**：`#fff9fb → #fdf2f8 → #eef2ff` 柔和多层径向渐变、24px 枕形卡片与低扰动飘落花瓣动画（自动遵循 `prefers-reduced-motion`）。
- **元气居中登录页**：随本地时段切换的贴心问候语 + 底部热门番剧/影片迷你海报条，完整支持密码 / 2FA / MFA / Google / Telegram Widget & MiniApp / 管理员 `/admin/` 专属引导卡片。
- **游戏化签到印章日历**：可视化当月日历打卡格、连续签到天数（Streak）徽标、内联算术验证码与打卡成功时的纯 CSS 彩纸礼花动画。
- **滑出式「快速连接」抽屉 & 海报画廊**：随时从顶栏唤出抽屉测速、一键安全导入客户端并调节媒体库开关/排序；观影历史与收藏采用卡片海报墙展现。
- **全量柔光原生自绘 6 大重型模块**：柔光樱花粉紫圆角视觉统一的原生网页播放器、追更与求片订阅、个人网盘 302、Apple TV 配对、安全中心与活跃登录设备（零 `iframe` 嵌入）。
- **100% Mode B CSP 合规**：无外链字体、无内联脚本、无 Service Worker，同源默认直连。

## 本地开发与打包

> 环境要求：**Node.js >= 18**。首次运行前请先在仓库根目录执行 `npm ci && npm run build` 构建 `@yiyi/portal-sdk`。本主题默认开发端口为 `http://localhost:5177`。

```bash
npm ci
npm run dev:mock       # 离线 Mock 预览（测试账号：demo / tg2fa / mfa / admin，密码任意非空）
npm run dev            # 代理本地 YiYi 服务（默认 http://127.0.0.1:18080，可在 .env.local 修改）
npm run typecheck      # TypeScript 类型检查
npm run build:bundle   # 校验并生成 ../../examples/bundles/sakura-pastel.zip
```
