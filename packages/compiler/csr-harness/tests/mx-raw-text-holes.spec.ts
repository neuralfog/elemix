import { expect, test } from './strict';

test('MxRawTextHoles: title and textarea with several holes render and update', async ({
    page,
}) => {
    await page.goto('/view/mx-raw-text-holes');
    const app = page.locator('mx-raw-text-holes');
    const title = app.locator('title');
    const area = app.locator('textarea');
    await expect(title).toHaveText('Ada | Lovelace');
    await expect(area).toHaveValue('Ada | Lovelace');

    await app.locator('#swap').click();
    await expect(title).toHaveText('Lovelace | Ada');
    await expect(area).toHaveValue('Lovelace | Ada');
});
