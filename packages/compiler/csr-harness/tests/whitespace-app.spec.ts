import { expect, test } from '@playwright/test';

test.describe('whitespace-app', () => {
    test('a space between inline elements on one line is kept', async ({
        page,
    }) => {
        await page.goto('/view/whitespace-app');
        await expect(page.locator('whitespace-app .inline')).toHaveText(
            'the #state hint and bold italic',
        );
    });

    test('spaces around a reactive hole survive updates', async ({ page }) => {
        await page.goto('/view/whitespace-app');
        const dynamic = page.locator('whitespace-app .dynamic');
        await expect(dynamic).toHaveText('Hello Ada there');
        await page.locator('whitespace-app button.rename').click();
        await expect(dynamic).toHaveText('Hello Grace there');
    });

    test('formatting whitespace between elements on separate lines is dropped', async ({
        page,
    }) => {
        await page.goto('/view/whitespace-app');
        await expect(page.locator('whitespace-app .stacked')).toHaveText('ab');
    });
});
