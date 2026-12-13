import type { Template } from '../types';
import { $__toRaw } from './state';

export { $__setViewData, $__viewData } from './viewdata';
export { $__setContext, $__view } from './view';

const TEXT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

const ATTR: Record<string, string> = {
    '&': '&amp;',
    '"': '&quot;',
    '<': '&lt;',
    '>': '&gt;',
};

type StoreBag = Map<object, Record<PropertyKey, unknown>>;

let current: StoreBag | null = null;
const fallback: StoreBag = new Map();

export const $__runStores = <T>(fn: () => T): T => {
    const prev = current;
    current = new Map();
    try {
        return fn();
    } finally {
        current = prev;
    }
};

export const $__moduleState = <T extends object>(factory: () => T): T => {
    const id = {};
    let cachedBag: StoreBag | null = null;
    let cachedInst: Record<PropertyKey, unknown> | null = null;
    const resolve = (): Record<PropertyKey, unknown> => {
        if (
            current === null &&
            (globalThis as { __elemix_ssr?: boolean }).__elemix_ssr
        ) {
            throw new Error(
                'elemix: module state resolved outside $__runStores; SSR render must run inside $__runStores so per-request state cannot leak across requests',
            );
        }
        const bag = current ?? fallback;
        if (current !== null && bag === cachedBag && cachedInst !== null) {
            return cachedInst;
        }
        let inst = bag.get(id);
        if (inst === undefined) {
            inst = factory() as Record<PropertyKey, unknown>;
            bag.set(id, inst);
        }
        if (current !== null) {
            cachedBag = bag;
            cachedInst = inst;
        }
        return inst;
    };
    return new Proxy({} as Record<PropertyKey, unknown>, {
        get: (_, p) => resolve()[p],
        set: (_, p, v) => {
            resolve()[p] = v;
            return true;
        },
        has: (_, p) => p in resolve(),
        deleteProperty: (_, p) => {
            delete resolve()[p];
            return true;
        },
        ownKeys: () => Reflect.ownKeys(resolve()),
        getOwnPropertyDescriptor: (_, p) =>
            Object.getOwnPropertyDescriptor(resolve(), p),
    }) as T;
};

export type Rope = string | Rope[];

const HYDRATE_MARK = '<!--$-->';

export const $__ssrTpl = (...parts: unknown[]): Template =>
    parts as unknown as Template;

export const $__render = (rope: Rope): string => {
    if (typeof rope === 'string') return rope;
    const parts: string[] = [];
    const stack: Rope[] = [rope];
    while (stack.length > 0) {
        const top = stack.pop() as Rope;
        if (typeof top === 'string') {
            parts.push(top);
        } else {
            for (let i = top.length - 1; i >= 0; i--) stack.push(top[i]);
        }
    }
    return parts.join('');
};

export const $__ssrHtml = (markup: unknown): string =>
    markup == null ? '' : String(markup);

export const $__ssrText = (value: unknown): Rope => {
    if (Array.isArray(value)) return [value as Rope, HYDRATE_MARK];
    if (value == null) return '';
    const s = String(value);
    return s.indexOf('&') === -1 &&
        s.indexOf('<') === -1 &&
        s.indexOf('>') === -1
        ? s
        : s.replace(/[&<>]/g, (c) => TEXT[c] ?? c);
};

