import { expect, test } from '@playwright/test';

test('ref-forward-app: a ref forwarded through two components reaches the innermost element', async ({
    page,
}) => {
    await page.goto('/view/ref-forward-app');

    await page.locator('ref-forward-app button.read').click();
    await expect(page.locator('ref-forward-app .out')).toHaveText(
        'INPUT.field',
    );

    await page.locator('ref-forward-app button.focus').click();
    await expect(page.locator('ref-prop-field input.field')).toBeFocused();
});
