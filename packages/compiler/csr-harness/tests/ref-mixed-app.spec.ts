import { expect, test } from '@playwright/test';

test.describe('ref-mixed-app', () => {
    test(':ref sits beside attribute and event bindings on the same element', async ({
        page,
    }) => {
        await page.goto('/view/ref-mixed-app');
        const first = page.locator('ref-mixed-app button.first');

        await first.click();
        await first.click();
        await expect(page.locator('ref-mixed-app .clicks')).toHaveText('2');

        await page.locator('ref-mixed-app button.probe').click();
        await expect(page.locator('ref-mixed-app .out')).toHaveText(
            'first:calm last:calm circle:true',
        );
    });

    test('refs on both sides of a conditional keep their elements as it toggles', async ({
        page,
    }) => {
        await page.goto('/view/ref-mixed-app');

        await page.locator('ref-mixed-app button.last').click();
        await expect(page.locator('ref-mixed-app .panel')).toHaveCount(1);
        await expect(
            page.locator('ref-mixed-app button.first'),
        ).toHaveAttribute('data-tone', 'loud');

        await page.locator('ref-mixed-app button.probe').click();
        await expect(page.locator('ref-mixed-app .out')).toHaveText(
            'first:loud last:loud circle:true',
        );

        await page.locator('ref-mixed-app button.first').click();
        await expect(page.locator('ref-mixed-app .clicks')).toHaveText('1');
    });
});
