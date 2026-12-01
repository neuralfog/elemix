import { expect, test } from '@playwright/test';

test.describe('ref-prop-app', () => {
    test('a ref passed as a prop receives the element the child binds', async ({
        page,
    }) => {
        await page.goto('/view/ref-prop-app');
        const out = page.locator('ref-prop-app .out');

        await page.locator('ref-prop-app button.read').click();
        await expect(out).toHaveText('INPUT.field');

        await page.locator('ref-prop-app button.focus').click();
        await expect(page.locator('ref-prop-field input.field')).toBeFocused();
    });

    test('a boxed value passed as a prop is shared: the child writes, the parent reads', async ({
        page,
    }) => {
        await page.goto('/view/ref-prop-app');
        const boxed = page.locator('ref-prop-app .boxed');

        await page.locator('ref-prop-app button.read-box').click();
        await expect(boxed).toHaveText('start');

        await page.locator('ref-prop-field button.write').click();
        await page.locator('ref-prop-app button.read-box').click();
        await expect(boxed).toHaveText('from child');
    });

    test('the ref prop is not rendered as an attribute', async ({ page }) => {
        await page.goto('/view/ref-prop-app');
        const field = page.locator('ref-prop-field');
        await expect(field).not.toHaveAttribute('input');
        await expect(field).not.toHaveAttribute('box');
    });
});
