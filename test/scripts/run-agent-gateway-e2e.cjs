const path = require('path');
const { spawn } = require('child_process');
const waitOn = require('wait-on');
const kill = require('tree-kill');
const isWindows = process.platform === 'win32';

const rootDir = path.resolve(__dirname, '..');
const frontendDir = path.resolve(rootDir, '..', 'public');
const backendDir = path.resolve(rootDir, '..', 'maya-server');

// TODO: 按你的真实命令修改
const frontendStartCommand = process.env.E2E_FRONTEND_CMD || 'npm start';
const backendStartCommand = process.env.E2E_BACKEND_CMD || 'npm start';

const frontendUrl = process.env.E2E_FRONTEND_URL || 'http://localhost:7510';
const frontendReadyResource = process.env.E2E_FRONTEND_READY || 'tcp:7510';
const backendReadyResource = process.env.E2E_BACKEND_READY || 'tcp:7511';
const headed = (process.env.E2E_HEADED || 'true').toLowerCase() !== 'false';

function startProcess(command, cwd, name) {
  const cmd = isWindows ? `chcp 65001>nul && ${command}` : command;
  const child = spawn(cmd, {
    cwd,
    shell: true,
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
      LANG: process.env.LANG || 'en_US.UTF-8',
      LC_ALL: process.env.LC_ALL || 'en_US.UTF-8'
    }
  });

  child.on('exit', (code) => {
    if (code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

function stopProcess(child, name) {
  return new Promise((resolve) => {
    if (!child || !child.pid) return resolve();
    kill(child.pid, 'SIGTERM', (err) => {
      // 进程已退出时，Windows 下 taskkill 常返回“未找到进程”，这里不影响流程，直接忽略
      resolve();
    });
  });
}

async function main() {
  let frontend;
  let backend;
  let testProc;

  try {
    console.log('[runner] starting backend..................................................................');
    backend = startProcess(backendStartCommand, backendDir, 'backend');

    console.log('[runner] waiting backend ready............................................................');
    await waitOn({
      resources: [backendReadyResource],
      timeout: 180000,
      interval: 1000,
      validateStatus: (status) => status >= 200 && status < 500
    });

    console.log('[runner] starting frontend..................................................................');
    frontend = startProcess(frontendStartCommand, frontendDir, 'frontend');

    console.log('[runner] waiting frontend ready.............................................................');
    await waitOn({
      resources: [frontendReadyResource],
      timeout: 180000,
      interval: 1000
    });

    console.log('[runner] running playwright tests...........................................................');
    const testCmd = headed ? 'pnpm run e2e --headed' : 'pnpm run e2e';
    const wrappedTestCmd = isWindows ? `chcp 65001>nul && ${testCmd}` : testCmd;
    testProc = spawn(wrappedTestCmd, {
      cwd: rootDir,
      shell: true,
      stdio: 'inherit',
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONUTF8: '1',
        PYTHONIOENCODING: 'utf-8',
        LANG: process.env.LANG || 'en_US.UTF-8',
        LC_ALL: process.env.LC_ALL || 'en_US.UTF-8',
        E2E_BASE_URL: frontendUrl
      }
    });

    const code = await new Promise((resolve) => testProc.on('exit', resolve));
    process.exitCode = code;
  } catch (err) {
    console.error('[runner] failed:', err.message || err);
    process.exitCode = 1;
  } finally {
    await stopProcess(testProc, 'playwright');
    await stopProcess(frontend, 'frontend');
    await stopProcess(backend, 'backend');
  }
}

main();
