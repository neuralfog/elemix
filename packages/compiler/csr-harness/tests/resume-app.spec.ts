import { expect, test } from '@playwright/test';

test('resume-app: a prop driven branch renders one node and switches', async ({
    page,
}) => {
    await page.goto('/view/resume-app');
    const first = page.locator('resume-badge').nth(0);

    await expect(first.locator('.icon resume-icon')).toHaveCount(1);
    await expect(
        page.locator('resume-badge').nth(1).locator('.icon resume-icon'),
    ).toHaveCount(1);

    await page.locator('resume-app button.flip').click();
    await expect(first.locator('.icon .dot')).toHaveCount(1);
    await expect(first.locator('.icon resume-icon')).toHaveCount(0);
});
