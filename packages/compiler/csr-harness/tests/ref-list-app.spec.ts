import { expect, test } from '@playwright/test';

const probe = async (
    page: import('@playwright/test').Page,
): Promise<Record<string, string>> => {
    await page.locator('ref-list-app button.probe').click();
    const text = (await page.locator('ref-list-app .out').textContent()) ?? '';
    return Object.fromEntries(
        text.split(' ').map((part) => {
            const [id, rest] = part.split('=');
            return [id, rest];
        }),
    );
};

test.describe('ref-list-app', () => {
    test('each row binds its own ref', async ({ page }) => {
        await page.goto('/view/ref-list-app');
        const refs = await probe(page);
        expect(refs.a).toBe('Alpha@0:true');
        expect(refs.b).toBe('Beta@1:true');
        expect(refs.c).toBe('Gamma@2:true');
        expect(refs.d).toBe('none');
    });

    test('row refs follow their elements when keyed rows move', async ({
        page,
    }) => {
        await page.goto('/view/ref-list-app');
        await page.locator('ref-list-app button.reverse').click();
        await expect(page.locator('ref-list-app li').first()).toHaveText(
            'Gamma',
        );

        const refs = await probe(page);
        expect(refs.a).toBe('Alpha@2:true');
        expect(refs.b).toBe('Beta@1:true');
        expect(refs.c).toBe('Gamma@0:true');
    });

    test('a row added later binds its ref', async ({ page }) => {
        await page.goto('/view/ref-list-app');
        await page.locator('ref-list-app button.add').click();
        await expect(page.locator('ref-list-app li')).toHaveCount(4);

        const refs = await probe(page);
        expect(refs.d).toBe('Delta@3:true');
        expect(refs.a).toBe('Alpha@0:true');
    });

    test('remaining rows keep their refs after a row is removed', async ({
        page,
    }) => {
        await page.goto('/view/ref-list-app');
        await page.locator('ref-list-app button.remove').click();
        await expect(page.locator('ref-list-app li')).toHaveCount(2);

        const refs = await probe(page);
        expect(refs.b).toBe('Beta@0:true');
        expect(refs.c).toBe('Gamma@1:true');
    });
});
