import { expect, test } from '@playwright/test';

test.describe('NestedRegionApp', () => {
    test('a nested region after filled sibling regions stays live', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A conditional or list nested after other filled regions stops updating after hydration',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/nested-region-app');
        await page.waitForFunction(
            () =>
                !!customElements.get('nested-region-app') &&
                !!customElements.get('slot-hole-badge'),
        );

        const app = page.locator('nested-region-app');
        const expectCount = async (n: number) => {
            await expect(app.locator('.lead')).toHaveText(String(n));
            await expect(app.locator('.tail')).toHaveText(String(n));
            await expect(app.locator('.tail')).toHaveAttribute(
                'data-count',
                String(n),
            );
        };

        await expectCount(0);
        await expect(app.locator('.plain')).toHaveCount(1);
        await expect(app.locator('.seated .badge')).toHaveText('seat 0');
        await expect(app.locator('.list li')).toHaveText(['one', 'two']);

        await app.locator('.inc').click();
        await expectCount(1);
        await expect(app.locator('.seated .badge')).toHaveText('seat 1');

        await app.locator('.push').click();
        await expect(app.locator('.list li')).toHaveText([
            'one',
            'two',
            'item-3',
        ]);

        await app.locator('.toggle').click();
        await expect(app.locator('.plain')).toHaveCount(0);
        await expect(app.locator('.seated')).toHaveCount(0);

        await app.locator('.inc').click();
        await expectCount(2);

        await app.locator('.toggle').click();
        await expect(app.locator('.plain')).toHaveCount(1);
        await expect(app.locator('.seated .badge')).toHaveText('seat 2');
        await expect(app.locator('.list li')).toHaveText([
            'one',
            'two',
            'item-3',
        ]);
    });
});
