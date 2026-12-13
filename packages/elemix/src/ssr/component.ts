export {
    ref,
    raw,
    silo,
    viewData,
} from '@neuralfog/elemix';

export const reactive = <T extends object>(value: T): T => value;

import { $__view } from '@neuralfog/elemix/ssr-runtime';
import type { View } from '../runtime/view';

type SlotChild = { getAttribute(attr: string): string | null };
type FormInternals = { setFormValue(): void; setValidity(): void; form: null };

class SsrComponent<Props = unknown, ViewData = unknown> {
    public children?: SlotChild[];
    public $$__props?: Record<string, unknown>;
    public internals!: FormInternals;

    public get props(): Props {
        return this.$$__props as Props;
    }

    public get view(): View<ViewData> {
        return $__view<ViewData>();
    }

    public hasSlot(name: string): boolean {
        return Array.from(this.children ?? []).some(
            (c) => c.getAttribute('slot') === name,
        );
    }

    public $$__attachFormInternals(): void {
        if (this.internals) return;
        if ((this.constructor as { formAssociated?: boolean }).formAssociated) {
            this.internals = {
                setFormValue() {},
                setValidity() {},
                form: null,
            };
        }
    }
}

export { SsrComponent as Component };
