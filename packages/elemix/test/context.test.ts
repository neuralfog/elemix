import { afterEach, describe, expect, it } from 'vitest';

import {
    $__resetContext,
    $__setContext,
    csrfField,
    csrfToken,
    error,
    errors,
    old,
} from '../src/runtime/context';

describe('request context', () => {
    afterEach(() => $__resetContext());

    it('reads flashed errors from the default bag', () => {
        $__setContext({ errors: { default: { email: 'Enter an email' } } });
        expect(error('email')).toBe('Enter an email');
        expect(error('name')).toBeUndefined();
        expect(errors()).toEqual({ email: 'Enter an email' });
    });

    it('keeps named bags apart', () => {
        $__setContext({ errors: { login: { email: 'Wrong' } } });
        expect(error('email')).toBeUndefined();
        expect(error('email', 'login')).toBe('Wrong');
        expect(errors('signup')).toEqual({});
    });

    it('reads old input with a fallback', () => {
        $__setContext({ old: { email: 'ada@example.com' } });
        expect(old('email')).toBe('ada@example.com');
        expect(old('name')).toBe('');
        expect(old('name', 'Ada')).toBe('Ada');
    });

    it('renders the token as a hidden form field', () => {
        $__setContext({ csrf: 'abc_-1', csrfField: '_token' });
        expect(csrfToken()).toBe('abc_-1');
        expect(csrfField()).toBe(
            '<input type="hidden" name="_token" value="abc_-1">',
        );
    });

    it('is empty without a context', () => {
        $__setContext(undefined);
        expect(error('email')).toBeUndefined();
        expect(old('email')).toBe('');
        expect(csrfToken()).toBe('');
    });
});
