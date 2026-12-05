import { stdin, stdout } from 'node:process';

const TAG = /<([A-Z][A-Za-z0-9]*)\b/g;
const TPL = /\btpl`([\s\S]*?)`/g;

const byte = (text, index) => Buffer.byteLength(text.slice(0, index), 'utf8');

const tags = (content) => {
    const found = [];
    for (const tpl of content.matchAll(TPL)) {
        const body = tpl.index + tpl[0].indexOf('`') + 1;
        for (const tag of tpl[1].matchAll(TAG))
            found.push({ name: tag[1], at: body + tag.index + 1 });
    }
    return found;
};

const transform = ({ content }) => {
    const found = tags(content);
    const total = Buffer.byteLength(content, 'utf8');
    if (found.length === 0)
        return { text: content, extension: '.ts', mappings: [[0, total, 0, total, 0]] };

    const mappings = [];
    let cursor = 0;
    for (const { name, at } of found) {
        const start = byte(content, at);
        if (start > cursor) mappings.push([cursor, start - cursor, cursor, start - cursor, 0]);
        cursor = start + Buffer.byteLength(name, 'utf8');
    }
    if (total > cursor) mappings.push([cursor, total - cursor, cursor, total - cursor, 0]);

    let text = `${content}\nvoid [`;
    found.forEach(({ name, at }, i) => {
        if (i > 0) text += ', ';
        const virtual = Buffer.byteLength(text, 'utf8');
        const length = Buffer.byteLength(name, 'utf8');
        mappings.push([virtual, length, byte(content, at), length, 2]);
        text += name;
    });
    text += '];\n';
    return { text, extension: '.ts', mappings };
};

const handle = (method, params) => {
    switch (method) {
        case 'initialize':
            return { positionEncoding: 'utf-8', diagnosticSource: 'elx' };
        case 'openProject':
            return {};
        case 'closeProject':
            return null;
        case 'transform':
            return transform(params);
        default:
            throw new Error(`unknown method ${method}`);
    }
};

const send = (message) => {
    const body = Buffer.from(JSON.stringify(message), 'utf8');
    stdout.write(`Content-Length: ${body.length}\r\n\r\n`);
    stdout.write(body);
};

let buffer = Buffer.alloc(0);
stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
        const end = buffer.indexOf('\r\n\r\n');
        if (end < 0) return;
        const length = Number(/Content-Length: (\d+)/i.exec(buffer.subarray(0, end).toString())[1]);
        if (buffer.length < end + 4 + length) return;
        const message = JSON.parse(buffer.subarray(end + 4, end + 4 + length).toString('utf8'));
        buffer = buffer.subarray(end + 4 + length);
        if (message.id === undefined) continue;
        try {
            send({ jsonrpc: '2.0', id: message.id, result: handle(message.method, message.params) });
        } catch (error) {
            send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: String(error) } });
        }
    }
});
