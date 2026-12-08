# Cyber Terminal（极客终端 HUD 风示例主题）

荧光终端黑（`#04090d`）、霓虹矩阵绿（`#00ff9c`）与电光青（`#00e5ff`）配色的硬核战术终端 HUD 门户主题：
- 登录页呈现终端自检启动序列（`> LINKING YIYI GATEWAY... [OK]`）与 CLI 风格表单（`USER>` / `PASS>`）。
- 用户门户内置可交互命令栏（`status` / `checkin` / `clients` / `ping` / `history` / `traffic` / `invite` / `account` / `open <module>` / `help` / `clear` / `logout`）、编号战术标签页（`[01] OVERVIEW`..`[07] MODULES`，100% 原生自绘 6 大重型模块、零 `iframe` 嵌入）以及 ASCII 信号强度延迟条（`[█████] 18ms`）。
- 严格遵循 Mode B CSP（零外部字体、零内联脚本、零 Service Worker），可直接打包上传 `examples/bundles/cyber-terminal.zip`。

## 本地运行与打包

> 环境要求：**Node.js >= 18**。首次运行前请先在仓库根目录执行 `npm ci && npm run build` 构建 `@yiyi/portal-sdk`。本主题默认开发端口为 `http://localhost:5177`。

```bash
npm ci
npm run dev:mock       # 离线预览（测试账号：demo / tg2fa / mfa / admin，密码任意非空）
npm run dev            # 连接真实 YiYi 网关（配置 .env.local）
npm run typecheck      # TypeScript 类型检查
npm run build:bundle   # 构建并校验 ../../examples/bundles/cyber-terminal.zip
```
