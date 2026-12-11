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
    $__fence,
    $__reanchor,
    $__rootLens,
    $__seat,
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

describe('$__bounds', () => {
    test('takes the nodes between the counted nodes before and after', () => {
        const host = document.createElement('div');
        host.innerHTML = '<b>first</b><p>open</p><i>last</i>';
        const [first, count] = $__bounds(host, 1, 1);
        expect(first).toBe(host.querySelector('p'));
        expect(count).toBe(1);
    });

    test('an empty region takes no nodes', () => {
        const host = document.createElement('div');
        host.innerHTML = '<b>first</b><i>last</i>';
        const [first, count] = $__bounds(host, 1, 1);
        expect(first).toBe(host.querySelector('i'));
        expect(count).toBe(0);
    });
});

describe('$__fence', () => {
    test('finds each fenced region by its position, next to text', () => {
        const host = document.createElement('div');
        host.innerHTML =
            'T<!--[--><b>W</b><!--]--><!--[-->V<!--]-->U<!--[--><!--]-->';
        const regions = [0, 1, 2].map((ordinal) => $__fence(host, ordinal));
        const anchors = regions.map(([first, count]) =>
            $__reanchor(host, first, count),
        );

        expect(host.childNodes.length).toBe(5);
        expect(host.childNodes[0]?.textContent).toBe('T');
        expect(host.childNodes[1]).toBe(anchors[0]);
        expect(host.childNodes[2]).toBe(anchors[1]);
        expect(host.childNodes[3]?.textContent).toBe('U');
        expect(host.childNodes[4]).toBe(anchors[2]);
    });

    test('a seated region skips the fences to find the server node', () => {
        const host = document.createElement('div');
        host.innerHTML = 'T<!--[--><b>W</b><!--]-->';
        const [first, count] = $__fence(host, 0);
        const [anchor, server] = $__seat(host, first, count);
        expect((server as Element).tagName).toBe('B');
        expect(host.lastChild).toBe(anchor);
    });
});

describe('$__rootLens', () => {
    test('reads and removes the leading lengths comment', () => {
        const host = document.createElement('div');
        host.innerHTML = '<!--t:1,3-->Tabc';
        expect($__rootLens(host)).toEqual([1, 3]);
        expect(host.childNodes.length).toBe(1);
    });

    test('leaves other content alone', () => {
        const host = document.createElement('div');
        host.innerHTML = '<!--x-->T';
        expect($__rootLens(host)).toEqual([]);
        expect(host.childNodes.length).toBe(2);
    });
});

describe('$__splitRun with an empty run', () => {
    test('turns the placeholder into the text node the holes write to', () => {
        const host = document.createElement('div');
        host.innerHTML = '<!----><b>x</b>T';
        const [value] = $__splitRun(host.firstChild as Text, [0], [0]);
        expect(value?.nodeType).toBe(3);
        expect(host.firstChild).toBe(value);
        expect([...host.childNodes].some((n) => n.nodeType === 8)).toBe(false);
        $__setText(value as Text, 'E');
        expect(host.textContent).toBe('ExT');
    });
});
