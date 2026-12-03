import { type Dep, $__track, $__trigger, $__activeScope } from './reactive';

const RAW = Symbol();
const ARRAY = Symbol();
const COLLECTION = Symbol();
const DEPS = Symbol();
const RAW_SKIP = Symbol.for('elemix.raw');

export const $__isClient = (): boolean =>
    typeof window !== 'undefined' &&
    !(globalThis as { __elemix_ssr?: boolean }).__elemix_ssr;

const MUTATORS = new Set<string>([
    'push',
    'pop',
    'shift',
    'unshift',
    'splice',
    'sort',
    'reverse',
]);

const proxies = new WeakMap<object, object>();

type Deps = { [DEPS]?: Record<PropertyKey, Dep> };

const depFor = (target: object, key: PropertyKey): Dep => {
    let map = (target as Deps)[DEPS];
    if (map === undefined) {
        map = Object.create(null) as Record<PropertyKey, Dep>;
        Object.defineProperty(target, DEPS, { value: map, configurable: true });
    }
    let d = map[key];
    if (d === undefined) {
        d = { subs: null, subSlots: 0 };
        map[key] = d;
    }
    return d;
};

const peekDep = (target: object, key: PropertyKey): Dep | undefined =>
    (target as Deps)[DEPS]?.[key];

export const $__depOf = (obj: object, key: PropertyKey): Dep => {
    const t = (obj as Record<PropertyKey, unknown>)[RAW];
    return depFor((t as object) ?? obj, key);
};

export const $__trackList = (list: unknown): void => {
    if ($__activeScope === null || list == null) return;
    const raw = (list as Record<PropertyKey, unknown>)[RAW];
    if (Array.isArray(raw)) $__track(depFor(raw, ARRAY));
};

export const $__toRaw = <T>(obj: T): T => {
    const t =
        obj == null ? undefined : (obj as Record<PropertyKey, unknown>)[RAW];
    return (t as T) ?? obj;
};

type Target = Record<PropertyKey, unknown>;

const hasOwn = Object.prototype.hasOwnProperty;

const objectHandler: ProxyHandler<Target> = {
    get(target, key) {
        if (key === RAW) return target;
        const value = target[key];
        const track = typeof key !== 'symbol' && $__activeScope !== null;
        if (value === null || typeof value !== 'object') {
            if (track) $__track(depFor(target, key));
            return value;
        }
        if (track) {
            $__track(depFor(target, key));
            if (Array.isArray(value)) $__track(depFor($__toRaw(value), ARRAY));
        }
        return $__reactive(value);
    },
    set(target, key, value) {
        const prev = target[key];
        if (prev === value) return true;
        target[key] = value;
        if (typeof key !== 'symbol') {
            const d = peekDep(target, key);
            if (d !== undefined) $__trigger(d);
        }
        return true;
    },
    deleteProperty(target, key) {
        if (!hasOwn.call(target, key)) return true;
        delete target[key];
        if (typeof key !== 'symbol') {
            const d = peekDep(target, key);
            if (d !== undefined) $__trigger(d);
        }
        return true;
    },
};

const classHandler: ProxyHandler<Target> = {
    get(target, key, receiver) {
        if (key === RAW) return target;
        const value = hasOwn.call(target, key)
            ? target[key]
            : Reflect.get(target, key, receiver);
        const track = typeof key !== 'symbol' && $__activeScope !== null;
        if (value === null || typeof value !== 'object') {
            if (track) $__track(depFor(target, key));
            return value;
        }
        if (track) {
            $__track(depFor(target, key));
            if (Array.isArray(value)) $__track(depFor($__toRaw(value), ARRAY));
        }
        return $__reactive(value);
    },
    set(target, key, value) {
        const prev = target[key];
        if (prev === value) return true;
        target[key] = value;
        if (typeof key !== 'symbol') {
            const d = peekDep(target, key);
            if (d !== undefined) $__trigger(d);
        }
        return true;
    },
    deleteProperty(target, key) {
        if (!hasOwn.call(target, key)) return true;
        delete target[key];
        if (typeof key !== 'symbol') {
            const d = peekDep(target, key);
            if (d !== undefined) $__trigger(d);
        }
        return true;
    },
};

const arrayHandler: ProxyHandler<Target> = {
    get(target, key) {
        if (key === RAW) return target;
        const value = target[key];
        if (typeof value === 'function') {
            if (typeof key === 'string' && MUTATORS.has(key)) {
                return (...args: unknown[]): unknown => {
                    const result = (
                        value as (...a: unknown[]) => unknown
                    ).apply(target, args);
                    $__trigger(depFor(target, ARRAY));
                    return result;
                };
            }
            return value;
        }
        if ($__activeScope !== null) {
            $__track(depFor(target, ARRAY));
            if (Array.isArray(value)) $__track(depFor($__toRaw(value), ARRAY));
        }
        return value === null || typeof value !== 'object'
            ? value
            : $__reactive(value);
    },
    set(target, key, value) {
        const prev = target[key];
        target[key] = value;
        if (prev !== value) $__trigger(depFor(target, ARRAY));
        return true;
    },
    deleteProperty(target, key) {
        if (!hasOwn.call(target, key)) return true;
        delete target[key];
        $__trigger(depFor(target, ARRAY));
        return true;
    },
};

