import { expect, test } from '@playwright/test';

test.describe('InlineThisApp', () => {
    test('children reading their own members render and update', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'With -O, a child component that reads its own members renders wrong or never updates',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/inline-this-app');
        await page.waitForFunction(
            () =>
                !!customElements.get('inline-this-app') &&
                !!customElements.get('inline-this-child'),
        );

        const child = page.locator('inline-this-child');
        await expect(child.locator('.upper')).toHaveText('SPARK');
        await expect(child.locator('.total')).toHaveText('6 pts');
        await expect(child.locator('.describe')).toHaveText(
            'spark has 3 points',
        );
        await expect(child.locator('path.line')).toHaveAttribute(
            'd',
            'M0,1 L10,2 L20,3',
        );

        await page.locator('inline-this-app .push').click();
        await expect(child.locator('.total')).toHaveText('10 pts');
        await expect(child.locator('.describe')).toHaveText(
            'spark has 4 points',
        );
        await expect(child.locator('path.line')).toHaveAttribute(
            'd',
            'M0,1 L10,2 L20,3 L30,4',
        );
    });
});
