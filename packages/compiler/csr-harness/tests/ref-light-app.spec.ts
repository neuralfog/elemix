import { expect, test } from '@playwright/test';

test('ref-light-app: :ref works in a light DOM component', async ({ page }) => {
    await page.goto('/view/ref-light-app');

    await page.locator('ref-light-app button.read').click();
    await expect(page.locator('ref-light-app .out')).toHaveText(
        'light-field:true:true',
    );
});
