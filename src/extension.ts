import * as vscode from 'vscode';
import { CsvEditorProvider } from './csvEditorProvider';

export function activate(context: vscode.ExtensionContext) {
    // Register the custom editor provider
    const provider = new CsvEditorProvider(context);
    
    const customEditorProviderRegistration = vscode.window.registerCustomEditorProvider(
        'csvViewerNative.csvEditor',
        provider,
        {
            webviewOptions: {
                retainContextWhenHidden: true,
            },
            supportsMultipleEditorsPerDocument: false,
        }
    );

    // Register the command to open CSV as table
    const openCsvTableCommand = vscode.commands.registerCommand('csvViewerNative.openCsvTable', (uri?: vscode.Uri) => {
        // The Command Palette passes no file, so use the active one.
        const target = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!target) {
            vscode.window.showErrorMessage('Open a CSV file first, then run this command again.');
            return;
        }
        return vscode.commands.executeCommand('vscode.openWith', target, 'csvViewerNative.csvEditor');
    });

    context.subscriptions.push(customEditorProviderRegistration, openCsvTableCommand);
}

export function deactivate() {}
