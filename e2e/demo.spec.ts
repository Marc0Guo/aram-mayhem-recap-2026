import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'

for (const destination of ['summary', 'report'] as const) {
  test(`a fresh profile can preview ${destination} in one click`, async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aram-e2e-preview-'))
    const app = await electron.launch({
      args: ['.'],
      env: { ...process.env, ARAM_WRAPPED_MODE: 'real', ARAM_WRAPPED_OFFLINE: '1', ARAM_WRAPPED_DATA_DIR: dataDir }
    })
    try {
      const page = await app.firstWindow()
      await page.getByTestId(`nav-${destination}`).click()
      await page.getByTestId('preview-demo').click()
      if (destination === 'summary') {
        await expect(page.getByTestId('hero-games')).toContainText('12')
        await expect(page.getByTestId('notice-demo-only')).toBeVisible()
      } else {
        await expect(page.getByTestId('story-frame')).toBeVisible()
      }
      await expect(page).toHaveURL(new RegExp(`#/${destination}$`))
      await expect(page.getByTestId('preview-demo')).toHaveCount(0)
      expect(fs.existsSync(path.join(dataDir, 'demo', 'data', 'wrapped.sqlite'))).toBe(true)
    } finally {
      await app.close()
      fs.rmSync(dataDir, { recursive: true, force: true })
    }
  })
}

test('offline demo shows 12 stored matches', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aram-e2e-'))
  const app = await electron.launch({
    args: ['.'],
    env: {
      ...process.env,
      ARAM_WRAPPED_MODE: 'demo',
      ARAM_WRAPPED_OFFLINE: '1',
      ARAM_WRAPPED_DATA_DIR: dataDir,
      ARAM_WRAPPED_FORCE_SCALE: '1'
    }
  })
  try {
    const page = await app.firstWindow()
    await page.getByTestId('nav-summary').click()
    await expect(page.getByTestId('hero-games')).toContainText('12', { timeout: 20000 })
    await expect(page.getByText('58.3% WR', { exact: true })).toBeVisible()
    await expect(page.getByTestId('mode-badge')).toContainText('演示')
    await expect(page.getByTestId('notice-demo-only')).toBeVisible()
    await page.getByTestId('preset-custom').click()
    await page.getByTestId('custom-start').fill('2020-01-01')
    await page.getByTestId('custom-end').fill('2020-01-02')
    await expect(page.getByTestId('notice-no-matches-in-range')).toBeVisible()
  } finally {
    await app.close()
    fs.rmSync(dataDir, { recursive: true, force: true })
  }
})
