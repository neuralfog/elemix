import { expect, type Page } from '@playwright/test';

type Tracked = { label: string; ref: WeakRef<Element> };

declare global {
    interface Window {
        __leaks?: Tracked[];
    }
}

export const MODES = ['ssr', 'csr'] as const;

export type Mode = (typeof MODES)[number];

export const open = async (
    page: Page,
    mode: Mode,
    tag: string,
): Promise<void> => {
    await page.goto(`/${mode}/${tag}`);
    await page.waitForFunction((name) => !!customElements.get(name), tag);
};

export const track = (page: Page, selector: string): Promise<string[]> =>
    page.evaluate((query) => {
        const found: Element[] = [];
        const walk = (root: Document | ShadowRoot): void => {
            for (const element of root.querySelectorAll('*')) {
                if (element.matches(query)) found.push(element);
                if (element.shadowRoot) walk(element.shadowRoot);
            }
        };
        walk(document);
        window.__leaks ??= [];
        const labels = found.map((element) =>
            element.id
                ? `${element.localName}#${element.id}`
                : element.localName,
        );
        found.forEach((element, i) => {
            window.__leaks?.push({
                label: labels[i],
                ref: new WeakRef(element),
            });
        });
        return labels.sort();
    }, selector);

export const remove = (page: Page, selector: string): Promise<void> =>
    page.evaluate((query) => {
        document.querySelector(query)?.remove();
    }, selector);

export const alive = async (page: Page): Promise<string[]> => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.detach();
    return page.evaluate(() =>
        (window.__leaks ?? [])
            .filter((tracked) => tracked.ref.deref() !== undefined)
            .map((tracked) => tracked.label)
            .sort(),
    );
};

export const expectFreed = async (page: Page): Promise<void> => {
    const tracked = await page.evaluate(() => window.__leaks?.length ?? 0);
    expect(
        tracked,
        'nothing was tracked, or the page reloaded',
    ).toBeGreaterThan(0);
    await expect
        .poll(() => alive(page), {
            message: 'still referenced after garbage collection',
            timeout: 10_000,
        })
        .toEqual([]);
};
