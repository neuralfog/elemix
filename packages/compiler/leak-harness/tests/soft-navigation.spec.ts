import { expectFreed, track } from './leak';
import { expect, test } from './strict';

test.describe('soft navigation', () => {
    test('the previous page is freed after navigating away', async ({
        page,
    }) => {
        await page.goto('/nav-a');
        await page.waitForFunction(() => !!customElements.get('leak-nav-a'));
        expect(await track(page, 'leak-nav-a, leak-leaf')).toHaveLength(3);
        await page.click('#to-b');
        await expect(page.locator('#page-b')).toBeVisible();
        await expectFreed(page);
    });

    test('a page visited twice is freed both times', async ({ page }) => {
        await page.goto('/nav-a');
        await page.waitForFunction(() => !!customElements.get('leak-nav-a'));
        await page.click('#to-b');
        await expect(page.locator('#page-b')).toBeVisible();
        expect(await track(page, 'leak-nav-b, leak-leaf')).toHaveLength(3);
        await page.click('#to-a');
        await expect(page.locator('#page-a')).toBeVisible();
        expect(await track(page, 'leak-nav-a, leak-leaf')).toHaveLength(3);
        await page.click('#to-b');
        await expect(page.locator('#page-b')).toBeVisible();
        await page.click('#to-a');
        await expect(page.locator('#page-a')).toBeVisible();
        await page.click('#to-b');
        await expect(page.locator('#page-b')).toBeVisible();
        await page.click('#to-a');
        await expect(page.locator('#page-a')).toBeVisible();
        await expectFreed(page);
    });
});
