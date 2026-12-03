import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

type Point = { label: string; visitors: number; views: number };

const points: Point[] = [
    { label: 'Mon', visitors: 10, views: 30 },
    { label: 'Tue', visitors: 20, views: 50 },
    { label: 'Wed', visitors: 15, views: 40 },
    { label: 'Thu', visitors: 25, views: 70 },
];

// #component
export class HoverTipApp extends Component {
    // #state
    hover = -1;

    // #state
    metric = 'visitors';

    point = (): Point => points[this.hover];

    current = (point: Point): number =>
        this.metric === 'views' ? point.views : point.visitors;

    move = (event: PointerEvent): void => {
        const box = (
            event.currentTarget as HTMLElement
        ).getBoundingClientRect();
        const ratio = Math.min(
            Math.max((event.clientX - box.left) / box.width, 0),
            1,
        );
        this.hover = Math.round(ratio * (points.length - 1));
    };

    leave = (): void => {
        this.hover = -1;
    };

    toggle = (): void => {
        this.metric = this.metric === 'views' ? 'visitors' : 'views';
    };

    template = (): Template => tpl`
        <div
            class="plot"
            style="width: 400px; height: 100px; background: #eee"
            @pointermove=${this.move}
            @pointerleave=${this.leave}
        >
            ${when(
                this.hover >= 0,
                () => tpl`
                    <div class="tip">
                        <strong class="label">${this.point().label}</strong>
                        <b class="value">${this.current(this.point())}</b>
                    </div>
                `,
            )}
        </div>
        <button class="metric" @click=${this.toggle}>${this.metric}</button>
    `;
}
