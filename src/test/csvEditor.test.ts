import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as vm from 'vm';

const h = vi.hoisted(() => ({
    provider: undefined as any,
    commands: {} as Record<string, (...a: any[]) => any>,
    ran: [] as any[][],
    errors: [] as string[],
    active: undefined as any,
    onChange: undefined as any,
}));

vi.mock('vscode', () => ({
    window: {
        registerCustomEditorProvider: (_id: string, p: any) => { h.provider = p; return { dispose() {} }; },
        get activeTextEditor() { return h.active; },
        showErrorMessage: (m: string) => { h.errors.push(m); },
    },
    commands: {
        registerCommand: (id: string, f: any) => { h.commands[id] = f; return { dispose() {} }; },
        executeCommand: async (...a: any[]) => { h.ran.push(a); },
    },
    workspace: { onDidChangeTextDocument: (f: any) => { h.onChange = f; return { dispose() {} }; } },
}));

import { activate } from '../extension';

/** The few DOM features the page uses. */
class El {
    children: El[] = [];
    listeners: Record<string, () => void> = {};
    classes = new Set<string>();
    className = '';
    value = '';
    scrollTop = 0;
    scrollHeight = 0;
    clientHeight = 0;
    private text = '';
    classList = { toggle: (c: string) => this.classes.has(c) ? !this.classes.delete(c) : !!this.classes.add(c) };
    appendChild(c: El) { this.children.push(c); }
    addEventListener(t: string, f: () => void) { this.listeners[t] = f; }
    get textContent(): string { return this.text + this.children.map(c => c.textContent).join(''); }
    set textContent(t: string) { this.children = []; this.text = t; }
    set innerHTML(t: string) { this.textContent = t.replace(/<[^>]*>/g, ''); }
}

/** Opens `text` in the editor and runs the page's own script against the DOM above. */
async function open(text: string) {
    let current = text;
    const elements: Record<string, El> = {};
    let copied = '';
    let onMessage: (e: any) => void = () => {};
    const received: any[] = [];
    const uri = { toString: () => 'file:///a.csv' };
    const document = { uri, getText: () => current, lineCount: 1 };
    const webview = {
        options: {} as any, html: '', cspSource: 'csp:',
        postMessage: (m: any) => { received.push(m); onMessage({ data: m }); },
        onDidReceiveMessage: () => {},
    };
    await h.provider.resolveCustomTextEditor(document, { webview, onDidDispose() {} }, {});
    vm.runInNewContext(/<script[^>]*>([\s\S]*)<\/script>/.exec(webview.html)![1], {
        acquireVsCodeApi: () => ({}),
        window: { addEventListener: (_t: string, f: any) => { onMessage = f; } },
        document: { getElementById: (id: string) => (elements[id] ??= new El()), createElement: () => new El() },
        navigator: { clipboard: { writeText: async (t: string) => { copied = t; } } },
        console,
    });
    onMessage({ data: received[0] });
    const rows = () => elements.tableBody.children.map(r => r.children.map(c => c.textContent));
    return {
        webview, rows, elements,
        header: () => elements.tableHead.children[0]?.children.map(c => c.textContent),
        search(t: string) { elements.searchInput.value = t; elements.searchInput.listeners.input(); },
        copy() { elements.copyButton.listeners.click(); return copied; },
        scrollToEnd() { elements.container.scrollTop = elements.container.scrollHeight; elements.container.listeners.scroll(); },
        change(t: string) { current = t; h.onChange({ document }); },
    };
}

beforeAll(() => activate({ subscriptions: [] } as any));
beforeEach(() => { h.ran = []; h.errors = []; h.active = undefined; });

describe('table page', () => {
    it('shows the header and rows', async () => {
        const p = await open('a,b\n1,2\n3,');
        expect(p.header()).toEqual(['a', 'b']);
        expect(p.rows()).toEqual([['1', '2'], ['3', '(empty)']]);
        expect(p.elements.info.textContent).toBe('2 rows, 2 columns');
    });

    it('copies valid CSV with the original values', async () => {
        const text = 'a,,"c,1"\n"q""x",(empty),"l1\nl2"\n,z,\n';
        expect((await open(text)).copy()).toBe(text);
    });

    it('copies only the rows that match the search', async () => {
        const p = await open('a\none\ntwo');
        p.search('TWO');
        expect(p.copy()).toBe('a\ntwo\n');
    });

    it('keeps the search when the file changes', async () => {
        const p = await open('a\none\ntwo');
        p.search('one');
        p.change('a\none\ntwo\none more');
        expect(p.rows()).toEqual([['one'], ['one more']]);
    });

    it('survives a search in an empty file', async () => {
        const p = await open('');
        p.search('x');
        expect(p.elements.info.textContent).toBe('No data to display');
    });

    it('adds rows of a large file as you scroll, and copies all of them', async () => {
        const p = await open('n\n' + Array.from({ length: 2500 }, (_, i) => i).join('\n'));
        expect(p.rows().length).toBeLessThan(2500);
        expect(p.elements.info.textContent).toBe('2500 rows, 1 columns');
        for (let i = 0; i < 5; i++) { p.scrollToEnd(); }
        expect(p.rows().map(r => Number(r[0]))).toEqual(Array.from({ length: 2500 }, (_, i) => i));
        expect(p.copy().split('\n').length).toBe(2502);
    });

    it('keeps the rows already drawn when the file changes', async () => {
        const text = 'n\n' + Array.from({ length: 2500 }, (_, i) => i).join('\n');
        const p = await open(text);
        p.scrollToEnd();
        p.scrollToEnd();
        const drawn = p.rows().length;
        p.change(text + '\nlast');
        expect(p.rows().length).toBeGreaterThanOrEqual(drawn);
    });

    it('only allows its own script and style, and no local files', async () => {
        const { webview } = await open('a');
        const csp = /Content-Security-Policy" content="([^"]+)"/.exec(webview.html)![1];
        const nonce = /<script nonce="(\w{16,})">/.exec(webview.html)![1];
        expect(csp).toBe(`default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';`);
        expect(webview.html).not.toMatch(/\son\w+=/);
        expect(webview.options.localResourceRoots).toEqual([]);
    });
});

describe('CSV: Open as Table', () => {
    const run = (uri?: unknown) => h.commands['csvViewerNative.openCsvTable'](uri);

    it('opens the file chosen in the Explorer', async () => {
        await run('explorer-uri');
        expect(h.ran).toEqual([['vscode.openWith', 'explorer-uri', 'csvViewerNative.csvEditor']]);
    });

    it('opens the active file from the Command Palette', async () => {
        h.active = { document: { uri: 'active-uri' } };
        await run();
        expect(h.ran).toEqual([['vscode.openWith', 'active-uri', 'csvViewerNative.csvEditor']]);
    });

    it('says what to do when no file is open', async () => {
        await run();
        expect(h.ran).toEqual([]);
        expect(h.errors).toEqual(['Open a CSV file first, then run this command again.']);
    });
});
