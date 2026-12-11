import { describe, expect, test, vi } from 'vitest';
import { $__event } from '../src/runtime/dom';

describe('$__event', () => {
    test('an undefined handler attaches no listener', () => {
        const el = document.createElement('div');
        const add = vi.spyOn(el, 'addEventListener');
        $__event(el, 'ping', undefined);
        expect(add).not.toHaveBeenCalled();
        el.dispatchEvent(new Event('ping'));
    });

    test('a handler set later is attached once and called', () => {
        const el = document.createElement('div');
        const add = vi.spyOn(el, 'addEventListener');
        const first = vi.fn();
        const second = vi.fn();
        $__event(el, 'ping', undefined);
        $__event(el, 'ping', first);
        $__event(el, 'ping', second);
        el.dispatchEvent(new Event('ping'));
        expect(add).toHaveBeenCalledTimes(1);
        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
        $__event(el, 'ping', undefined);
        el.dispatchEvent(new Event('ping'));
        expect(second).toHaveBeenCalledTimes(1);
    });

    test('an undefined handler clears a built-in event property', () => {
        const el = document.createElement('button');
        $__event(el, 'click', () => {});
        $__event(el, 'click', undefined);
        expect(el.onclick).toBeNull();
    });
});
