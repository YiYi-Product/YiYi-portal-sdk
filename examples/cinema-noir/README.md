# Cinema Noir（暗黑影院风示例主题）

深邃曜石黑（`#07080c`）、影院深红（`#e50914`）与奖项流金（`#f5c518`）配色的豪华私人影院主题：
- 登录页搭载实时 `yiyi.trending.listPosters()` 动态海报墙与暗角柔光，支持滑动切换「会员入场 / 注册激活 / 找回密码」。
- 门户采用顶部半透明影院导航栏（无侧边栏）、全屏 Hero 续播焦点卡、横向滚动海报观影与典藏片单条，以及带密码二次确认的客户端快速接入弹窗。
- 严格遵循 Mode B CSP（零外部字体、零内联脚本、零 Service Worker），可直接打包上传 `examples/bundles/cinema-noir.zip`。

## 本地运行与打包

```bash
npm install --registry=https://registry.npmjs.org
npm run dev:mock       # 离线预览（测试账号：demo / tg2fa / mfa / admin）
npm run dev            # 连接真实 YiYi 网关（配置 .env.local）
npm run build:bundle   # 构建并校验 ../../examples/bundles/cinema-noir.zip
```
