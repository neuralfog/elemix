import { expect, test } from '@playwright/test';

test.describe('ref-state-app', () => {
    test('a ref kept in #state still hands back a usable element', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A ref kept in #state returns a wrapped object instead of the element',
            },
        ],
    }, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto('/view/ref-state-app');

        await page.locator('ref-state-app button.focus').click();
        await expect(page.locator('ref-state-app input.field')).toBeFocused();

        await page.locator('ref-state-app button.measure').click();
        const width = await page
            .locator('ref-state-app input.field')
            .evaluate((el) => (el as HTMLElement).offsetWidth);
        expect(width).toBeGreaterThan(0);
        await expect(page.locator('ref-state-app .width')).toHaveText(
            String(width),
        );

        expect(errors).toEqual([]);
    });

    test('a ref kept in #state holds the element itself', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A ref kept in #state returns a wrapped object instead of the element',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/view/ref-state-app');
        await page.locator('ref-state-app button.compare').click();
        await expect(page.locator('ref-state-app .same')).toHaveText('true');
    });
});
