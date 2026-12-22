import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { parseCsv } from './utils/csvParser';

export class CsvEditorProvider implements vscode.CustomTextEditorProvider {
    public static register(context: vscode.ExtensionContext): vscode.Disposable {
        const provider = new CsvEditorProvider(context);
        const providerRegistration = vscode.window.registerCustomEditorProvider(
            CsvEditorProvider.viewType,
            provider
        );
        return providerRegistration;
    }

    private static readonly viewType = 'csvViewerNative.csvEditor';

    constructor(private readonly context: vscode.ExtensionContext) {}

    public async resolveCustomTextEditor(
        document: vscode.TextDocument,
        webviewPanel: vscode.WebviewPanel,
        _token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true,
            localResourceRoots: [],
        };

        webviewPanel.webview.html = this.getHtmlForWebview();

        function updateWebview() {
            const parsedArray = parseCsv(document.getText());
            webviewPanel.webview.postMessage({
                type: 'update',
                data: parsedArray,
            });
        }

        const changeDocumentSubscription = vscode.workspace.onDidChangeTextDocument(e => {
            if (e.document.uri.toString() === document.uri.toString()) {
                updateWebview();
            }
        });

        webviewPanel.onDidDispose(() => {
            changeDocumentSubscription.dispose();
        });

        updateWebview();
    }

    private getHtmlForWebview(): string {
        const nonce = randomBytes(16).toString('hex');
        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>CSV Table Viewer</title>
            <style nonce="${nonce}">
                body {
                    font-family: var(--vscode-font-family);
                    font-size: var(--vscode-font-size);
                    color: var(--vscode-foreground);
                    background-color: var(--vscode-editor-background);
                    margin: 0;
                    padding: 20px;
                    box-sizing: border-box;
                    height: 100vh;
                    display: flex;
                    flex-direction: column;
                }
                
                .container {
                    flex: 1;
                    min-height: 0;
                    overflow: auto;
                }
                
                table {
                    width: 100%;
                    border-collapse: collapse;
                    background-color: var(--vscode-editor-background);
                }
                
                th, td {
                    border: 1px solid var(--vscode-panel-border);
                    padding: 8px 12px;
                    text-align: left;
                    white-space: nowrap;
                }
                
                .wrap td {
                    white-space: normal;
                    word-break: break-word;
                }
                
                th {
                    /* The highlight colour can be see-through, and rows scroll under the header. */
                    background: linear-gradient(var(--vscode-editor-lineHighlightBackground, transparent), var(--vscode-editor-lineHighlightBackground, transparent)), var(--vscode-editor-background);
                    font-weight: bold;
                    position: sticky;
                    top: 0;
                    z-index: 10;
                }
                
                tr:nth-child(even) {
                    background-color: var(--vscode-editor-lineHighlightBackground);
                }
                
                tr:hover {
                    background-color: var(--vscode-list-hoverBackground);
                }
                
                .info {
                    margin-bottom: 10px;
                    font-size: 0.9em;
                    color: var(--vscode-descriptionForeground);
                }
                
                .empty-cell {
                    color: var(--vscode-descriptionForeground);
                    font-style: italic;
                }
                
                .toolbar {
                    margin-bottom: 20px;
                    padding: 10px;
                    background-color: var(--vscode-editor-lineHighlightBackground);
                    border-radius: 4px;
                    display: flex;
                    gap: 10px;
                    align-items: center;
                }
                
                button {
                    background-color: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    border: none;
                    padding: 6px 12px;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 0.9em;
                }
                
                button:hover {
                    background-color: var(--vscode-button-hoverBackground);
                }
                
                .search-input {
                    background-color: var(--vscode-input-background);
                    color: var(--vscode-input-foreground);
                    border: 1px solid var(--vscode-input-border);
                    padding: 6px 8px;
                    border-radius: 3px;
                    font-size: 0.9em;
                }
            </style>
        </head>
        <body>
            <div class="toolbar">
                <span>CSV Table Viewer</span>
                <input type="text" class="search-input" id="searchInput" placeholder="Search in table..." />
                <button id="copyButton">Copy Table</button>
                <button id="wrapButton">Toggle Word Wrap</button>
            </div>
            
            <div class="info" id="info">Loading...</div>
            
            <div class="container" id="container">
                <table id="csvTable">
                    <thead id="tableHead"></thead>
                    <tbody id="tableBody"></tbody>
                </table>
            </div>

            <script nonce="${nonce}">
                const vscode = acquireVsCodeApi();
                let csvData = [];
                let filteredData = [];
                const container = document.getElementById('container');
                const CHUNK = 500;
                let renderedRows = 1; // the header counts as one

                // Listen for messages from the extension
                window.addEventListener('message', event => {
                    const message = event.data;
                    switch (message.type) {
                        case 'update':
                            const drawnRows = renderedRows;
                            csvData = message.data;
                            searchTable();
                            // Redraw as many rows as before, so the scroll position holds.
                            while (renderedRows < Math.min(drawnRows, filteredData.length)) {
                                renderMoreRows();
                            }
                            break;
                    }
                });

                function renderTable() {
                    const thead = document.getElementById('tableHead');
                    const tbody = document.getElementById('tableBody');
                    const info = document.getElementById('info');
                    
                    if (filteredData.length === 0) {
                        info.textContent = 'No data to display';
                        thead.innerHTML = '';
                        tbody.innerHTML = '';
                        return;
                    }

                    // Update info
                    const totalRows = csvData.length - 1; // Excluding header
                    const filteredRows = filteredData.length - 1;
                    const columns = csvData[0] ? csvData[0].length : 0;
                    
                    if (filteredRows !== totalRows) {
                        info.textContent = \`Showing \${filteredRows} of \${totalRows} rows, \${columns} columns\`;
                    } else {
                        info.textContent = \`\${totalRows} rows, \${columns} columns\`;
                    }

                    // Render header
                    thead.innerHTML = '';
                    if (filteredData.length > 0) {
                        const headerRow = document.createElement('tr');
                        filteredData[0].forEach(header => {
                            const th = document.createElement('th');
                            th.textContent = header || '(Empty)';
                            headerRow.appendChild(th);
                        });
                        thead.appendChild(headerRow);
                    }

                    // Render body
                    tbody.innerHTML = '';
                    renderedRows = 1;
                    renderMoreRows();
                }

                // A large file would freeze the page if every row was added at once.
                function renderMoreRows() {
                    const tbody = document.getElementById('tableBody');
                    const end = Math.min(filteredData.length, renderedRows + CHUNK);
                    for (let i = renderedRows; i < end; i++) {
                        const row = document.createElement('tr');
                        filteredData[i].forEach(cell => {
                            const td = document.createElement('td');
                            if (cell === '' || cell === undefined || cell === null) {
                                td.innerHTML = '<span class="empty-cell">(empty)</span>';
                            } else {
                                td.textContent = cell;
                            }
                            
                            row.appendChild(td);
                        });
                        tbody.appendChild(row);
                    }
                    renderedRows = Math.max(renderedRows, end);
                }

                function searchTable() {
                    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
                    
                    if (!searchTerm || csvData.length === 0) {
                        filteredData = [...csvData];
                    } else {
                        filteredData = [csvData[0]]; // Keep header
                        for (let i = 1; i < csvData.length; i++) {
                            const row = csvData[i];
                            if (row.some(cell => cell.toLowerCase().includes(searchTerm))) {
                                filteredData.push(row);
                            }
                        }
                    }
                    
                    renderTable();
                }

                function exportToClipboard() {
                    const quote = cell => /[",\\r\\n]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell;
                    const csvContent = filteredData.map(row => row.map(quote).join(',') + '\\n').join('');
                    
                    navigator.clipboard.writeText(csvContent).then(() => {
                        // Could show a notification here
                        console.log('Table copied to clipboard');
                    });
                }

                function toggleWordWrap() {
                    document.getElementById('csvTable').classList.toggle('wrap');
                }

                // Search functionality
                document.getElementById('searchInput').addEventListener('input', searchTable);
                document.getElementById('copyButton').addEventListener('click', exportToClipboard);
                document.getElementById('wrapButton').addEventListener('click', toggleWordWrap);
                container.addEventListener('scroll', () => {
                    if (container.scrollTop + container.clientHeight > container.scrollHeight - 1000) {
                        renderMoreRows();
                    }
                });
            </script>
        </body>
        </html>`;
    }
}
