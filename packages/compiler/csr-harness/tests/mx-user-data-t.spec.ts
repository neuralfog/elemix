import { expect, test } from './strict';

test('MxUserDataT: an element keeps its own data-t and its text holes stay live', async ({
    page,
}) => {
    await page.goto('/view/mx-user-data-t');
    const app = page.locator('mx-user-data-t');
    const full = app.locator('.full');
    await expect(full).toHaveText('AdaLovelace');
    await expect(full).toHaveAttribute('data-t', 'mine');

    await app.locator('#swap').click();
    await expect(full).toHaveText('LovelaceAda');
    await expect(full).toHaveAttribute('data-t', 'mine');

    await app.locator('#swap').click();
    await expect(full).toHaveText('AdaLovelace');
});
