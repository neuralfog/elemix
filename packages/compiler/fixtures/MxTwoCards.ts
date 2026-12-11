import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class MxFirstCard extends Component {
    // #state
    open = true;

    flip = (): void => {
        this.open = !this.open;
    };

    template = (): Template => tpl`
        <p class="first">${when(this.open, tpl`<b>first</b>`)}</p>
        <button id="flip-first" @click=${this.flip}>flip</button>
    `;
}

// #component
export class MxSecondCard extends Component {
    // #state
    open = true;

    flip = (): void => {
        this.open = !this.open;
    };

    template = (): Template => tpl`
        <p class="second">${when(this.open, tpl`<i>second</i>`)}</p>
        <button id="flip-second" @click=${this.flip}>flip</button>
    `;
}

// #component
export class MxTwoCards extends Component {
    template = (): Template => tpl`
        <mx-first-card></mx-first-card>
        <mx-second-card></mx-second-card>
    `;
}
