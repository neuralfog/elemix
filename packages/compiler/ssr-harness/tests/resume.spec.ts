import { expect, test } from '@playwright/test';

test.describe('ResumeApp', () => {
    test('a prop driven branch holding a component hydrates to one node, not two', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A conditional that holds a component renders that component twice after hydration',
            },
        ],
    }, async ({ page }) => {
        const response = await page.goto('/resume-app');
        const served = (await response?.text()) ?? '';
        expect(served.match(/<resume-icon/g)?.length).toBe(2);

        await page.waitForFunction(() => !!customElements.get('resume-app'));
        const badges = page.locator('resume-badge');
        await expect(badges).toHaveCount(2);
        await expect(badges.nth(0).locator('.icon resume-icon')).toHaveCount(1);
        await expect(badges.nth(1).locator('.icon resume-icon')).toHaveCount(1);
        await expect(badges.nth(0).locator('.label')).toHaveText('Heads up');
    });

    test('the branch still switches after hydration', async ({ page }) => {
        await page.goto('/resume-app');
        await page.waitForFunction(() => !!customElements.get('resume-app'));
        const first = page.locator('resume-badge').nth(0);

        await page.locator('resume-app button.flip').click();
        await expect(first.locator('.icon resume-icon')).toHaveCount(0);
        await expect(first.locator('.icon .dot')).toHaveCount(1);

        await page.locator('resume-app button.flip').click();
        await expect(first.locator('.icon resume-icon')).toHaveCount(1);
        await expect(first.locator('.icon .dot')).toHaveCount(0);
    });
});
