import { MODES, expectFreed, open, remove, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('a removed component with primitive and object #state is freed', async ({
            page,
        }) => {
            await open(page, mode, 'leak-state-app');
            expect(await track(page, 'leak-state-app')).toHaveLength(1);
            await page.click('#change');
            await expect(page.locator('leak-state-app span')).toHaveText(
                '3 Grace',
            );
            await remove(page, 'leak-state-app');
            await expectFreed(page);
        });
    });
}
