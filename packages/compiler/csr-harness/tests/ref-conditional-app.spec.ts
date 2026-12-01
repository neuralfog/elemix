import { expect, test } from '@playwright/test';

test('ref-conditional-app: a ref in a conditional branch follows the element the branch builds', async ({
    page,
}) => {
    await page.goto('/view/ref-conditional-app');
    const out = page.locator('ref-conditional-app .out');
    const probe = page.locator('ref-conditional-app button.probe');

    await probe.click();
    await expect(out).toHaveText('true:true:fresh');

    await page.locator('ref-conditional-app button.mark').click();
    await probe.click();
    await expect(out).toHaveText('true:true:yes');

    await page.locator('ref-conditional-app button.toggle').click();
    await expect(page.locator('ref-conditional-app .cond')).toHaveCount(0);

    await page.locator('ref-conditional-app button.toggle').click();
    await expect(page.locator('ref-conditional-app .cond')).toHaveCount(1);
    await probe.click();
    await expect(out).toHaveText('true:true:fresh');
});
