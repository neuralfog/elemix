import { Component, tpl } from '@neuralfog/elemix';
import { repeat, when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import './SlotHoleBadge';

// #component
export class NestedRegionApp extends Component {
    // #state
    count = 0;

    // #state
    show = true;

    // #state
    items = ['one', 'two'];

    inc = (): void => {
        this.count++;
    };

    toggle = (): void => {
        this.show = !this.show;
    };

    push = (): void => {
        this.items.push(`item-${this.items.length + 1}`);
    };

    template = (): Template => tpl`
        <div class="wrap">
            <b class="lead">${this.count}</b>
            ${when(this.show, () => tpl`<p class="plain">plain</p>`)} ${when(
                this.show,
                () => tpl`
                    <slot-hole-badge
                        class="seated"
                        :label=${`seat ${this.count}`}
                    />
                `,
            )}
            <ul class="list">
                ${repeat(
                    this.items,
                    (item) => tpl`<li>${item}</li>`,
                    (item) => item,
                )}
            </ul>
            <span class="tail" data-count=${this.count}>${this.count}</span>
            <button class="inc" @click=${this.inc}>inc</button>
            <button class="toggle" @click=${this.toggle}>toggle</button>
            <button class="push" @click=${this.push}>push</button>
        </div>
    `;
}
