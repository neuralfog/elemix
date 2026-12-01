import { expect, type Page, test } from '@playwright/test';

const probe = async (page: Page): Promise<Record<string, string>> => {
    await page.locator('ref-list-app button.probe').click();
    const text = (await page.locator('ref-list-app .out').textContent()) ?? '';
    return Object.fromEntries(text.split(' ').map((part) => part.split('=')));
};

test.describe('RefListApp', () => {
    test('served rows carry no ref attribute', async ({ page }) => {
        const response = await page.goto('/ref-list-app');
        const served = (await response?.text()) ?? '';
        expect(served).toContain('Alpha');
        expect(served).not.toMatch(/<li[^>]*\sref=/);
    });

    test('after hydration each row binds its own ref, and refs follow keyed moves', async ({
        page,
    }) => {
        await page.goto('/ref-list-app');
        await page.waitForFunction(() => !!customElements.get('ref-list-app'));

        let refs = await probe(page);
        expect(refs.a).toBe('Alpha@0:true');
        expect(refs.b).toBe('Beta@1:true');
        expect(refs.c).toBe('Gamma@2:true');
        expect(refs.d).toBe('none');

        await page.locator('ref-list-app button.reverse').click();
        await expect(page.locator('ref-list-app li').first()).toHaveText(
            'Gamma',
        );
        refs = await probe(page);
        expect(refs.a).toBe('Alpha@2:true');
        expect(refs.c).toBe('Gamma@0:true');

        await page.locator('ref-list-app button.add').click();
        await expect(page.locator('ref-list-app li')).toHaveCount(4);
        refs = await probe(page);
        expect(refs.d).toBe('Delta@3:true');

        await page.locator('ref-list-app button.remove').click();
        await expect(page.locator('ref-list-app li')).toHaveCount(3);
        refs = await probe(page);
        expect(refs.b).toBe('Beta@0:true');
        expect(refs.a).toBe('Alpha@1:true');
        expect(refs.d).toBe('Delta@2:true');
    });
});
