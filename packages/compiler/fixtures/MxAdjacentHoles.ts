import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import './MxAdjTextWhen';
import './MxAdjWhenText';
import './MxAdjWhenWhen';
import './MxAdjTextWhenText';
import './MxAdjElseText';
import './MxAdjBareText';
import './MxAdjTextBare';
import './MxAdjWhenRepeatText';
import './MxAdjStaticWhenText';
import './MxAdjMatchText';
import './MxAdjTextText';
import './MxAdjWhenRepeat';
import './MxAdjRepeatText';
import './MxAdjRootTextWhen';
import './MxAdjRootMixed';
import './MxAdjEmptyRuns';
import './MxAdjEmptyWhen';
import './MxAdjLongWhen';
import './MxAdjSlotted';
import { adjacent } from './mxAdjacent';


// #component
export class MxAdjacentHoles extends Component {
    toggleOn = (): void => {
        adjacent.on = !adjacent.on;
    };

    toggleOff = (): void => {
        adjacent.off = !adjacent.off;
    };

    setT = (): void => {
        adjacent.t = adjacent.t === 'T' ? 'T2' : 'T';
    };

    emptyT = (): void => {
        adjacent.t = '';
    };

    addItem = (): void => {
        adjacent.items.push(String(adjacent.items.length + 1));
    };

    fillE = (): void => {
        adjacent.e = adjacent.e === '' ? 'E' : '';
    };

    flipMode = (): void => {
        adjacent.mode = adjacent.mode === 'a' ? 'b' : 'a';
    };

    template = (): Template => tpl`
        <mx-adj-text-when class="r1"></mx-adj-text-when>
        <mx-adj-when-text class="r2"></mx-adj-when-text>
        <mx-adj-when-when class="r3"></mx-adj-when-when>
        <mx-adj-text-when-text class="r4"></mx-adj-text-when-text>
        <mx-adj-else-text class="r5"></mx-adj-else-text>
        <mx-adj-bare-text class="r6"></mx-adj-bare-text>
        <mx-adj-text-bare class="r7"></mx-adj-text-bare>
        <mx-adj-when-repeat-text class="r8"></mx-adj-when-repeat-text>
        <mx-adj-static-when-text class="r9"></mx-adj-static-when-text>
        <mx-adj-match-text class="r10"></mx-adj-match-text>
        <mx-adj-text-text class="r11"></mx-adj-text-text>
        <mx-adj-when-repeat class="r12"></mx-adj-when-repeat>
        <mx-adj-repeat-text class="r13"></mx-adj-repeat-text>
        <mx-adj-root-text-when class="r14"></mx-adj-root-text-when>
        <mx-adj-root-mixed class="r15"></mx-adj-root-mixed>
        <mx-adj-empty-runs class="r16"></mx-adj-empty-runs>
        <mx-adj-empty-when class="r17"></mx-adj-empty-when>
        <mx-adj-long-when class="r18"></mx-adj-long-when>
        <mx-adj-slotted class="r19"></mx-adj-slotted>
        <button id="toggle-on" @click=${this.toggleOn}>on</button>
        <button id="toggle-off" @click=${this.toggleOff}>off</button>
        <button id="set-t" @click=${this.setT}>t</button>
        <button id="empty-t" @click=${this.emptyT}>empty</button>
        <button id="add-item" @click=${this.addItem}>add</button>
        <button id="fill-e" @click=${this.fillE}>e</button>
        <button id="flip-mode" @click=${this.flipMode}>mode</button>
    `;
}
