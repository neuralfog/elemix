import { expect, test } from '@playwright/test';

test.describe('SlotTextApp', () => {
    test('text hole slotted next to an element hydrates and updates', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'Text slotted directly into a component next to an element stops updating after hydration',
            },
        ],
    }, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto('/slot-text-app');
        await page.waitForFunction(
            () =>
                !!customElements.get('slot-text-app') &&
                !!customElements.get('slot-text-button') &&
                !!customElements.get('slot-text-icon'),
        );

        const button = page.locator('slot-text-app slot-text-button');
        await expect(button).toHaveText(/Open/);
        await expect(button.locator('slot-text-icon')).toHaveCount(1);

        await page.locator('slot-text-app .rename').click();
        await expect(button).toHaveText(/Close/);
        await expect(button).not.toHaveText(/Open/);
        await expect(button.locator('slot-text-icon')).toHaveCount(1);

        expect(errors).toEqual([]);
    });
});
