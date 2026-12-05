import { MODES, expectFreed, open, track } from './leak';
import { expect, test } from './strict';

for (const mode of MODES) {
    test.describe(mode, () => {
        test.describe('conditionals', () => {
            test('a when branch is freed when it turns off', async ({
                page,
            }) => {
                await open(page, mode, 'leak-conditional-app');
                expect(await track(page, '#when-branch')).toHaveLength(1);
                await page.click('#toggle-when');
                await expect(page.locator('#when-branch')).toHaveCount(0);
                await expectFreed(page);
            });

            test('a choose branch is freed when another one is chosen', async ({
                page,
            }) => {
                await open(page, mode, 'leak-conditional-app');
                expect(await track(page, '#choose-first')).toHaveLength(1);
                await page.click('#toggle-choose');
                await expect(page.locator('#choose-other')).toHaveCount(1);
                await expectFreed(page);
            });

            test('a match branch is freed when the value changes', async ({
                page,
            }) => {
                await open(page, mode, 'leak-conditional-app');
                expect(await track(page, '#match-a')).toHaveLength(1);
                await page.click('#toggle-match');
                await expect(page.locator('#match-b')).toHaveCount(1);
                await expectFreed(page);
            });

            test('branches created on the client are freed too', async ({
                page,
            }) => {
                await open(page, mode, 'leak-conditional-app');
                await page.click('#toggle-when');
                await page.click('#toggle-when');
                expect(await track(page, '#when-branch')).toHaveLength(1);
                await page.click('#toggle-when');
                await expect(page.locator('#when-branch')).toHaveCount(0);
                await expectFreed(page);
            });
        });
    });
}
