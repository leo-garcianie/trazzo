import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** What every page must meet: GE-4 and GE-5. */
export async function checkPage(page: Page) {
  // While a page loads it has no title yet.
  await expect(page).toHaveTitle(/./);
  // As tall as what it has: the bar of a phone covers a part of the page, but
  // whoever scrolls can see it.
  const { width, height } = page.viewportSize()!;
  const all = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.max(height, all) });
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  await page.setViewportSize({ width, height });
  expect(violations).toEqual([]);
  // Not `innerWidth`: a phone makes it wider when something does not fit.
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(wide, 'it scrolls sideways').toBeLessThanOrEqual(width);
}
