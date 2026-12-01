import { expect, test } from '@playwright/test';

test('RefConditionalApp: the ref binds the server-rendered branch on hydrate and follows a rebuilt branch', async ({
    page,
}) => {
    const response = await page.goto('/ref-conditional-app');
    const served = (await response?.text()) ?? '';
    expect(served).toContain('class="cond"');
    expect(served).not.toMatch(/\sref=/);

    await page.waitForFunction(
        () => !!customElements.get('ref-conditional-app'),
    );
    const out = page.locator('ref-conditional-app .out');
    const probe = page.locator('ref-conditional-app button.probe');

    await probe.click();
    await expect(out).toHaveText('true:true:fresh');

    await page.locator('ref-conditional-app button.mark').click();
    await probe.click();
    await expect(out).toHaveText('true:true:yes');

    await page.locator('ref-conditional-app button.toggle').click();
    await expect(page.locator('ref-conditional-app .cond')).toHaveCount(0);
    await page.locator('ref-conditional-app button.toggle').click();
    await expect(page.locator('ref-conditional-app .cond')).toHaveCount(1);

    await probe.click();
    await expect(out).toHaveText('true:true:fresh');
});
