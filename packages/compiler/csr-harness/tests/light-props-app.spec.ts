import { expect, test } from '@playwright/test';

test('light-props-app: a parent without shadow DOM passes live props to its child', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/view/light-props-app');
    const child = page.locator('light-props-app light-props-child');

    await expect(child.locator('.label')).toHaveText('count 0');
    await expect(child.locator('.tags')).toHaveText('a');
    await expect(child.locator('.at')).toHaveText('date');

    await child.locator('.bump').click();
    await expect(page.locator('light-props-app .count')).toHaveText('1');
    await expect(child.locator('.label')).toHaveText('count 1');

    await page.locator('light-props-app .push').click();
    await expect(child.locator('.tags')).toHaveText('a,b');

    expect(errors).toEqual([]);
});
