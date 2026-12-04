import { expect, type Page, test } from '@playwright/test';

import {
    CASES,
    runCase,
    runChildMutation,
    runFunction,
    runRef,
    runTopology,
    TOPOLOGY,
    VIAS,
    type Via,
} from './props-matrix.cases';

type Mode = 'hydrate' | 'soft';

const errors = (page: Page): string[] => {
    const seen: string[] = [];
    page.on('pageerror', (e) => seen.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') seen.push(m.text());
    });
    return seen;
};

const open = async (page: Page, mode: Mode): Promise<void> => {
    if (mode === 'hydrate') {
        await page.goto('/props-matrix-app');
    } else {
        await page.goto('/props-matrix-home');
        await page.waitForFunction(() => !!customElements.get('nav-link'));
        const supported = await page.evaluate(
            () => typeof document.body.setHTMLUnsafe === 'function',
        );
        test.skip(!supported, 'setHTMLUnsafe unsupported');
        await page.locator('#to-matrix').click();
        await expect(page).toHaveURL(/\/props-matrix-app$/);
    }
    await page.waitForFunction(
        () =>
            !!customElements.get('props-matrix-app') &&
            !!customElements.get('props-matrix-child') &&
            !document
                .querySelector('props-matrix-app')
                ?.hasAttribute('data-cloak'),
    );
};

test.describe('props matrix: server render', () => {
    test.use({ javaScriptEnabled: false });

    for (const via of Object.keys(VIAS) as Via[]) {
        for (const c of CASES) {
            test(`${via} · ${c.name}`, async ({ page }) => {
                await page.goto('/props-matrix-app');
                await runCase(page, expect, via, { ...c, next: [] });
            });
        }
    }

    for (const c of TOPOLOGY) {
        test(`topology · ${c.name}`, async ({ page }) => {
            await page.goto('/props-matrix-app');
            await expect(
                page.locator(c.at).locator(`[data-case="${c.hole}"]`),
            ).toHaveText(c.initial);
        });
    }
});

for (const mode of ['hydrate', 'soft'] as Mode[]) {
    test.describe(`props matrix: ${mode}`, () => {
        for (const via of Object.keys(VIAS) as Via[]) {
            for (const c of CASES) {
                test(`${via} · ${c.name}`, async ({ page }) => {
                    const seen = errors(page);
                    await open(page, mode);
                    await runCase(page, expect, via, c);
                    expect(seen).toEqual([]);
                });
            }
        }

        for (const c of TOPOLOGY) {
            test(`topology · ${c.name}`, async ({ page }) => {
                const seen = errors(page);
                await open(page, mode);
                await runTopology(page, expect, c);
                expect(seen).toEqual([]);
            });
        }

        test('function prop called from a handler', async ({ page }) => {
            const seen = errors(page);
            await open(page, mode);
            await runFunction(page, expect);
            expect(seen).toEqual([]);
        });

        test('child mutation of a state prop reaches the parent', async ({
            page,
        }) => {
            const seen = errors(page);
            await open(page, mode);
            await runChildMutation(page, expect);
            expect(seen).toEqual([]);
        });

        test('ref prop binds the child element', async ({ page }) => {
            const seen = errors(page);
            await open(page, mode);
            await runRef(page, expect);
            expect(seen).toEqual([]);
        });
    });
}
