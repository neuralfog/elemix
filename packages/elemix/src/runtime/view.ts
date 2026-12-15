import { $__island } from './island';
import { $__isClient } from './state';
import { $__viewData } from './viewdata';

export interface Shared {
    [key: string]: unknown;
}

type Context = {
    params?: Record<string, string>;
    query?: Record<string, string>;
    csrf?: string;
    csrfField?: string;
    errors?: Record<string, Record<string, string>>;
    old?: Record<string, string>;
    shared?: Shared;
};

type Request = {
    params: Record<string, string>;
    query: Record<string, string>;
    csrfField: string;
    errors: Record<string, string>;
    bags: Record<string, Record<string, string>>;
    old: Record<string, string>;
    shared: Shared;
};

export type View<Data = unknown> = Request & { data: Data };

let request: Request | undefined;
let picked = false;
let cached: View | undefined;
let source: Request | undefined;

const toRequest = (context: Context | undefined): Request => {
    const bags = context?.errors ?? {};
    return {
        params: context?.params ?? {},
        query: context?.query ?? {},
        csrfField: `<input type="hidden" name="${context?.csrfField ?? '_csrf'}" value="${context?.csrf ?? ''}">`,
        errors: bags.default ?? {},
        bags,
        old: context?.old ?? {},
        shared: context?.shared ?? ({} as Shared),
    };
};

export const $__setContext = (context: unknown): void => {
    request = toRequest(context as Context | undefined);
    picked = true;
    cached = undefined;
};

export const $__resetContext = (): void => {
    request = undefined;
    picked = false;
    cached = undefined;
};

const currentRequest = (): Request => {
    if (!picked && $__isClient()) {
        request = toRequest($__island<Context>('__hydris_context'));
        picked = true;
    }
    request ??= toRequest(undefined);
    return request;
};

export const $__view = <Data = unknown>(): View<Data> => {
    const next = currentRequest();
    const data = $__viewData<Data>();
    if (cached === undefined || cached.data !== data || source !== next) {
        cached = { ...next, data };
        source = next;
    }
    return cached as View<Data>;
};
