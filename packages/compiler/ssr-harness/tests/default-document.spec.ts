import { expect, test } from './strict';

test.describe('DefaultDocument', () => {
    test('a page without its own #document is wrapped in the default document', async ({
        page,
    }) => {
        const response = await page.goto('/counter-app');
        const html = (await response?.text()) ?? '';
        expect(html.startsWith('<!doctype html>')).toBe(true);
        expect(html).toContain('<html lang="en">');
        expect(html).toContain('</body></html>');
        expect(html).not.toContain('<slot></slot>');
        expect(html.match(/<html/g)).toHaveLength(1);

        const mode = await page.evaluate(() => document.compatMode);
        expect(mode).toBe('CSS1Compat');

        await page.waitForFunction(() => !!customElements.get('counter-app'));
        const button = page.locator('body > counter-app button');
        await expect(button).toHaveText('count is 0');
        await button.click();
        await expect(button).toHaveText('count is 1');
    });

    test('a page with its own #document keeps it', async ({ page }) => {
        const response = await page.goto('/document-page-app');
        const html = (await response?.text()) ?? '';
        expect(html.match(/<html/g)).toHaveLength(1);
        expect(html).toContain('<document-chrome id="chrome"');
        await expect(page).toHaveTitle('Harness Document');
    });
});
