# Cinema Noir（暗黑影院风示例主题）

深邃曜石黑（`#07080c`）、影院深红（`#e50914`）与奖项流金（`#f5c518`）配色的豪华私人影院主题：
- 登录页搭载实时 `yiyi.trending.listPosters()` 动态海报墙与暗角柔光，支持滑动切换「会员入场 / 注册激活 / 找回密码」。
- 门户采用顶部半透明影院导航栏（无侧边栏）、全屏 Hero 续播焦点卡、横向滚动海报观影与典藏片单条，以及带密码二次确认的客户端快速接入弹窗。
- 全量原生自绘 6 大重型模块（暗黑影院风网页播放器、追更与求片订阅、个人网盘 302、Apple TV 配对、安全中心与活跃登录设备，零 `iframe` 嵌入）。
- 严格遵循 Mode B CSP（零外部字体、零内联脚本、零 Service Worker），可直接打包上传 `examples/bundles/cinema-noir.zip`。

## 本地运行与打包

> 环境要求：**Node.js >= 18**。首次运行前请先在仓库根目录执行 `npm ci && npm run build` 构建 `@yiyi/portal-sdk`。本主题默认开发端口为 `http://localhost:5176`。

```bash
npm ci
npm run dev:mock       # 离线预览（测试账号：demo / tg2fa / mfa / admin，密码任意非空）
npm run dev            # 连接真实 YiYi 网关（配置 .env.local）
npm run typecheck      # TypeScript 类型检查
npm run build:bundle   # 构建并校验 ../../examples/bundles/cinema-noir.zip
```
