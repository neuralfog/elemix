import { MODES, expectFreed, open, remove, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('a removed component with an #effect on a store is freed', async ({
            page,
        }) => {
            await open(page, mode, 'leak-effect-app');
            expect(await track(page, 'leak-effect-app')).toHaveLength(1);
            await page.click('#increment');
            await expect(page).toHaveTitle('1 1');
            await remove(page, 'leak-effect-app');
            await expectFreed(page);
        });
    });
}
