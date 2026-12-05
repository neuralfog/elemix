import { MODES, alive, open, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('components still on the page are not collected', async ({
            page,
        }) => {
            await open(page, mode, 'leak-component-app');
            const tracked = await track(page, 'leak-component-app, leak-leaf');
            expect(tracked).toHaveLength(4);
            await page.waitForTimeout(100);
            expect(await alive(page)).toEqual(tracked);
        });
    });
}
