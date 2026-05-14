const { test, expect } = require('@playwright/test');

const STEP_PAUSE_MS = Number(process.env.E2E_STEP_PAUSE_MS || '1000');
const DRAWER_STAY_MS = Number(process.env.E2E_DRAWER_STAY_MS || '1200');

const unique = `${Date.now()}`;
const routeName = `e2e-agent-route-${unique}`;
const updatedPredicate = `{"Path":"/agent/e2e-test/updated/**"}`;
const initialPredicate = `{"Path":"/agent/e2e-test/**"}`;

async function stepPause(page) {
  if (STEP_PAUSE_MS > 0) {
    await page.waitForTimeout(STEP_PAUSE_MS);
  }
}

function drawerLocator(page) {
  return page.locator('.route-management-detail:visible').last();
}

function queryRouteNameInput(page) {
  // 仅在查询区定位“路由名称”输入框，避免命中匹配规则或抽屉内输入框
  const searchArea = page.locator('main').locator('.hr-search-area-flex, [class*="search-area"]').first();
  const routeNameField = searchArea
    .locator(':scope > div, :scope .hr-search-area-flex-condition, :scope [class*="condition"]')
    .filter({ hasText: /^路由名称$/ })
    .first();
  return routeNameField.locator('input[placeholder="请输入"]').first();
}

