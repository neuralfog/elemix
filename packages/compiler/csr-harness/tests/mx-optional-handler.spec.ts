import { expect, test } from './strict';

test('MxOptionalHandler: optional callback props bind straight to events', async ({
    page,
}) => {
    await page.goto('/view/mx-optional-handler');
    await page.waitForFunction(
        () => !!customElements.get('mx-optional-button'),
    );
    const count = page.locator('mx-optional-handler .count');
    const ping = (host: string) =>
        page
            .locator(`mx-optional-button.${host} .ping`)
            .evaluate((el) => el.dispatchEvent(new Event('ping')));

    await page.locator('mx-optional-button.with .pick').click();
    await ping('with');
    await expect(count).toHaveText('1 1');

    await page.locator('mx-optional-button.without .pick').click();
    await ping('without');
    await expect(count).toHaveText('1 1');
});
