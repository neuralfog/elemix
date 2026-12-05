import { expect, test } from '@playwright/test';

test.describe('RefComponentApp', () => {
    test('served markup renders the child with its prop and no ref attribute', async ({
        page,
    }) => {
        const response = await page.goto('/ref-component-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('Counter');
        expect(served).not.toMatch(/<ref-component-child[^>]*\sref=/);
        expect(served).not.toContain('[object Object]');
    });

    test('after hydration the ref holds the child instance and its methods drive it', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A child that hydrates before its parent gets no props',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/ref-component-app');
        await page.waitForFunction(
            () => !!customElements.get('ref-component-app'),
        );
        const out = page.locator('ref-component-app .out');
        const count = page.locator('ref-component-child .count');

        await page.locator('ref-component-app button.read').click();
        await expect(out).toHaveText('ref-component-child:true:0:Counter');

        await page.locator('ref-component-app button.bump').click();
        await page.locator('ref-component-app button.bump').click();
        await expect(count).toHaveText('2');

        await page.locator('ref-component-app button.read').click();
        await expect(out).toHaveText('ref-component-child:true:2:Counter');

        await page.locator('ref-component-app button.reset').click();
        await expect(count).toHaveText('0');
    });
});
