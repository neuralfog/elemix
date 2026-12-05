import { expect, test } from '@playwright/test';

test.describe('HoverTipApp', () => {
    test('guarded branch never runs after its guard turns false', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'Content inside a when keeps running after its condition turns false and throws',
            },
        ],
    }, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto('/view/hover-tip-app');
        await page.waitForFunction(() => !!customElements.get('hover-tip-app'));

        const plot = page.locator('hover-tip-app .plot');
        const tip = page.locator('hover-tip-app .tip');
        const box = await plot.boundingBox();
        if (!box) throw new Error('plot has no box');
        const y = box.y + box.height / 2;

        await page.mouse.move(box.x + 5, y);
        await expect(tip.locator('.label')).toHaveText('Mon');
        await page.mouse.move(box.x + box.width / 3, y);
        await expect(tip.locator('.label')).toHaveText('Tue');
        await page.mouse.move(box.x + box.width - 5, y);
        await expect(tip.locator('.label')).toHaveText('Thu');
        await expect(tip.locator('.value')).toHaveText('25');

        await page.mouse.move(box.x + box.width + 200, y + 200);
        await expect(tip).toHaveCount(0);

        await page.locator('hover-tip-app .metric').click();
        await expect(page.locator('hover-tip-app .metric')).toHaveText('views');
        await expect(tip).toHaveCount(0);

        await page.mouse.move(box.x + box.width - 5, y);
        await expect(tip.locator('.value')).toHaveText('70');

        expect(errors).toEqual([]);
    });
});
