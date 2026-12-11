import {
    type Scope,
    collect,
    dispose,
    isFullRender,
    rerunChain,
    $__effect,
    takeScopes,
    $__untrack,
} from './reactive';
import { $__toRaw, $__trackList } from './state';
import { $__writeProp } from './props';

type Getter<T> = () => T;

type Rowed = Node & { __sc?: Scope | null };

const toText = (value: unknown): string =>
    typeof value === 'string'
        ? value
        : value === null || value === undefined
          ? ''
          : String(value);

let lisPred = new Int32Array(0);
let lisTails = new Int32Array(0);

const computeLIS = (arr: number[]): number[] => {
    const n = arr.length;
    if (n === 0) return [];
    if (lisPred.length < n) {
        lisPred = new Int32Array(n);
        lisTails = new Int32Array(n);
    }
    const pred = lisPred;
    const tails = lisTails;
    let len = 0;
    for (let i = 0; i < n; i++) {
        let lo = 0;
        let hi = len;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (arr[tails[mid]] < arr[i]) lo = mid + 1;
            else hi = mid;
        }
        tails[lo] = i;
        if (lo === len) len++;
        pred[i] = lo > 0 ? tails[lo - 1] : -1;
    }
    const lis = new Array<number>(len);
    let k = tails[len - 1];
    for (let i = len - 1; i >= 0; i--) {
        lis[i] = k;
        k = pred[k];
    }
    return lis;
};

export const $__template = (markup: string): DocumentFragment => {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup;
    return document.importNode(tpl.content, true);
};

export const $__clone = (master: DocumentFragment): DocumentFragment =>
    master.cloneNode(true) as DocumentFragment;

export const $__templateEl = (markup: string): Element => {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup;
    const el = tpl.content.firstElementChild as Element;
    return document.importNode(el, true) as Element;
};

export const $__cloneEl = (master: Element): Element =>
    master.cloneNode(true) as Element;

const sheetCache = new Map<string, CSSStyleSheet>();

const toSheet = (value: string | CSSStyleSheet): CSSStyleSheet => {
    if (typeof value !== 'string') return value;
    let cached = sheetCache.get(value);
    if (!cached) {
        cached = new CSSStyleSheet();
        cached.replaceSync(value);
        sheetCache.set(value, cached);
    }
    return cached;
};

export const $__sheet = (
    input: string | CSSStyleSheet | ReadonlyArray<string | CSSStyleSheet>,
): CSSStyleSheet[] =>
    Array.isArray(input)
        ? input.map(toSheet)
        : [toSheet(input as string | CSSStyleSheet)];

let pending: Array<[string, CustomElementConstructor]> | null = null;

const define = (tag: string, component: CustomElementConstructor): void => {
    if (customElements.get(tag) === undefined) {
        customElements.define(tag, component);
    }
};

const flushDefinitions = (): void => {
    const queue = pending ?? [];
    pending = null;
    for (let i = queue.length - 1; i >= 0; i--) define(...queue[i]);
};

export const $__defineComponent = (
    tag: string,
    component: CustomElementConstructor,
): void => {
    if (customElements.get(tag) !== undefined) return;
    if (
        (globalThis as { __elemix_ssr?: boolean }).__elemix_ssr ||
        document.getElementById('__hydris_stores') === null
    ) {
        customElements.define(tag, component);
        return;
    }
    if (pending === null) {
        pending = [];
        queueMicrotask(flushDefinitions);
    }
    pending.push([tag, component]);
};

type PropTarget = {
    props?: Record<string, unknown>;
    $$__pendingProps?: Record<string, unknown>;
};

type OnModelEl = HTMLInputElement & {
    __onmodel?: (value: string) => string;
};

export const $__model = (
    el: HTMLInputElement,
    get: Getter<{ value: string }>,
): void => {
    el.oninput = (): void => {
        const ref = get();
        if (!ref || el.value === ref.value) return;
        const transform = (el as OnModelEl).__onmodel;
        if (transform) el.value = transform(el.value);
        ref.value = el.value;
    };
    $__effect(() => {
        const ref = get();
        if (!ref || el.value === ref.value) return;
        el.value = ref.value;
    });
};

export const $__onmodel = (
    el: HTMLInputElement,
    transform: (value: string) => string,
): void => {
    (el as OnModelEl).__onmodel = transform;
};

export const $__event = (
    el: Element,
    name: string,
    handler: EventListener | undefined,
): void => {
    const key = `on${name}`;
    if (key in el) {
        (el as unknown as Record<string, EventListener | null>)[key] =
            handler ?? null;
        return;
    }
    const store = el as unknown as Record<string, unknown>;
    const slot = `__ev_${name}`;
    store[slot] = handler;
    if (handler === undefined || store[`${slot}_on`] === true) return;
    store[`${slot}_on`] = true;
    el.addEventListener(name, (e) =>
        (store[slot] as EventListener | undefined)?.(e),
    );
};

