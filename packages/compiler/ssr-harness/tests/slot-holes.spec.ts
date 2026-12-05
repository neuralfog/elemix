import { expect, test } from '@playwright/test';

test.describe('SlotHolesApp', () => {
    test('every hole kind in slot content stays live', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'when, match and repeat inside slotted content stop updating after hydration',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/slot-holes-app');
        await page.waitForFunction(
            () =>
                !!customElements.get('slot-holes-app') &&
                !!customElements.get('slot-hole-card') &&
                !!customElements.get('slot-hole-badge'),
        );

        const app = page.locator('slot-holes-app');
        const outer = app.locator('slot-hole-card:not(.inner)');
        const heading = outer.locator('h2.heading').first();

        const expectCount = async (n: number) => {
            await expect(heading).toHaveText(`Count ${n}`);
            await expect(app.locator('.named')).toHaveText(String(n));
            await expect(app.locator('.text')).toHaveText(`Count is ${n}`);
            await expect(app.locator('.attr')).toHaveAttribute(
                'data-count',
                String(n),
            );
            await expect(app.locator('.prop-badge .badge')).toHaveText(
                `badge ${n}`,
            );
        };

        await expectCount(0);
        await expect(app.locator('.when-else')).toHaveText('hidden');
        await expect(app.locator('.when')).toHaveCount(0);
        await expect(app.locator('.tab')).toHaveText(['A']);
        await expect(app.locator('.list li')).toHaveText(['one']);
        await expect(app.locator('.direct')).toHaveText(['one']);
        await expect(app.locator('.cond-badge')).toHaveCount(0);
        await expect(app.locator('.inner-tab')).toHaveText('inner A');

        await app.locator('.bar .inc').click();
        await expectCount(1);

        await app.locator('.slotted-inc').click();
        await expectCount(2);

        await app.locator('.toggle').click();
        await expect(app.locator('.when')).toHaveText('shown');
        await expect(app.locator('.when-else')).toHaveCount(0);
        await expect(app.locator('.cond-badge .badge')).toHaveText('cond 2');

        await app.locator('.bar .inc').click();
        await expectCount(3);
        await expect(app.locator('.cond-badge .badge')).toHaveText('cond 3');

        await app.locator('.next').click();
        await expect(app.locator('.tab')).toHaveText(['B']);
        await expect(app.locator('.inner-tab')).toHaveText('inner B');

        await app.locator('.next').click();
        await expect(app.locator('.tab')).toHaveText(['C']);
        await expect(app.locator('.inner-tab')).toHaveText('inner C');

        await app.locator('.push').click();
        await expect(app.locator('.list li')).toHaveText(['one', 'item-2']);
        await expect(app.locator('.direct')).toHaveText(['one', 'item-2']);

        await app.locator('.toggle').click();
        await expect(app.locator('.when-else')).toHaveText('hidden');
        await expect(app.locator('.when')).toHaveCount(0);
        await expect(app.locator('.cond-badge')).toHaveCount(0);

        await app.locator('.bar .inc').click();
        await expectCount(4);
        await expect(app.locator('.tab')).toHaveText(['C']);
        await expect(app.locator('.list li')).toHaveText(['one', 'item-2']);
    });
});
