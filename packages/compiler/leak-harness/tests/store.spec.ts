import { MODES, expectFreed, open, remove, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('components reading a store are freed while the store lives on', async ({
            page,
        }) => {
            await open(page, mode, 'leak-store-app');
            expect(
                await track(page, 'leak-store-app, leak-store-reader'),
            ).toHaveLength(3);
            await page.click('#increment');
            await expect(page.locator('leak-store-reader').first()).toHaveText(
                '1',
            );
            await remove(page, 'leak-store-app');
            await expectFreed(page);
        });
    });
}
