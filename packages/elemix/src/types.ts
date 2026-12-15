export type Template = {
    strings: TemplateStringsArray;
    values: unknown[];
    key: string;
};

export type Ref<Value> = { value: Value };

export type { Silo } from './runtime/silo';
export type { Shared, View } from './runtime/view';
export type { ElemixApp, ElemixConfig } from './createApp';
