import { expect, test } from '@playwright/test';

const ready = (page: import('@playwright/test').Page): Promise<unknown> =>
    page.waitForFunction(() => !!customElements.get('nav-link'), undefined, {
        timeout: 10_000,
    });

const softNavSupported = (
    page: import('@playwright/test').Page,
): Promise<boolean> =>
    page.evaluate(() => typeof document.body.setHTMLUnsafe === 'function');

test.describe('view-data soft navigation', () => {
    test('SSR renders the viewData-driven body for each route', async ({
        page,
    }) => {
        const a = await page.goto('/vd-nav-a');
        expect((await a?.text()) ?? '').toContain('Alpha');
        const b = await page.goto('/vd-nav-b');
        expect((await b?.text()) ?? '').toContain('Beta');
    });

    test('viewData-driven body updates after soft-nav to the same view with new data', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    "After a client side navigation to the same view, the page keeps showing the previous page's data",
            },
        ],
    }, async ({ page }) => {
        await page.goto('/vd-nav-a');
        await ready(page);
        test.skip(!(await softNavSupported(page)), 'setHTMLUnsafe unsupported');

        await expect(page.locator('#page')).toHaveText('Alpha');

        await page.click('#to-b');
        await page.waitForFunction(() => location.pathname === '/vd-nav-b');

        await expect(page.locator('#page')).toHaveText('Beta');
    });

    test('back/forward keeps the viewData-driven body in sync', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    "After a client side navigation to the same view, the page keeps showing the previous page's data",
            },
        ],
    }, async ({ page }) => {
        await page.goto('/vd-nav-a');
        await ready(page);
        test.skip(!(await softNavSupported(page)), 'setHTMLUnsafe unsupported');

        await page.click('#to-b');
        await page.waitForFunction(() => location.pathname === '/vd-nav-b');
        await expect(page.locator('#page')).toHaveText('Beta');

        await page.goBack();
        await page.waitForFunction(() => location.pathname === '/vd-nav-a');
        await expect(page.locator('#page')).toHaveText('Alpha');
    });
});
