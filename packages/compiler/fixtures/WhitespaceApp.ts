import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class WhitespaceApp extends Component {
    // #state
    name = 'Ada';

    rename = (): void => {
        this.name = 'Grace';
    };

    template = (): Template => tpl`
        <p class="inline">
            the <code>#state</code> <a href="#x">hint</a> and
            <b>bold</b> <i>italic</i>
        </p>
        <p class="dynamic">
            <b>Hello</b> <span class="name">${this.name}</span> <em>there</em>
        </p>
        <div class="stacked">
            <span>a</span>
            <span>b</span>
        </div>
        <button class="rename" @click=${this.rename}>Rename</button>
    `;
}
