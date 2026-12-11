import type { Page } from '@playwright/test';
import { expect, test } from './strict';

const colors = {
    a: 'rgb(255, 0, 0)',
    b: 'rgb(0, 0, 255)',
    c: 'rgb(0, 128, 0)',
    d: 'rgb(128, 0, 128)',
    e: 'rgb(255, 165, 0)',
};

const check = async (page: Page): Promise<void> => {
    for (const [cls, color] of Object.entries(colors)) {
        const host = 'abc'.includes(cls) ? 'mx-sheets-card' : 'mx-child-card';
        await expect(page.locator(`${host} .${cls}`)).toHaveCSS('color', color);
    }
};

test.describe('MxSsrStyles: server rendered styles', () => {
    test.describe('with JavaScript off', () => {
        test.use({ javaScriptEnabled: false });

        test('arrays, extra #styles fields and base classes all apply', async ({
            page,
        }) => {
            await page.goto('/mx-ssr-styles');
            await check(page);
        });
    });

    test('the same styles hold after hydration', async ({ page }) => {
        await page.goto('/mx-ssr-styles');
        await page.waitForFunction(() => !!customElements.get('mx-child-card'));
        await check(page);
    });
});