const $__delegatedTypes = new Set<string>();

const $__delegatedDispatch = (type: string): EventListener => {
    const key = `$$${type}`;
    return (e: Event): void => {
        let current: EventTarget | null = null;
        Object.defineProperty(e, 'currentTarget', {
            configurable: true,
            get: () => current,
        });
        const path = e.composedPath();
        for (let i = 0; i < path.length; i++) {
            const node = path[i];
            const handler = (
                node as unknown as Record<string, EventListener | undefined>
            )[key];
            if (handler !== undefined) {
                current = node;
                handler.call(node, e);
                if (e.cancelBubble) break;
            }
        }
    };
};

export const $__delegate = (
    el: Element,
    type: string,
    handler: EventListener | undefined,
): void => {
    (el as unknown as Record<string, EventListener | undefined>)[`$$${type}`] =
        handler;
    if (!$__delegatedTypes.has(type)) {
        $__delegatedTypes.add(type);
        document.addEventListener(type, $__delegatedDispatch(type));
    }
};

export const $__ref = (el: Element, ref: { value: unknown }): void => {
    ref.value = el;
};

export const $__child = (anchor: Node, get: Getter<unknown>): void => {
    let current: Node | null = null;
    let lead: Node | null = null;
    let scopes: Scope | null = null;
    $__effect(() => {
        const parent = anchor.parentNode;
        if (!parent) return;
        if (isFullRender()) $__untrack(() => rerunChain(scopes));
        const value = collect(get);
        const fresh = takeScopes();
        const next =
            value instanceof Node
                ? value
                : document.createTextNode(toText(value));
        if (current === next) {
            dispose(fresh);
            return;
        }
        dispose(scopes);
        scopes = fresh;

        const frag = next instanceof DocumentFragment;
        if (!lead && !frag) {
            if (current) {
                parent.replaceChild(next, current);
            } else {
                parent.insertBefore(next, anchor);
            }
            current = next;
            return;
        }

        if (lead) {
            let n: Node | null = lead;
            while (n && n !== anchor) {
                const nx: Node | null = n.nextSibling;
                parent.removeChild(n);
                n = nx;
            }
            lead = null;
        } else if (current) {
            parent.removeChild(current);
        }
        current = null;
        if (frag) {
            lead = document.createComment('');
            parent.insertBefore(lead, anchor);
            parent.insertBefore(next, anchor);
        } else {
            parent.insertBefore(next, anchor);
            current = next;
        }
    });
};

const removeRange = (
    parent: Node,
    first: Node,
    last: Node,
    after: Node,
): void => {
    if (
        first === parent.firstChild &&
        (last as ChildNode).nextSibling === after &&
        after.nextSibling === null
    ) {
        (parent as Element).replaceChildren(after);
    } else {
        const range = document.createRange();
        range.setStartBefore(first);
        range.setEndAfter(last);
        range.deleteContents();
    }
};

const removeRow = (first: Node, last: Node): void => {
    if (first === last) {
        (first as ChildNode).remove();
        return;
    }
    const range = document.createRange();
    range.setStartBefore(first);
    range.setEndAfter(last);
    range.deleteContents();
};

const moveRow = (
    parent: Node,
    first: Node,
    last: Node,
    ref: Node | null,
): void => {
    if (first === last) {
        parent.insertBefore(first, ref);
        return;
    }
    const batch: ChildNode[] = [];
    let n: ChildNode | null = first as ChildNode;
    while (n) {
        batch.push(n);
        if (n === last) break;
        n = n.nextSibling;
    }
    for (let i = 0; i < batch.length; i++) parent.insertBefore(batch[i], ref);
};

