import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class AttackProbe extends Component {
    template = (): Template => tpl`
        <div class="attack">
            <span class="text">${this.view.params.p ?? ''}</span>
            <a class="attr" title=${this.view.params.p ?? ''}>link</a>
            <input class="val" value=${this.view.params.p ?? ''} />
        </div>
    `;
}