const isCollection = (obj: object): boolean =>
    obj instanceof Map ||
    obj instanceof Set ||
    obj instanceof WeakMap ||
    obj instanceof WeakSet;

const iterate = (
    target: object,
    key: PropertyKey,
    pair: boolean,
): IterableIterator<unknown> => {
    $__track(depFor(target, COLLECTION));
    const inner = (target as Record<PropertyKey, () => Iterator<unknown>>)[
        key
    ]();
    return {
        next(): IteratorResult<unknown> {
            const step = inner.next();
            if (step.done) return step;
            const value = step.value;
            return {
                done: false,
                value: pair
                    ? [
                          $__reactive((value as unknown[])[0]),
                          $__reactive((value as unknown[])[1]),
                      ]
                    : $__reactive(value),
            };
        },
        [Symbol.iterator](): IterableIterator<unknown> {
            return this;
        },
    };
};

const collectionHandler: ProxyHandler<Target> = {
    get(target, key) {
        if (key === RAW) return target;
        const map = target as unknown as Map<unknown, unknown>;
        const isMapType = target instanceof Map || target instanceof WeakMap;

        switch (key) {
            case 'size':
                $__track(depFor(target, COLLECTION));
                return map.size;
            case 'get':
                return (k: unknown): unknown => {
                    $__track(depFor(target, COLLECTION));
                    return $__reactive(map.get(k));
                };
            case 'has':
                return (k: unknown): boolean => {
                    $__track(depFor(target, COLLECTION));
                    return map.has(k);
                };
            case 'add':
                return (v: unknown): unknown => {
                    if (!map.has(v)) {
                        (target as unknown as Set<unknown>).add(v);
                        $__trigger(depFor(target, COLLECTION));
                    }
                    return proxies.get(target);
                };
            case 'set':
                return (k: unknown, v: unknown): unknown => {
                    const had = map.has(k);
                    const prev = map.get(k);
                    if (!had || prev !== v) {
                        map.set(k, v);
                        $__trigger(depFor(target, COLLECTION));
                    }
                    return proxies.get(target);
                };
            case 'delete':
                return (k: unknown): boolean => {
                    const had = map.has(k);
                    const result = map.delete(k);
                    if (had) $__trigger(depFor(target, COLLECTION));
                    return result;
                };
            case 'clear':
                return (): void => {
                    if (map.size > 0) {
                        map.clear();
                        $__trigger(depFor(target, COLLECTION));
                    }
                };
            case 'forEach':
                return (
                    cb: (v: unknown, k: unknown, c: unknown) => void,
                    thisArg?: unknown,
                ): void => {
                    $__track(depFor(target, COLLECTION));
                    const proxy = proxies.get(target);
                    map.forEach((v, k) => {
                        cb.call(thisArg, $__reactive(v), $__reactive(k), proxy);
                    });
                };
            case 'keys':
                return (): IterableIterator<unknown> =>
                    iterate(target, 'keys', false);
            case 'values':
                return (): IterableIterator<unknown> =>
                    iterate(target, 'values', false);
            case 'entries':
                return (): IterableIterator<unknown> =>
                    iterate(target, 'entries', true);
            case Symbol.iterator:
                return (): IterableIterator<unknown> =>
                    iterate(target, Symbol.iterator, isMapType);
        }

        const value = (target as Target)[key];
        return typeof value === 'function' ? value.bind(target) : value;
    },
};

const isPlain = (obj: object): boolean => {
    const proto = Object.getPrototypeOf(obj);
    return proto === Object.prototype || proto === null;
};

export const $__reactive = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object') return value;
    const obj = value as Target;
    const cached = proxies.get(obj);
    if (cached) return cached;
    if (obj[RAW] !== undefined) return obj;
    if (obj[RAW_SKIP] === true) return obj;
    if (typeof Node !== 'undefined' && obj instanceof Node) return obj;
    const handler = isPlain(obj)
        ? objectHandler
        : Array.isArray(obj)
          ? arrayHandler
          : isCollection(obj)
            ? collectionHandler
            : classHandler;
    const p = new Proxy(obj, handler);
    proxies.set(obj, p);
    return p;
};

export const reactive = <T extends object>(value: T): T =>
    $__reactive(value) as T;

export const $__state = <T extends object>(source: T): T =>
    (globalThis as { __elemix_ssr?: boolean }).__elemix_ssr
        ? source
        : ($__reactive(source) as T);
