import { describe, expect, test } from 'vitest';
import { Component } from '../src/component/Component';
import {
    $__clone,
    $__event,
    $__setText,
    $__template,
} from '../src/runtime/dom';
import {
    $__bounds,
    $__dynLens,
    $__reanchor,
    $__splitRun,
} from '../src/runtime/hydrate';
import { $__effect } from '../src/runtime/reactive';
import { $__state } from '../src/runtime/state';

const _t0 = $__template('<button>count is <!----></button>');

class CounterApp extends Component {
    static $$__sheets = [];
    state = $__state<{ count: number }>({ count: 0 });

    increment = (): void => {
        this.state.count++;
    };

    $$__view(): DocumentFragment {
        const _r0 = $__clone(_t0);
        const _n1 = _r0.firstChild as Node;
        const _n2 = _n1.firstChild?.nextSibling as ChildNode;
        $__event(_n1, 'click', this.increment);
        const _x3 = document.createTextNode('');
        _n2.replaceWith(_x3);
        $__effect(() => {
            $__setText(_x3, this.state.count);
        });
        return _r0;
    }

    $$__hydrate(root: Node): void {
        const _n0 = root.firstChild as Element;
        const _d = $__dynLens(_n0);
        const _v = $__splitRun(_n0.firstChild as Text, [9], _d);
        $__event(_n0, 'click', this.increment);
        $__effect(() => {
            $__setText(_v[0], this.state.count);
        });
    }
}

const serverShadow =
    '<style data-ssr>button{color:red}</style>' +
    '<button data-t="1">count is 0</button>';

describe('hydration', () => {
    test('adopts the server shadow and becomes reactive without rebuilding', () => {
        const host = document.createElement('counter-app-h') as CounterApp;
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = serverShadow;
        document.body.appendChild(host);
        customElements.define('counter-app-h', CounterApp);

        const button = host.shadowRoot?.querySelector('button');
        expect(button).not.toBeNull();
        expect(host.shadowRoot?.querySelectorAll('button').length).toBe(1);
        expect(host.shadowRoot?.querySelector('style[data-ssr]')).toBeNull();
        expect(button?.getAttribute('data-t')).toBeNull();
        expect(
            [...(button?.childNodes ?? [])].filter((n) => n.nodeType === 8)
                .length,
        ).toBe(0);
        expect(button?.textContent).toBe('count is 0');

        button?.dispatchEvent(new Event('click'));
        expect(button?.textContent).toBe('count is 1');

        button?.dispatchEvent(new Event('click'));
        expect(button?.textContent).toBe('count is 2');
    });
});

describe('$__bounds with an empty region between text', () => {
    test('splits the merged text so the nodes after the region stay where hydration expects them', () => {
        const host = document.createElement('div');
        host.innerHTML = '<b>first</b>  <i>last</i><u>end</u>';
        expect(host.childNodes.length).toBe(4);

        const [first, count] = $__bounds(host, 2, 3);
        expect(count).toBe(0);
        expect(host.childNodes.length).toBe(5);
        expect(host.textContent).toBe('first  lastend');

        const anchor = $__reanchor(host, first, count);
        expect(anchor.previousSibling?.nodeType).toBe(3);
        expect(anchor.nextSibling?.nodeType).toBe(3);
        expect(anchor.nextSibling?.nextSibling).toBe(host.querySelector('i'));
    });

    test('leaves a region that already has the expected nodes alone', () => {
        const host = document.createElement('div');
        host.innerHTML = '<b>first</b> <p>open</p> <i>last</i>';
        const [first, count] = $__bounds(host, 2, 2);
        expect(count).toBe(1);
        expect(first).toBe(host.querySelector('p'));
        expect(host.childNodes.length).toBe(5);
    });
});
