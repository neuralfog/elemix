import { Component, raw, ref, tpl } from '@neuralfog/elemix';
import { repeat, when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import { PropsMatrixDocument } from './PropsMatrixDocument';
import './PropsMatrixChild';
import './PropsMatrixFrame';
import './PropsMatrixLeaf';
import './PropsMatrixLight';
import './PropsMatrixOuter';
import './PropsMatrixRelay';
import { PropsMatrixWallet } from './PropsMatrixWallet';

type Row = { id: number; label: string };

type State = {
    str: string;
    num: number;
    zero: number;
    empty: string;
    flag: boolean;
    nil: string | null;
    undef?: string;
    obj: { n: number };
    box: { n: number };
    list: string[];
    at: Date;
    wallet: PropsMatrixWallet;
    second: boolean;
    pick: 'a' | 'b';
    show: boolean;
    rows: Row[];
};

// #component
export class PropsMatrixApp extends Component {
    // #document
    document = PropsMatrixDocument;

    input = ref<HTMLInputElement>();

    // #state
    state: State = {
        str: 'a',
        num: 1,
        zero: 0,
        empty: '',
        flag: false,
        nil: null,
        undef: undefined,
        obj: { n: 1 },
        box: { n: 1 },
        list: ['a', 'b'],
        at: raw(new Date(0)),
        wallet: raw(new PropsMatrixWallet(5)),
        second: false,
        pick: 'a',
        show: true,
        rows: [{ id: 1, label: 'r1' }],
    };

    one = (): string => 'one';

    two = (): string => 'two';

    next = (key: string): void => {
        const s = this.state;
        if (key === 'str') s.str = 'b';
        else if (key === 'same') s.str = `${s.str}`;
        else if (key === 'num') s.num = 2;
        else if (key === 'zero') s.zero = 1;
        else if (key === 'empty') s.empty = 'x';
        else if (key === 'flag') s.flag = true;
        else if (key === 'nil') s.nil = 'set';
        else if (key === 'undef') s.undef = 'set';
        else if (key === 'unset') s.undef = undefined;
        else if (key === 'obj') s.obj = { n: 2 };
        else if (key === 'box') s.box.n++;
        else if (key === 'list') s.list.push('c');
        else if (key === 'at') s.at = raw(new Date(1000));
        else if (key === 'wallet') s.wallet = raw(new PropsMatrixWallet(9));
        else if (key === 'fn') s.second = true;
        else if (key === 'pick') s.pick = 'b';
        else if (key === 'show') s.show = !s.show;
        else if (key === 'row') s.rows[0].label = 'r2';
    };

    template = (): Template => tpl`
        <section class="controls">
            ${repeat(
                [
                    'str',
                    'same',
                    'num',
                    'zero',
                    'empty',
                    'flag',
                    'nil',
                    'undef',
                    'unset',
                    'obj',
                    'box',
                    'list',
                    'at',
                    'wallet',
                    'fn',
                    'pick',
                    'show',
                    'row',
                ],
                (key) =>
                    tpl`
                        <button
                            data-next=${key}
                            @click=${() => this.next(key)}
                        >${key}</button>
                    `,
            )}
        </section>
        <span data-parent="box">${this.state.box.n}</span>
        <props-matrix-child
            data-at="direct"
            :str=${this.state.str}
            :num=${this.state.num}
            :zero=${this.state.zero}
            :empty=${this.state.empty}
            :flag=${this.state.flag}
            :nil=${this.state.nil}
            :undef=${this.state.undef}
            :obj=${this.state.obj}
            :box=${this.state.box}
            :list=${this.state.list}
            :at=${this.state.at}
            :wallet=${this.state.wallet}
            :fn=${this.state.second ? this.two : this.one}
            :pick=${this.state.pick}
            :input=${this.input}
        />
        <props-matrix-relay
            data-at="two"
            :str=${this.state.str}
            :num=${this.state.num}
            :zero=${this.state.zero}
            :empty=${this.state.empty}
            :flag=${this.state.flag}
            :nil=${this.state.nil}
            :undef=${this.state.undef}
            :obj=${this.state.obj}
            :box=${this.state.box}
            :list=${this.state.list}
            :at=${this.state.at}
            :wallet=${this.state.wallet}
            :fn=${this.state.second ? this.two : this.one}
            :pick=${this.state.pick}
        />
        <props-matrix-outer
            data-at="three"
            :str=${this.state.str}
            :num=${this.state.num}
            :zero=${this.state.zero}
            :empty=${this.state.empty}
            :flag=${this.state.flag}
            :nil=${this.state.nil}
            :undef=${this.state.undef}
            :obj=${this.state.obj}
            :box=${this.state.box}
            :list=${this.state.list}
            :at=${this.state.at}
            :wallet=${this.state.wallet}
            :fn=${this.state.second ? this.two : this.one}
            :pick=${this.state.pick}
        />
        <props-matrix-light
            data-at="light"
            :str=${this.state.str}
            :wallet=${this.state.wallet}
        />
        <props-matrix-frame>
            <props-matrix-leaf data-at="slot" :str=${this.state.str} />
        </props-matrix-frame>
        ${when(
            this.state.show,
            tpl`<props-matrix-leaf data-at="branch" :str=${this.state.str} />`,
        )} ${repeat(
            this.state.rows,
            (row) => tpl`<props-matrix-leaf data-at="row" :str=${row.label} />`,
            (row) => row.id,
        )}
    `;
}
