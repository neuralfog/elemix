import { expect, test } from '@playwright/test';

test.describe('WhitespaceApp', () => {
    test('served markup keeps same line spaces and drops line breaks', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'The space between two inline elements on the same line disappears',
            },
        ],
    }, async ({ page }) => {
        const response = await page.goto('/whitespace-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('<code>#state</code> <a href="#x">hint</a>');
        expect(served).toContain('<b>bold</b> <i>italic</i>');
        expect(served).toContain('<span>a</span><span>b</span>');
    });

    test('after hydration spaces hold and the hole between them updates', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'The space between two inline elements on the same line disappears',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/whitespace-app');
        await page.waitForFunction(
            () => !!customElements.get('whitespace-app'),
        );
        const dynamic = page.locator('whitespace-app .dynamic');

        await expect(page.locator('whitespace-app .inline')).toHaveText(
            'the #state hint and bold italic',
        );
        await expect(dynamic).toHaveText('Hello Ada there');
        await expect(page.locator('whitespace-app .stacked')).toHaveText('ab');

        await page.locator('whitespace-app button.rename').click();
        await expect(dynamic).toHaveText('Hello Grace there');
    });
});
