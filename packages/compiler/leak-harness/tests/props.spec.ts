import { MODES, alive, expectFreed, open, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test('a removed child is freed while the parent keeps the object it passed', async ({
            page,
        }) => {
            await open(page, mode, 'leak-props-app');
            expect(await track(page, 'leak-prop-child')).toHaveLength(1);
            await page.click('#rename');
            await expect(page.locator('leak-prop-child')).toHaveText('Ada!');
            await page.click('#hide');
            await expect(page.locator('leak-prop-child')).toHaveCount(0);
            await expectFreed(page);

            await track(page, 'leak-props-app');
            await page.click('#rename');
            await expect(page.locator('#rename')).toHaveText('Ada!!');
            expect(await alive(page)).toEqual(['leak-props-app']);
        });
    });
}