const attrEsc = (value: string): string =>
    value.indexOf('&') === -1 &&
    value.indexOf('"') === -1 &&
    value.indexOf('<') === -1 &&
    value.indexOf('>') === -1
        ? value
        : value.replace(/[&"<>]/g, (c) => ATTR[c] ?? c);

export const $__ssrAttr = (name: string, value: unknown): string => {
    if (value === false || value === null || value === undefined) return '';
    if (value === true) return ` ${name}=""`;
    return ` ${name}="${attrEsc(String(value))}"`;
};

export const $__ssrClass = (value: unknown): string => {
    let next = '';
    if (typeof value === 'string') {
        next = value;
    } else if (value !== null && typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        for (const name in obj) {
            if (obj[name]) next += next.length ? ` ${name}` : name;
        }
    }
    return next === '' ? '' : ` class="${attrEsc(next)}"`;
};

export const $__ssrStyle = (value: unknown): string => {
    let css = '';
    if (typeof value === 'string') {
        css = value;
    } else if (value !== null && typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        for (const name in obj) {
            const v = obj[name];
            if (v !== null && v !== undefined && v !== false) {
                css += `${name}:${String(v)};`;
            }
        }
    }
    return css === '' ? '' : ` style="${attrEsc(css)}"`;
};

export const $__ssrCss = (value: unknown): string =>
    Array.isArray(value)
        ? value.map($__ssrCss).join('')
        : typeof value === 'string'
          ? value
          : '';

const STYLE_OPEN = '<style data-ssr>';
const SHADOW_OPEN = 'shadowrootserializable="">';

export const $__ssrRestyle = (rendered: Rope, css: string): Rope => {
    const parts: Rope[] = Array.isArray(rendered) ? [...rendered] : [rendered];
    const first = parts[0];
    if (typeof first !== 'string') return parts;
    const style = first.indexOf(STYLE_OPEN);
    if (style !== -1) {
        const from = style + STYLE_OPEN.length;
        const to = first.indexOf('</style>', from);
        parts[0] = `${first.slice(0, from)}${css}${first.slice(to)}`;
        return parts;
    }
    const shadow = first.indexOf(SHADOW_OPEN);
    if (shadow !== -1 && css !== '') {
        const at = shadow + SHADOW_OPEN.length;
        parts[0] = `${first.slice(0, at)}${STYLE_OPEN}${css}</style>${first.slice(at)}`;
    }
    return parts;
};

export const $__ssrLen = (value: unknown): number =>
    Array.isArray(value) ? -1 : value == null ? 0 : String(value).length;

export const $__ssrHole = (value: unknown): [string, number] => {
    if (Array.isArray(value))
        return [$__render(value as Rope) + HYDRATE_MARK, -1];
    if (value == null) return ['', 0];
    const s = String(value);
    return [
        s.indexOf('&') === -1 && s.indexOf('<') === -1 && s.indexOf('>') === -1
            ? s
            : s.replace(/[&<>]/g, (c) => TEXT[c] ?? c),
        s.length,
    ];
};

export const $__ssrRepeat = <T>(
    list: T[],
    cb: (val: T, index: number) => unknown,
): Rope => {
    const raw = $__toRaw(list);
    const out: Rope[] = new Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = cb(raw[i], i) as Rope;
    return out;
};

export const $__ssrWhen = (
    cond: unknown,
    then: () => unknown,
    otherwise?: () => unknown,
): Rope => (cond ? then() : otherwise ? otherwise() : '') as Rope;

export const $__ssrChoose = (
    cases: Array<[cond: unknown, body: () => unknown] | (() => unknown)>,
): Rope => {
    for (const c of cases) {
        if (typeof c === 'function') return c() as Rope;
        if (c[0]) return c[1]() as Rope;
    }
    return '';
};

export const $__ssrMatch = (
    value: unknown,
    keyOrCases: unknown,
    cases?: Record<PropertyKey, (member?: unknown) => unknown>,
): Rope => {
    if (cases === undefined) {
        const map = keyOrCases as Record<PropertyKey, () => unknown>;
        const body = map[value as PropertyKey];
        return (body ? body() : '') as Rope;
    }
    const member = value as Record<PropertyKey, PropertyKey>;
    const body = cases[member[keyOrCases as PropertyKey]];
    return (body ? body(member) : '') as Rope;
};

interface SsrComponent {
    $$__props?: Record<string, unknown>;
    $$__attachFormInternals?(): void;
    $$__beforeMount?(): void;
    $$__ssr(): Rope;
    children?: unknown[];
}

export const $__ssrChild = (
    tag: string,
    props: Record<string, unknown>,
    slot?: unknown,
    attrs = '',
    slotNames?: string[],
): Rope => {
    const ctor = customElements.get(tag) as
        | (new () => SsrComponent)
        | undefined;
    if (ctor === undefined) return '';
    const clientOnly = (ctor as { $$__client?: boolean }).$$__client === true;
    const hasSlot =
        slot !== undefined &&
        slot !== '' &&
        !(Array.isArray(slot) && slot.length === 0);
    if (clientOnly) {
        return hasSlot
            ? [`<${tag}${attrs}>`, slot as Rope, `</${tag}>`]
            : `<${tag}${attrs}></${tag}>`;
    }
    const child = new ctor();
    if (slotNames !== undefined && slotNames.length > 0) {
        child.children = slotNames.map((name) => ({
            getAttribute: (attr: string) => (attr === 'slot' ? name : null),
        }));
    }
    child.$$__props = props;
    if ((ctor as { formAssociated?: boolean }).formAssociated)
        child.$$__attachFormInternals?.();
    child.$$__beforeMount?.();
    const rendered = child.$$__ssr();
    const parts: Rope[] = Array.isArray(rendered) ? rendered : [rendered];
    if (attrs !== '') {
        const first = parts[0];
        if (typeof first === 'string') {
            const open = `<${tag}`;
            parts[0] = first.startsWith(open)
                ? `${open}${attrs}${first.slice(open.length)}`
                : first.replace(open, `${open}${attrs}`);
        }
    }
    if (!hasSlot) return parts;
    const close = `</${tag}>`;
    const lastIdx = parts.length - 1;
    const last = parts[lastIdx];
    if (typeof last === 'string' && last.endsWith(close)) {
        parts[lastIdx] = last.slice(0, -close.length);
        return [parts, slot as Rope, close];
    }
    return [parts, slot as Rope];
};
