import { expect, test } from '@playwright/test';

test.describe('RefMixedApp', () => {
    test('served markup keeps the bound attributes and no ref attribute', async ({
        page,
    }) => {
        const response = await page.goto('/ref-mixed-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('data-tone="calm"');
        expect(served).toContain('<circle');
        expect(served).not.toMatch(/\sref=/);
    });

    test('after hydration refs sit beside attribute and event bindings, across a conditional and in SVG', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'Hydration crashes on an empty conditional that sits between spaces',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/ref-mixed-app');
        await page.waitForFunction(() => !!customElements.get('ref-mixed-app'));
        const out = page.locator('ref-mixed-app .out');

        await page.locator('ref-mixed-app button.first').click();
        await expect(page.locator('ref-mixed-app .clicks')).toHaveText('1');

        await page.locator('ref-mixed-app button.probe').click();
        await expect(out).toHaveText('first:calm last:calm circle:true');

        await page.locator('ref-mixed-app button.last').click();
        await expect(page.locator('ref-mixed-app .panel')).toHaveCount(1);
        await page.locator('ref-mixed-app button.probe').click();
        await expect(out).toHaveText('first:loud last:loud circle:true');

        await page.locator('ref-mixed-app button.first').click();
        await expect(page.locator('ref-mixed-app .clicks')).toHaveText('2');
    });
});
