import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './SlotTextButton';
import './SlotTextIcon';

// #component
export class SlotTextApp extends Component {
    // #state
    label = 'Open';

    rename = (): void => {
        this.label = this.label === 'Open' ? 'Close' : 'Open';
    };

    template = (): Template => tpl`
        <slot-text-button :href=${'/somewhere'}>
            ${this.label}
            <slot-text-icon />
        </slot-text-button>
        <button class="rename" @click=${this.rename}>rename</button>
    `;
}