export const $__list = <T>(
    anchor: Node,
    items: Getter<readonly T[]>,
    keyFn: (item: T, index: number) => unknown,
    render: (item: T, index: number) => Node,
): void => {
    const nodes = new Map<unknown, Node>();
    let tails: Map<unknown, Node> | null = null;
    let order: unknown[] = [];
    const tailOf = (key: unknown): Node =>
        (tails !== null ? tails.get(key) : nodes.get(key)) as Node;
    const place = (key: unknown, node: Node, scope: Scope | null): void => {
        if (node.nodeType === 11) {
            if (tails === null) tails = new Map();
            const lead = document.createComment('') as Rowed;
            const trail = document.createComment('');
            lead.__sc = scope;
            node.insertBefore(lead, node.firstChild);
            node.appendChild(trail);
            nodes.set(key, lead);
            tails.set(key, trail);
        } else {
            (node as Rowed).__sc = scope;
            nodes.set(key, node);
            if (tails !== null) tails.set(key, node);
        }
    };
    const drop = (key: unknown): void => {
        const row = nodes.get(key) as Rowed | undefined;
        if (row !== undefined) dispose(row.__sc ?? null);
        nodes.delete(key);
        if (tails !== null) tails.delete(key);
    };
    $__effect(() => {
        const parent = anchor.parentNode;
        if (!parent) return;
        if (isFullRender()) {
            $__untrack(() => {
                for (const row of nodes.values())
                    rerunChain((row as Rowed).__sc ?? null);
            });
        }
        const list = items();
        $__trackList(list);
        const rawList = $__toRaw(list);
        const len = rawList.length;
        const keys: unknown[] = new Array(len);
        $__untrack(() => {
            for (let i = 0; i < len; i++) keys[i] = keyFn(rawList[i] as T, i);
        });
        const oldKeys = order;
        order = keys;
        const oldLen = oldKeys.length;

        if (len === 0) {
            if (oldLen > 0) {
                removeRange(
                    parent,
                    nodes.get(oldKeys[0]) as Node,
                    tailOf(oldKeys[oldLen - 1]),
                    anchor,
                );
                $__untrack(() => {
                    for (const row of nodes.values())
                        dispose((row as Rowed).__sc ?? null);
                });
                nodes.clear();
                tails?.clear();
            }
            return;
        }

        let s = 0;
        let oe = oldLen - 1;
        let ne = len - 1;
        while (s <= oe && s <= ne && oldKeys[s] === keys[s]) s++;
        while (s <= oe && s <= ne && oldKeys[oe] === keys[ne]) {
            oe--;
            ne--;
        }

        if (s > oe) {
            if (s <= ne) {
                const ref =
                    ne + 1 < len ? (nodes.get(keys[ne + 1]) as Node) : anchor;
                const frag = document.createDocumentFragment();
                $__untrack(() => {
                    for (let i = s; i <= ne; i++) {
                        const node = collect(render, list[i], i);
                        place(keys[i], node, takeScopes());
                        frag.appendChild(node);
                    }
                });
                parent.insertBefore(frag, ref);
            }
            return;
        }

        if (s > ne) {
            for (let i = s; i <= oe; i++) {
                const key = oldKeys[i];
                removeRow(nodes.get(key) as Node, tailOf(key));
                drop(key);
            }
            return;
        }

        if (
            len === oldLen &&
            keys[s] === oldKeys[ne] &&
            keys[ne] === oldKeys[s]
        ) {
            let trans = true;
            for (let i = s + 1; i < ne; i++) {
                if (keys[i] !== oldKeys[i]) {
                    trans = false;
                    break;
                }
            }
            if (trans) {
                const aF = nodes.get(oldKeys[ne]) as Node;
                const aL = tailOf(oldKeys[ne]);
                const bF = nodes.get(oldKeys[s]) as Node;
                const bL = tailOf(oldKeys[s]);
                const nextA = (aL as ChildNode).nextSibling;
                moveRow(parent, aF, aL, bF);
                moveRow(parent, bF, bL, nextA);
                return;
            }
        }

        const toPatch = ne - s + 1;
        const keyToNew = new Map<unknown, number>();
        for (let i = s; i <= ne; i++) keyToNew.set(keys[i], i);

        if (keyToNew.size !== toPatch) {
            order = oldKeys;
            return;
        }

        const newToOld = new Int32Array(toPatch);
        const stale: unknown[] = [];
        let patched = 0;
        let moved = false;
        let maxNew = -1;
        for (let i = s; i <= oe; i++) {
            const key = oldKeys[i];
            const ni = patched < toPatch ? keyToNew.get(key) : undefined;
            if (ni === undefined) {
                stale.push(key);
            } else {
                newToOld[ni - s] = i + 1;
                if (ni >= maxNew) maxNew = ni;
                else moved = true;
                patched++;
            }
        }

        const ref = ne + 1 < len ? (nodes.get(keys[ne + 1]) as Node) : anchor;

        if (patched === 0) {
            for (let i = s; i <= ne; i++) {
                if (nodes.has(keys[i])) {
                    order = oldKeys;
                    return;
                }
            }
            removeRange(
                parent,
                nodes.get(oldKeys[s]) as Node,
                tailOf(oldKeys[oe]),
                ref,
            );
            for (let q = 0; q < stale.length; q++) drop(stale[q]);
            const frag = document.createDocumentFragment();
            $__untrack(() => {
                for (let i = s; i <= ne; i++) {
                    const node = collect(render, list[i], i);
                    place(keys[i], node, takeScopes());
                    frag.appendChild(node);
                }
            });
            parent.insertBefore(frag, ref);
            return;
        }

        for (let q = 0; q < stale.length; q++) {
            const key = stale[q];
            removeRow(nodes.get(key) as Node, tailOf(key));
            drop(key);
        }

        let keep: Uint8Array | null = null;
        if (moved) {
            const seq: number[] = [];
            const seqPos: number[] = [];
            for (let i = 0; i < toPatch; i++) {
                if (newToOld[i] !== 0) {
                    seq.push(newToOld[i]);
                    seqPos.push(i);
                }
            }
            const lis = computeLIS(seq);
            keep = new Uint8Array(toPatch);
            for (let k = 0; k < lis.length; k++) keep[seqPos[lis[k]]] = 1;
        }

        $__untrack(() => {
            for (let i = toPatch - 1; i >= 0; i--) {
                const isFresh = newToOld[i] === 0;
                if (!isFresh && (!moved || (keep as Uint8Array)[i] === 1)) {
                    continue;
                }
                const ni = s + i;
                const key = keys[ni];
                const r =
                    ni + 1 < len ? (nodes.get(keys[ni + 1]) as Node) : anchor;
                if (isFresh) {
                    const node = collect(render, list[ni], ni);
                    place(key, node, takeScopes());
                    parent.insertBefore(node, r);
                } else {
                    moveRow(parent, nodes.get(key) as Node, tailOf(key), r);
                }
            }
        });
    });
};