async function gotoGatewayPage(page) {
  await page.goto('/app.html#/agent/gateway');
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveURL(/#\/agent\/gateway/, { timeout: 8000 });
  await expect(page.locator('.ai-product-table-container')).toBeVisible({ timeout: 8000 });
}

async function clickButton(pageOrScope, name) {
  const btn = pageOrScope.getByRole('button', { name }).first();
  await expect(btn).toBeVisible({ timeout: 8000 });
  await expect(btn).toBeEnabled({ timeout: 8000 });
  await btn.click();
}

async function resetSearch(page) {
  const btn = page.getByRole('button', { name: '重置' }).first();
  if (await btn.isVisible()) {
    await btn.click();
    await stepPause(page);
  }
}

async function searchByRouteName(page, name) {
  const input = queryRouteNameInput(page);
  await expect(input).toBeVisible({ timeout: 8000 });
  await input.fill(name);
  await expect(input).toHaveValue(name, { timeout: 2000 });
  await stepPause(page);
  await clickButton(page, '查询');
  await stepPause(page);
}

function drawerSelectInputs(drawer) {
  // 基于 public/src/modules/agent/gateway/detail/detail.tsx 固定顺序
  // 0: 数据中心, 1: 环境, 2: 关联网关
  return drawer.locator('input[placeholder="请选择"]');
}

function drawerTextInputs(drawer) {
  // 基于 detail.tsx 固定顺序
  // 0: 路由名称, 1: 匹配规则
  return drawer.locator('input[placeholder="请输入"]');
}

async function selectFirstOptionFromDropdown(page) {
  const option = page
    .locator(
      '.pdr-select-dropdown:visible [role="option"], .pdr-select-popup:visible [role="option"], [role="listbox"]:visible [role="option"], [role="menu"]:visible [role="menuitem"], [role="dialog"]:visible [role="listitem"], [role="list"]:visible [role="listitem"]'
    )
    .first();

  // 优先点首个可见选项；若前端库渲染结构不可匹配，则用键盘选择第一项兜底
  const visible = await option.isVisible().catch(() => false);
  if (visible) {
    await option.click();
  } else {
    await page.keyboard.press('ArrowDown');
    await stepPause(page);
    await page.keyboard.press('Enter');
  }
  await stepPause(page);
}

async function selectByIndex(page, drawer, index) {
  const selectInput = drawerSelectInputs(drawer).nth(index);
  await expect(selectInput).toBeVisible({ timeout: 8000 });
  await selectInput.click();
  await stepPause(page);
  await selectFirstOptionFromDropdown(page);
}

async function fillByIndex(drawer, index, value) {
  const input = drawerTextInputs(drawer).nth(index);
  await expect(input).toBeVisible({ timeout: 8000 });
  await input.fill(value);
}

async function assertRowExistsByRouteName(page, name) {
  const rowCell = page.locator('.ai-product-table-container').getByText(name, { exact: true }).first();
  await expect(rowCell).toBeVisible({ timeout: 8000 });
}

async function openRowAction(page, routeNameText, actionName) {
  const cell = page.locator('.ai-product-table-container').getByText(routeNameText, { exact: true }).first();
  await expect(cell).toBeVisible({ timeout: 8000 });
  const row = cell.locator('xpath=ancestor::*[@role="listitem" or self::li or self::tr][1]').first();
  await expect(row).toBeVisible({ timeout: 8000 });
  const actionBtn = row.getByRole('button', { name: actionName }).first();
  await expect(actionBtn).toBeVisible({ timeout: 8000 });
  await actionBtn.click();
  await stepPause(page);
}

test.describe.serial('Agent网关路由 CRUD 联调', () => {
  test('1. 新增路由', async ({ page }) => {
    await gotoGatewayPage(page);
    await resetSearch(page);

    await clickButton(page, '新增');
    await stepPause(page);

    const drawer = drawerLocator(page);
    await expect(drawer).toBeVisible({ timeout: 8000 });

    await selectByIndex(page, drawer, 0); // 数据中心
    await selectByIndex(page, drawer, 1); // 环境
    await fillByIndex(drawer, 0, routeName); // 路由名称
    await selectByIndex(page, drawer, 2); // 关联网关
    await fillByIndex(drawer, 1, initialPredicate); // 匹配规则
    // 路由状态在 detail.tsx 为 autoSelect，新增场景可不显式选择

    if (DRAWER_STAY_MS > 0) {
      await page.waitForTimeout(DRAWER_STAY_MS);
    }

    await clickButton(drawer, '确定');
    await stepPause(page);
    await expect(drawer).toBeHidden({ timeout: 8000 });

    await searchByRouteName(page, routeName);
    await assertRowExistsByRouteName(page, routeName);
  });

  test('2. 修改路由', async ({ page }) => {
    await gotoGatewayPage(page);
    await searchByRouteName(page, routeName);
    await assertRowExistsByRouteName(page, routeName);

    await openRowAction(page, routeName, '编辑');

    const drawer = drawerLocator(page);
    await expect(drawer).toBeVisible({ timeout: 8000 });

    await fillByIndex(drawer, 1, updatedPredicate); // 匹配规则

    if (DRAWER_STAY_MS > 0) {
      await page.waitForTimeout(DRAWER_STAY_MS);
    }

    await clickButton(drawer, '确定');
    await stepPause(page);
    await expect(drawer).toBeHidden({ timeout: 8000 });

    await searchByRouteName(page, routeName);
    await assertRowExistsByRouteName(page, routeName);
    await expect(page.getByText(updatedPredicate, { exact: false })).toBeVisible({ timeout: 8000 });
  });

  test('3. 查询路由', async ({ page }) => {
    await gotoGatewayPage(page);
    await searchByRouteName(page, routeName);
    await assertRowExistsByRouteName(page, routeName);
  });

  test('4. 删除路由', async ({ page }) => {
    await gotoGatewayPage(page);
    await searchByRouteName(page, routeName);
    await assertRowExistsByRouteName(page, routeName);

    await openRowAction(page, routeName, '删除');

    const confirmBtn = page.getByRole('button', { name: '确定' }).last();
    await expect(confirmBtn).toBeVisible({ timeout: 8000 });
    await confirmBtn.click();
    await stepPause(page);

    await searchByRouteName(page, routeName);
    await expect(page.locator('.ai-product-table-container').getByText(routeName, { exact: true })).toHaveCount(0, { timeout: 8000 });
  });
});
