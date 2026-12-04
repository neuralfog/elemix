import type { Expect, Locator, Page } from '@playwright/test';

export type Via = 'direct' | 'two' | 'three';

export type Case = {
    name: string;
    hole: string;
    next: string[];
    initial: string;
    after: string;
    attr?: string;
    touches?: string[];
    identity?: 'obj' | 'at' | 'wallet';
};

export type TopologyCase = {
    name: string;
    at: string;
    hole: string;
    next: string[];
    initial: string;
    after: string;
};

export const VIAS: Record<Via, string> = {
    direct: 'props-matrix-child[data-at="direct"]',
    two: 'props-matrix-relay[data-at="two"] props-matrix-child',
    three: 'props-matrix-outer[data-at="three"] props-matrix-child',
};

export const CASES: Case[] = [
    {
        name: 'string text',
        hole: 'string-text',
        next: ['str'],
        initial: 'a',
        after: 'b',
        touches: ['string-text', 'string-attr'],
    },
    {
        name: 'string attribute',
        hole: 'string-attr',
        next: ['str'],
        initial: 'a',
        after: 'b',
        attr: 'title',
        touches: ['string-text', 'string-attr'],
    },
    {
        name: 'number text',
        hole: 'number-text',
        next: ['num'],
        initial: '1',
        after: '2',
    },
    {
        name: 'zero is falsy in when',
        hole: 'zero-when',
        next: ['zero'],
        initial: 'off',
        after: 'on',
    },
    {
        name: 'empty string is falsy in when',
        hole: 'empty-when',
        next: ['empty'],
        initial: 'off',
        after: 'on',
    },
    {
        name: 'false is falsy in when',
        hole: 'false-when',
        next: ['flag'],
        initial: 'off',
        after: 'on',
    },
    {
        name: 'null then set',
        hole: 'null-text',
        next: ['nil'],
        initial: 'none',
        after: 'set',
    },
    {
        name: 'undefined then set',
        hole: 'undefined-when',
        next: ['undef'],
        initial: 'none',
        after: 'set',
    },
    {
        name: 'set then unset',
        hole: 'undefined-when',
        next: ['undef', 'unset'],
        initial: 'none',
        after: 'none',
    },
    {
        name: 'same value does not re-render',
        hole: 'string-text',
        next: ['same'],
        initial: 'a',
        after: 'a',
        touches: [],
    },
    {
        name: 'new object identity',
        hole: 'object-text',
        next: ['obj'],
        initial: '1',
        after: '2',
        identity: 'obj',
    },
    {
        name: 'state object changed in place',
        hole: 'state-text',
        next: ['box'],
        initial: '1',
        after: '2',
    },
    {
        name: 'state array push',
        hole: 'array-repeat',
        next: ['list'],
        initial: 'ab',
        after: 'abc',
    },
    {
        name: 'date methods',
        hole: 'date-text',
        next: ['at'],
        initial: '0',
        after: '1000',
        identity: 'at',
    },
    {
        name: 'match over a literal union',
        hole: 'match-pick',
        next: ['pick'],
        initial: 'A',
        after: 'B',
    },
    {
        name: 'props set before before-mount',
        hole: 'lifecycle',
        next: [],
        initial: 'a',
        after: 'a',
    },
];

export const TOPOLOGY: TopologyCase[] = [
    {
        name: 'light child text',
        at: 'props-matrix-light[data-at="light"]',
        hole: 'light-text',
        next: ['str'],
        initial: 'a',
        after: 'b',
    },
    {
        name: 'light child private field',
        at: 'props-matrix-light[data-at="light"]',
        hole: 'private-field',
        next: ['wallet'],
        initial: '5',
        after: '9',
    },
    {
        name: 'slotted child',
        at: 'props-matrix-leaf[data-at="slot"]',
        hole: 'leaf-text',
        next: ['str'],
        initial: 'a',
        after: 'b',
    },
    {
        name: 'child in a branch',
        at: 'props-matrix-leaf[data-at="branch"]',
        hole: 'leaf-text',
        next: ['str'],
        initial: 'a',
        after: 'b',
    },
    {
        name: 'child in a branch shown again',
        at: 'props-matrix-leaf[data-at="branch"]',
        hole: 'leaf-text',
        next: ['show', 'str', 'show'],
        initial: 'a',
        after: 'b',
    },
    {
        name: 'child in a repeat row',
        at: 'props-matrix-leaf[data-at="row"]',
        hole: 'leaf-text',
        next: ['row'],
        initial: 'r1',
        after: 'r2',
    },
];

