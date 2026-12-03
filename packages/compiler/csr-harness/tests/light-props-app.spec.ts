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
    await expect(child.locator('.time')).toHaveText('0');
    await expect(child.locator('.wallet')).toHaveText('5');
    await expect(child.locator('.item')).toHaveText('1');
    await expect(child.locator('.note')).toHaveText('none');
    const same = await page.evaluate(() => {
        const app = document.querySelector('light-props-app') as unknown as {
            at: Date;
            wallet: object;
            item: object;
        };
        const props = (
            document.querySelector('light-props-child') as unknown as {
                props: { at: Date; wallet: object; item: object };
            }
        ).props;
        return [
            props.at === app.at,
            props.wallet === app.wallet,
            props.item === app.item,
        ];
    });
    expect(same).toEqual([true, true, true]);

    await child.locator('.bump').click();
    await expect(page.locator('light-props-app .count')).toHaveText('1');
    await expect(child.locator('.label')).toHaveText('count 1');

    await page.locator('light-props-app .push').click();
    await expect(child.locator('.tags')).toHaveText('a,b');
    await page.locator('light-props-app .note-set').click();
    await expect(child.locator('.note')).toHaveText('set');

    expect(errors).toEqual([]);
});
