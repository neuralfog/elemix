import { expect, test } from '@playwright/test';

test.describe('RefPropApp', () => {
    test('served markup carries no ref or prop leakage', async ({ page }) => {
        const response = await page.goto('/ref-prop-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('class="field"');
        expect(served).not.toContain('[object Object]');
        expect(served).not.toMatch(/\sref=/);
        expect(served).not.toMatch(/<ref-prop-field[^>]*\s(input|box)=/);
    });

    test('after hydration the parent ref holds the input the child binds', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A ref passed to a child as a prop stays empty after hydration',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/ref-prop-app');
        await page.waitForFunction(() => !!customElements.get('ref-prop-app'));

        await page.locator('ref-prop-app button.read').click();
        await expect(page.locator('ref-prop-app .out')).toHaveText(
            'INPUT.field',
        );

        await page.locator('ref-prop-app button.focus').click();
        const focused = await page
            .locator('ref-prop-field input.field')
            .evaluate(
                (el) => (el.getRootNode() as ShadowRoot).activeElement === el,
            );
        expect(focused).toBe(true);
    });

    test('after hydration a boxed value passed as a prop is shared', {
        tag: '@regression',
        annotation: [
            {
                type: 'bug',
                description:
                    'A child that hydrates before its parent gets no props',
            },
        ],
    }, async ({ page }) => {
        await page.goto('/ref-prop-app');
        await page.waitForFunction(() => !!customElements.get('ref-prop-app'));
        const boxed = page.locator('ref-prop-app .boxed');

        await page.locator('ref-prop-app button.read-box').click();
        await expect(boxed).toHaveText('start');

        await page.locator('ref-prop-field button.write').click();
        await page.locator('ref-prop-app button.read-box').click();
        await expect(boxed).toHaveText('from child');
    });
});
