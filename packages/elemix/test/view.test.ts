import { afterEach, describe, expect, it } from 'vitest';

import { Component } from '../src/component/Component';
import { $__resetContext, $__setContext, $__view } from '../src/runtime/view';
import { $__resetViewData, $__setViewData } from '../src/runtime/viewdata';

const island = (id: string, data: unknown): void => {
    const el = document.createElement('script');
    el.type = 'application/json';
    el.id = id;
    el.textContent = JSON.stringify(data);
    document.body.appendChild(el);
};

type Page = { title: string };

class ViewProbe extends Component<unknown, Page> {
    static $$__sheets = [];
    $$__view(): DocumentFragment {
        return document.createDocumentFragment();
    }
}
customElements.define('view-probe', ViewProbe);

describe('view', () => {
    afterEach(() => {
        $__resetContext();
        $__resetViewData();
        document.getElementById('__hydris_context')?.remove();
        document.getElementById('__elemix_vd')?.remove();
    });

    it('carries the view data', () => {
        $__setViewData({ title: 'Forms' });
        expect($__view<Page>().data.title).toBe('Forms');
    });

    it('reads flashed errors from the default bag', () => {
        $__setContext({ errors: { default: { email: 'Enter an email' } } });
        expect($__view().errors.email).toBe('Enter an email');
        expect($__view().errors.name).toBeUndefined();
    });

    it('keeps named bags apart', () => {
        $__setContext({ errors: { login: { email: 'Wrong' } } });
        expect($__view().errors.email).toBeUndefined();
        expect($__view().bags.login?.email).toBe('Wrong');
        expect($__view().bags.signup).toBeUndefined();
    });

    it('reads the data shared with every view', () => {
        $__setContext({ shared: { user: 'Ada' } });
        expect(($__view().shared as { user: string }).user).toBe('Ada');
    });

    it('shares nothing when the server sent nothing', () => {
        $__setContext({});
        expect($__view().shared).toEqual({});
    });

    it('reads old input', () => {
        $__setContext({ old: { email: 'ada@example.com' } });
        expect($__view().old.email).toBe('ada@example.com');
        expect($__view().old.name).toBeUndefined();
    });

    it('reads route params and the query string', () => {
        $__setContext({ params: { id: '7' }, query: { q: 'forms' } });
        expect($__view().params.id).toBe('7');
        expect($__view().query.q).toBe('forms');
    });

    it('renders the token as a hidden form field', () => {
        $__setContext({ csrf: 'abc_-1', csrfField: '_token' });
        expect($__view().csrfField).toBe(
            '<input type="hidden" name="_token" value="abc_-1">',
        );
    });

    it('names the field _csrf by default', () => {
        $__setContext({ csrf: 't' });
        expect($__view().csrfField).toBe(
            '<input type="hidden" name="_csrf" value="t">',
        );
    });

    it('never exposes the raw token', () => {
        $__setContext({ csrf: 'secret' });
        expect(Object.keys($__view())).not.toContain('csrf');
    });

    it('is empty without a request', () => {
        $__setContext(undefined);
        expect($__view()).toEqual({
            params: {},
            query: {},
            csrfField: '<input type="hidden" name="_csrf" value="">',
            errors: {},
            bags: {},
            old: {},
            shared: {},
            data: undefined,
        });
    });

    it('returns the same object until the request or data changes', () => {
        $__setContext({ old: { email: 'a' } });
        $__setViewData({ title: 'One' });
        const first = $__view();
        expect($__view()).toBe(first);
        $__setViewData({ title: 'Two' });
        expect($__view()).not.toBe(first);
        const second = $__view();
        $__setContext({ old: { email: 'b' } });
        expect($__view()).not.toBe(second);
        expect($__view().old.email).toBe('b');
    });

    it('reads the server islands in the browser', () => {
        island('__hydris_context', { old: { email: 'ada@example.com' } });
        island('__elemix_vd', { title: 'From server' });
        expect($__view<Page>().old.email).toBe('ada@example.com');
        expect($__view<Page>().data.title).toBe('From server');
    });

    it('reads the next islands after a soft navigation reset', () => {
        island('__hydris_context', { errors: { default: { email: 'First' } } });
        expect($__view().errors.email).toBe('First');
        document.getElementById('__hydris_context')?.remove();
        $__resetContext();
        island('__hydris_context', {
            errors: { default: { email: 'Second' } },
        });
        expect($__view().errors.email).toBe('Second');
    });

    it('is on every component as this.view', () => {
        $__setContext({ errors: { default: { code: 'Wrong' } } });
        $__setViewData({ title: 'Two-factor' });
        const probe = document.createElement('view-probe') as ViewProbe;
        expect(probe.view).toBe($__view());
        expect(probe.view.errors.code).toBe('Wrong');
        expect(probe.view.data.title).toBe('Two-factor');
    });
});
