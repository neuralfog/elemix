import { $__island } from './island';
import { $__isClient } from './state';

type Context = {
    params?: Record<string, string>;
    query?: Record<string, string>;
    csrf?: string;
    csrfField?: string;
    errors?: Record<string, Record<string, string>>;
    old?: Record<string, string>;
};

let current: Context | undefined;
let picked = false;

export const $__setContext = (data: unknown): void => {
    current = data as Context | undefined;
    picked = true;
};

export const $__resetContext = (): void => {
    current = undefined;
    picked = false;
};

const context = (): Context => {
    if (!picked && $__isClient()) {
        current = $__island<Context>('__hydris_context');
        picked = true;
    }
    return current ?? {};
};

export const param = (name: string): string | undefined =>
    context().params?.[name];

export const query = (name: string): string | undefined =>
    context().query?.[name];

export const csrfToken = (): string => context().csrf ?? '';

export const csrfField = (): string =>
    `<input type="hidden" name="${context().csrfField ?? '_csrf'}" value="${csrfToken()}">`;

export const error = (field: string, bag = 'default'): string | undefined =>
    context().errors?.[bag]?.[field];

export const errors = (bag = 'default'): Record<string, string> =>
    context().errors?.[bag] ?? {};

export const old = (field: string, fallback = ''): string =>
    context().old?.[field] ?? fallback;
