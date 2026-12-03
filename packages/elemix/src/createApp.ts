export type ElemixConfig = {
    cloak?: string;
    shadow?: boolean;
    reset?: string;
};

export type ElemixApp = {
    config(patch: Partial<ElemixConfig>): ElemixApp;
    mount(target: string | Element): ElemixApp;
};

declare global {
    interface Window {
        __elemix__?: { config: ElemixConfig };
    }
}

const setConfig = (patch: Partial<ElemixConfig>): void => {
    window.__elemix__ = {
        config: { ...(window.__elemix__?.config ?? {}), ...patch },
    };
};

export const createApp = (root?: CustomElementConstructor): ElemixApp => {
    const app: ElemixApp = {
        config(patch) {
            setConfig(patch);
            return app;
        },
        mount(target) {
            const host =
                typeof target === 'string'
                    ? document.querySelector(target)
                    : target;
            if (root && host) host.append(new root());
            return app;
        },
    };

    return app;
};