type Cache = {
    __t?: string;
    __c?: string;
    __s?: string;
    __r?: Node[] | null;
    __h?: boolean;
};

const attrKeys = new Map<string, string>();

const clearMounted = (n: Text & Cache): void => {
    if (!n.__r) return;
    for (const c of n.__r) c.parentNode?.removeChild(c);
    n.__r = null;
};

let hydrating = false;

export const $__hydrating = (on: boolean): void => {
    hydrating = on;
};

export const $__setText = (node: Text, value: unknown): void => {
    const n = node as Text & Cache;
    if (hydrating && n.__h && !(value instanceof Node)) return;
    if (typeof value === 'string') {
        if (n.__t === value) return;
        if (n.__r) clearMounted(n);
        n.__t = value;
        node.data = value;
        return;
    }
    if (value instanceof Node) {
        clearMounted(n);
        n.__r =
            value instanceof DocumentFragment ? [...value.childNodes] : [value];
        node.parentNode?.insertBefore(value, node);
        n.__t = undefined;
        if (node.data !== '') node.data = '';
        return;
    }
    if (n.__r) clearMounted(n);
    const next = value === null || value === undefined ? '' : String(value);
    if (n.__t === next) return;
    n.__t = next;
    node.data = next;
};

export const $__html = (markup: unknown): Node => {
    const t = document.createElement('template');
    t.innerHTML = markup == null ? '' : String(markup);
    return t.content;
};

export const $__setAttr = (el: Element, name: string, value: unknown): void => {
    if (hydrating) return;
    let key = attrKeys.get(name);
    if (key === undefined) {
        key = `__a_${name}`;
        attrKeys.set(name, key);
    }
    const cache = el as unknown as Record<string, unknown>;
    if (cache[key] === value) return;
    cache[key] = value;
    const next =
        value === false || value === null || value === undefined
            ? null
            : value === true
              ? ''
              : String(value);
    if (next === null) el.removeAttribute(name);
    else el.setAttribute(name, next);
};

export const $__setClass = (el: Element, value: unknown): void => {
    if (hydrating) return;
    let next: string;
    if (typeof value === 'string') {
        next = value;
    } else if (value !== null && typeof value === 'object') {
        next = '';
        const obj = value as Record<string, unknown>;
        for (const name in obj) {
            if (obj[name]) next += next.length ? ` ${name}` : name;
        }
    } else {
        next = '';
    }
    const e = el as Element & Cache;
    if (e.__c === next) return;
    const first = e.__c === undefined;
    e.__c = next;
    if (first && next === '') return;
    el.setAttribute('class', next);
};

export const $__setStyle = (el: HTMLElement, value: unknown): void => {
    if (hydrating) return;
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
    const e = el as HTMLElement & Cache;
    if (e.__s === css) return;
    e.__s = css;
    el.style.cssText = css;
};

export const $__setProp = (el: Element, name: string, value: unknown): void => {
    const target = el as unknown as PropTarget;
    if (target.props) {
        $__writeProp(target.props, name, value);
        return;
    }
    if (!target.$$__pendingProps) target.$$__pendingProps = {};
    target.$$__pendingProps[name] = value;
};
