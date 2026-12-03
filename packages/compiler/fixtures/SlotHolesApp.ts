import { Component, tpl } from '@neuralfog/elemix';
import { match, repeat, when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import './SlotHoleBadge';
import './SlotHoleCard';

type Tab = 'a' | 'b' | 'c';

const NEXT: Record<Tab, Tab> = { a: 'b', b: 'c', c: 'a' };

// #component
export class SlotHolesApp extends Component {
    // #state
    count = 0;

    // #state
    show = false;

    // #state
    tab: Tab = 'a';

    // #state
    items = ['one'];

    inc = (): void => {
        this.count++;
    };

    toggle = (): void => {
        this.show = !this.show;
    };

    next = (): void => {
        this.tab = NEXT[this.tab];
    };

    push = (): void => {
        this.items.push(`item-${this.items.length + 1}`);
    };

    template = (): Template => tpl`
        <div class="bar">
            <button class="inc" @click=${this.inc}>inc</button>
            <button class="toggle" @click=${this.toggle}>toggle</button>
            <button class="next" @click=${this.next}>next</button>
            <button class="push" @click=${this.push}>push</button>
        </div>
        <slot-hole-card :heading=${`Count ${this.count}`}>
            <span slot="header" class="named">${this.count}</span>
            <p class="text">Count is ${this.count}</p>
            <p class="attr" data-count=${this.count}>attr</p>
            <button class="slotted-inc" @click=${this.inc}>slotted inc</button>
            ${when(
                this.show,
                () => tpl`<p class="when">shown</p>`,
                () => tpl`<p class="when-else">hidden</p>`,
            )} ${match(this.tab, {
                a: () => tpl`<p class="tab tab-a">A</p>`,
                b: () => tpl`<p class="tab tab-b">B</p>`,
                c: () => tpl`<p class="tab tab-c">C</p>`,
            })}
            <ul class="list">
                ${repeat(
                    this.items,
                    (item) => tpl`<li>${item}</li>`,
                    (item) => item,
                )}
            </ul>
            ${repeat(
                this.items,
                (item) => tpl`<i class="direct">${item}</i>`,
                (item) => item,
            )}
            <slot-hole-badge
                class="prop-badge"
                :label=${`badge ${this.count}`}
            />
            ${when(
                this.show,
                () => tpl`
                    <slot-hole-badge
                        class="cond-badge"
                        :label=${`cond ${this.count}`}
                    />
                `,
            )}
            <slot-hole-card class="inner" :heading=${'Inner'}>
                ${match(this.tab, {
                    a: () => tpl`<em class="inner-tab">inner A</em>`,
                    b: () => tpl`<em class="inner-tab">inner B</em>`,
                    c: () => tpl`<em class="inner-tab">inner C</em>`,
                })}
            </slot-hole-card>
        </slot-hole-card>
    `;
}
