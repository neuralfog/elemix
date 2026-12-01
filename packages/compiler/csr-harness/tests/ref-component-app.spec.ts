import { expect, test } from '@playwright/test';

test.describe('ref-component-app', () => {
    test(':ref on a component holds the component instance', async ({
        page,
    }) => {
        await page.goto('/view/ref-component-app');

        await page.locator('ref-component-app button.read').click();
        await expect(page.locator('ref-component-app .out')).toHaveText(
            'ref-component-child:true:0:Counter',
        );
    });

    test('the parent calls the child methods through the ref', async ({
        page,
    }) => {
        await page.goto('/view/ref-component-app');
        const count = page.locator('ref-component-child .count');

        await expect(count).toHaveText('0');
        await page.locator('ref-component-app button.bump').click();
        await page.locator('ref-component-app button.bump').click();
        await expect(count).toHaveText('2');

        await page.locator('ref-component-app button.read').click();
        await expect(page.locator('ref-component-app .out')).toHaveText(
            'ref-component-child:true:2:Counter',
        );

        await page.locator('ref-component-app button.reset').click();
        await expect(count).toHaveText('0');
    });

    test(':ref beside a prop does not become a prop or an attribute', async ({
        page,
    }) => {
        await page.goto('/view/ref-component-app');
        const child = page.locator('ref-component-child');

        await expect(page.locator('ref-component-child .label')).toHaveText(
            'Counter',
        );
        await expect(child).not.toHaveAttribute('ref');
        const hasRefProp = await child.evaluate(
            (el) => 'ref' in ((el as unknown as { props: object }).props ?? {}),
        );
        expect(hasRefProp).toBe(false);
    });
});
