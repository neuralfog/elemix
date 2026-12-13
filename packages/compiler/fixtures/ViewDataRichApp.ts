import { Component, tpl } from '@neuralfog/elemix';
import { repeat } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

export type RichData = {
    str: string;
    num: number;
    bool: boolean;
    nil: null;
    tags: string[];
    scores: number[];
    obj: { a: string; b: number };
    nested: { deep: { value: string } };
    rows: Array<{ id: number; label: string }>;
};

// #component
export class ViewDataRichApp extends Component<unknown, RichData> {
    template = (): Template => tpl`
        <div class="rich">
            <span class="str">${this.view.data.str}</span>
            <span class="num">${this.view.data.num}</span>
            <span class="bool">${this.view.data.bool ? 'yes' : 'no'}</span>
            <span class="nil">${this.view.data.nil ?? 'none'}</span>
            <span class="tags">${this.view.data.tags.join(',')}</span>
            <span class="scores-len">${this.view.data.scores.length}</span>
            <span class="scores-sum">${this.view.data.scores.reduce(
                (a, b) => a + b,
                0,
            )}</span>
            <span class="obj-a">${this.view.data.obj.a}</span>
            <span class="obj-b">${this.view.data.obj.b}</span>
            <span class="deep">${this.view.data.nested.deep.value}</span>
            <ul class="rows">
                ${repeat(
                    this.view.data.rows,
                    (row) => tpl`<li class="row">${row.id}:${row.label}</li>`,
                    (row) => row.id,
                )}
            </ul>
        </div>
    `;
}
