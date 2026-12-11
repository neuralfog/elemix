import { expect, test } from './strict';

test('MxTwoCards: several components in one file render and stay live', async ({
    page,
}) => {
    await page.goto('/view/mx-two-cards');
    const first = page.locator('mx-first-card');
    const second = page.locator('mx-second-card');
    await expect(first.locator('.first')).toHaveText('first');
    await expect(second.locator('.second')).toHaveText('second');

    await first.locator('#flip-first').click();
    await expect(first.locator('.first')).toHaveText('');
    await expect(second.locator('.second')).toHaveText('second');

    await second.locator('#flip-second').click();
    await expect(second.locator('.second')).toHaveText('');

    await first.locator('#flip-first').click();
    await expect(first.locator('.first')).toHaveText('first');
});
