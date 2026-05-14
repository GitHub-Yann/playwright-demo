# Agent 网关联调自动化（test）

## 目录说明
- `package.json`：测试依赖与脚本
- `playwright.config.cjs`：Playwright 配置
- `scripts/run-agent-gateway-e2e.cjs`：一键启动前后端 + 跑测试
- `e2e/agent-gateway.spec.cjs`：示例冒烟用例
- `artifacts/`：报告、trace、失败截图/视频输出目录

## 首次安装
在 `test` 目录执行：

```bash
pnpm install
pnpm run install:browsers
```

## 一键运行（推荐）

```bash
pnpm run e2e:agent-gateway
```

该命令会：
1. 启动后端（默认 `maya-server` 目录的 `npm start`）
2. 等待后端就绪（默认检测 `7511` 端口）
3. 启动前端（默认 `public` 目录的 `npm start`）
4. 等待前端就绪（默认检测 `7510` 端口）
5. 执行 Playwright 用例
6. 自动关闭前后端进程

默认是有头模式（会打开浏览器窗口，便于观察操作过程）。
默认会先执行 `auth.setup.cjs` 访问登录页，使用 `admin / adminpwd` 登录并缓存登录态；
后续业务用例直接复用该登录态，不再重复登录。

## 你需要改的地方（非常重要）
编辑 `scripts/run-agent-gateway-e2e.cjs`：
- `frontendStartCommand`
- `backendStartCommand`
- `frontendUrl`
- `frontendReadyResource`
- `backendReadyResource`

如果你不想改文件，也可以用环境变量覆盖：

```bash
# Windows PowerShell
$env:E2E_FRONTEND_CMD=\"npm start\"
$env:E2E_BACKEND_CMD=\"npm start\"
$env:E2E_FRONTEND_URL=\"http://localhost:7510\"
$env:E2E_FRONTEND_READY=\"tcp:7510\"
$env:E2E_BACKEND_READY=\"tcp:7511\"
$env:E2E_HEADED=\"true\"
$env:E2E_ADMIN_USER=\"admin\"
$env:E2E_ADMIN_PASSWORD=\"adminpwd\"
$env:E2E_STEP_PAUSE_MS=\"400\"
$env:E2E_DRAWER_STAY_MS=\"1500\"
$env:E2E_LOGIN_MAX_RETRY=\"3\"
$env:E2E_LOGIN_RETRY_WAIT_MS=\"1500\"
$env:E2E_LOGIN_WARMUP_MS=\"1200\"
pnpm run e2e:agent-gateway
```

如果要切回无头模式：

```bash
$env:E2E_HEADED=\"false\"
pnpm run e2e:agent-gateway
```

Mac/Linux 示例：

```bash
E2E_FRONTEND_CMD=\"npm start\" \
E2E_BACKEND_CMD=\"npm start\" \
E2E_FRONTEND_URL=\"http://localhost:7510\" \
E2E_FRONTEND_READY=\"tcp:7510\" \
E2E_BACKEND_READY=\"tcp:7511\" \
E2E_HEADED=\"true\" \
E2E_ADMIN_USER=\"admin\" \
E2E_ADMIN_PASSWORD=\"adminpwd\" \
E2E_STEP_PAUSE_MS=\"400\" \
E2E_DRAWER_STAY_MS=\"1500\" \
E2E_LOGIN_MAX_RETRY=\"3\" \
E2E_LOGIN_RETRY_WAIT_MS=\"1500\" \
E2E_LOGIN_WARMUP_MS=\"1200\" \
pnpm run e2e:agent-gateway
```

## 报告查看
测试完成后打开：
- `test/artifacts/html-report/index.html`

## 登录态复用机制
- `e2e/auth.setup.cjs`：仅负责登录并写入 `artifacts/.auth/admin.json`
- `e2e/*.spec.cjs`：通过 `storageState` 复用登录态
- 有头模式下，先看到一次“登录初始化窗口”是预期行为

## 控制台编码（已内置）
- 脚本已内置跨平台 UTF-8 输出策略：
- Windows：子进程启动前自动执行 `chcp 65001`
- 通用：注入 `PYTHONUTF8=1`、`PYTHONIOENCODING=utf-8`、`LANG/LC_ALL=UTF-8`
- 目标是尽量避免日志乱码；若你本机终端仍有乱码，建议把终端字体切换为支持中文的等宽字体。

## 下一步建议
1. 给关键按钮/输入框补 `data-testid`，降低 selector 脆弱性。
2. 把“查询、新增、编辑、删除、中间件配置保存”都补成独立用例。
3. 接入 CI：PR 跑冒烟，主干跑全量。
