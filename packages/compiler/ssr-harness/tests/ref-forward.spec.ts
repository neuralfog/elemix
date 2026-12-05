import { expect, test } from '@playwright/test';

test('RefForwardApp: after hydration a ref forwarded through two components reaches the innermost element', {
    tag: '@regression',
    annotation: [
        {
            type: 'bug',
            description:
                'A ref passed to a child as a prop stays empty after hydration',
        },
    ],
}, async ({ page }) => {
    const response = await page.goto('/ref-forward-app');
    const served = (await response?.text()) ?? '';
    expect(served).toContain('class="field"');
    expect(served).not.toContain('[object Object]');

    await page.waitForFunction(() => !!customElements.get('ref-forward-app'));

    await page.locator('ref-forward-app button.read').click();
    await expect(page.locator('ref-forward-app .out')).toHaveText(
        'INPUT.field',
    );

    await page.locator('ref-forward-app button.focus').click();
    const focused = await page
        .locator('ref-prop-field input.field')
        .evaluate(
            (el) => (el.getRootNode() as ShadowRoot).activeElement === el,
        );
    expect(focused).toBe(true);
});
