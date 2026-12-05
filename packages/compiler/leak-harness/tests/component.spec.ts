import { MODES, expectFreed, open, remove, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('a removed component and its children are freed', async ({
            page,
        }) => {
            await open(page, mode, 'leak-component-app');
            expect(
                await track(page, 'leak-component-app, leak-leaf'),
            ).toHaveLength(4);
            await page.locator('leak-leaf button').first().click();
            await remove(page, 'leak-component-app');
            await expectFreed(page);
        });
    });
}
