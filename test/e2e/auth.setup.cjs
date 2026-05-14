const { test, expect } = require('@playwright/test');

const ADMIN_USERNAME = process.env.E2E_ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'adminpwd';
const AUTH_FILE = './artifacts/.auth/admin.json';
const LOGIN_MAX_RETRY = Number(process.env.E2E_LOGIN_MAX_RETRY || '3');
const LOGIN_RETRY_WAIT_MS = Number(process.env.E2E_LOGIN_RETRY_WAIT_MS || '1500');
const LOGIN_WARMUP_MS = Number(process.env.E2E_LOGIN_WARMUP_MS || '1200');

const loginFailToast = /后台账号或者密码错误|登录失败|账号或密码错误|用户名或密码错误|login failed/i;

function loginPageInputs(page) {
  const usernameInput = page
    .locator(
      'input[name="username"], input[name="account"], input[placeholder*="账号"], input[placeholder*="用户名"], input[type="text"]'
    )
    .first();
  const passwordInput = page.locator('input[type="password"]').first();
  const loginButton = page.getByRole('button', { name: /登录|Login/i }).first();
  return { usernameInput, passwordInput, loginButton };
}

async function isLoginFailed(page) {
  const failToast = page.getByText(loginFailToast).first();
  return failToast.isVisible().catch(() => false);
}

async function tryLoginOnce(page) {
  const { usernameInput, passwordInput, loginButton } = loginPageInputs(page);

  await expect(usernameInput).toBeVisible({ timeout: 8000 });
  await expect(passwordInput).toBeVisible({ timeout: 8000 });
  await expect(loginButton).toBeVisible({ timeout: 8000 });

  await usernameInput.fill('');
  await passwordInput.fill('');
  await usernameInput.fill(ADMIN_USERNAME);
  await passwordInput.fill(ADMIN_PASSWORD);

  await loginButton.click();

  const urlSuccessPromise = page.waitForURL(/app\.html/, { timeout: 6000 }).then(() => true).catch(() => false);
  const failToastPromise = page.getByText(loginFailToast).first().waitFor({ state: 'visible', timeout: 6000 }).then(() => false).catch(() => null);

  const result = await Promise.race([urlSuccessPromise, failToastPromise]);
  if (result === true) {
    return true;
  }

  // race 两边都没给出确定结果时，再兜底看一次 URL
  return /app\.html/.test(page.url());
}

test('登录并缓存状态', async ({ page }) => {
  await page.goto('/login.html');
  await page.waitForLoadState('domcontentloaded');

  if (LOGIN_WARMUP_MS > 0) {
    await page.waitForTimeout(LOGIN_WARMUP_MS);
  }

  let success = false;
  let lastError = '';

  for (let attempt = 1; attempt <= LOGIN_MAX_RETRY; attempt += 1) {
    try {
      success = await tryLoginOnce(page);
      if (success) {
        break;
      }
      if (await isLoginFailed(page)) {
        lastError = '登录失败提示：后台账号或者密码错误/登录失败';
      } else {
        lastError = '登录后未跳转到 app.html';
      }
    } catch (err) {
      lastError = err && err.message ? err.message : String(err);
    }

    if (attempt < LOGIN_MAX_RETRY) {
      await page.goto('/login.html');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(LOGIN_RETRY_WAIT_MS);
    }
  }

  if (!success) {
    throw new Error(`登录失败，已重试 ${LOGIN_MAX_RETRY} 次。最后错误：${lastError}`);
  }

  await page.context().storageState({ path: AUTH_FILE });
});