import { expect, test } from '@playwright/test';

test('RefLightApp: after hydration :ref binds in a light DOM component', async ({
    page,
}) => {
    const response = await page.goto('/ref-light-app');
    const served = (await response?.text()) ?? '';
    expect(served).toContain('class="light-field"');
    expect(served).not.toMatch(/\sref=/);

    await page.waitForFunction(() => !!customElements.get('ref-light-app'));
    await page.locator('ref-light-app button.read').click();
    await expect(page.locator('ref-light-app .out')).toHaveText(
        'light-field:true:true',
    );
});
