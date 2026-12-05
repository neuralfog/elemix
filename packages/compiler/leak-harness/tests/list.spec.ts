import { MODES, expectFreed, open, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test.describe('repeat', () => {
            test('a removed row is freed', async ({ page }) => {
                await open(page, mode, 'leak-list-app');
                expect(await track(page, '#row-1')).toEqual(['leak-row#row-1']);
                await page.click('#remove-first');
                await expect(page.locator('leak-row')).toHaveCount(4);
                await expectFreed(page);
            });

            test('every row is freed when the list is cleared', async ({
                page,
            }) => {
                await open(page, mode, 'leak-list-app');
                expect(await track(page, 'leak-row')).toHaveLength(5);
                await page.click('#clear');
                await expect(page.locator('leak-row')).toHaveCount(0);
                await expectFreed(page);
            });
        });
    });
}