const hole = (root: Locator, name: string): Locator =>
    root.locator(`[data-case="${name}"]`);

export const checkValue = async (
    expect: Expect,
    target: Locator,
    attr: string | undefined,
    value: string,
): Promise<void> => {
    if (attr === undefined) await expect(target).toHaveText(value);
    else await expect(target).toHaveAttribute(attr, value);
};

export const watch = (root: Locator): Promise<void> =>
    root.evaluate((el) => {
        const target = (el.shadowRoot ?? el) as Node;
        const seen = new Set<string>();
        const observer = new MutationObserver((records) => {
            for (const r of records) {
                const node =
                    r.target instanceof Element
                        ? r.target
                        : r.target.parentElement;
                const owner = node?.closest('[data-case]');
                if (owner) seen.add(owner.getAttribute('data-case') ?? '');
            }
        });
        observer.observe(target, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
        });
        (el as unknown as { __seen: () => string[] }).__seen = () => {
            for (const r of observer.takeRecords()) {
                const node =
                    r.target instanceof Element
                        ? r.target
                        : r.target.parentElement;
                const owner = node?.closest('[data-case]');
                if (owner) seen.add(owner.getAttribute('data-case') ?? '');
            }
            observer.disconnect();
            return [...seen].sort();
        };
    });

export const touched = (root: Locator): Promise<string[]> =>
    root.evaluate((el) =>
        (el as unknown as { __seen: () => string[] }).__seen(),
    );

export const press = async (page: Page, keys: string[]): Promise<void> => {
    for (const key of keys) {
        await page.locator(`button[data-next="${key}"]`).click();
    }
};

export const runCase = async (
    page: Page,
    expect: Expect,
    via: Via,
    c: Case,
): Promise<void> => {
    const root = page.locator(VIAS[via]);
    const target = hole(root, c.hole);
    await checkValue(expect, target, c.attr, c.initial);
    if (c.next.length === 0) return;

    await watch(root);
    await press(page, c.next);
    await checkValue(expect, target, c.attr, c.after);
    await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(resolve)),
    );
    const expected = (c.touches ?? [c.hole]).slice().sort();
    expect(await touched(root)).toEqual(expected);

    if (c.identity !== undefined) {
        const key = c.identity;
        const same = await root.evaluate((el, k) => {
            const app = document.querySelector(
                'props-matrix-app',
            ) as unknown as { state: Record<string, unknown> };
            const child = el as unknown as { props: Record<string, unknown> };
            return child.props[k] === app.state[k];
        }, key);
        expect(same).toBe(true);
    }
};

export const runTopology = async (
    page: Page,
    expect: Expect,
    c: TopologyCase,
): Promise<void> => {
    const target = hole(page.locator(c.at), c.hole);
    await expect(target).toHaveText(c.initial);
    await press(page, c.next);
    await expect(target).toHaveText(c.after);
};

export const runFunction = async (
    page: Page,
    expect: Expect,
): Promise<void> => {
    const root = page.locator(VIAS.direct);
    const out = hole(root, 'function-handler');
    await expect(out).toHaveText('');
    await root.locator('button[data-act="call"]').click();
    await expect(out).toHaveText('one');
    await press(page, ['fn']);
    await root.locator('button[data-act="call"]').click();
    await expect(out).toHaveText('two');
};

export const runChildMutation = async (
    page: Page,
    expect: Expect,
): Promise<void> => {
    await page.locator(`${VIAS.direct} button[data-act="bump"]`).click();
    await expect(page.locator('[data-parent="box"]')).toHaveText('2');
    for (const via of Object.values(VIAS)) {
        await expect(hole(page.locator(via), 'state-text')).toHaveText('2');
    }
};

export const runRef = async (page: Page, expect: Expect): Promise<void> => {
    await expect(hole(page.locator(VIAS.direct), 'ref')).toHaveCount(1);
    const bound = await page.evaluate(() => {
        const app = document.querySelector('props-matrix-app') as unknown as {
            input: { value?: Element };
        };
        const el = app.input.value;
        return (
            el?.localName === 'input' &&
            el.getAttribute('data-case') === 'ref' &&
            (el.getRootNode() as ShadowRoot).host.localName ===
                'props-matrix-child'
        );
    });
    expect(bound).toBe(true);
};
