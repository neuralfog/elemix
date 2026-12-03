import { $__dep, $__track, $__trigger } from './reactive';

type Props = Record<string, unknown>;

const hasOwn = Object.prototype.hasOwnProperty;

const defineProp = (props: Props, key: string, initial: unknown): void => {
    let value = initial;
    const dep = $__dep();
    Object.defineProperty(props, key, {
        enumerable: true,
        configurable: true,
        get() {
            $__track(dep);
            return value;
        },
        set(next: unknown) {
            if (next === value) return;
            value = next;
            $__trigger(dep);
        },
    });
};

export const $__props = (initial: Props | undefined): Props => {
    const props: Props = {};
    if (initial !== undefined) {
        for (const key in initial) defineProp(props, key, initial[key]);
    }
    return props;
};

export const $__writeProp = (
    props: Props,
    key: string,
    value: unknown,
): void => {
    if (hasOwn.call(props, key)) props[key] = value;
    else defineProp(props, key, value);
};
