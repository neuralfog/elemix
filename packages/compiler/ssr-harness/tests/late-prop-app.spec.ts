import { expect, test } from '@playwright/test';

test.describe('LatePropApp', () => {
    test('the nav brand keeps the version from viewData after hydration', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'Props passed to a component after it mounts never update it',
            },
            {
                type: 'issue',
                description: 'https://github.com/neuralfog/elemix/issues/38',
            },
        ],
    }, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const response = await page.goto('/late-prop-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('class="ver">v1.0.0</span>');

        await page.waitForFunction(
            () =>
                !!customElements.get('late-prop-shell') &&
                !!customElements.get('late-prop-nav') &&
                !!customElements.get('late-prop-brand'),
        );

        await expect(
            page.locator('late-prop-nav late-prop-brand .ver'),
        ).toHaveText('v1.0.0');

        expect(errors).toEqual([]);
    });
});
