# CSV Viewer Native

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![VS Code Marketplace](https://img.shields.io/badge/VS_Marketplace-Extension-blue?logo=visual-studio-code)](https://marketplace.visualstudio.com/items?itemName=knowlesy.csv-viewer-native)

View CSV files as a searchable table. Read-only.

![A CSV file open as a table, filtered by a search](images/csv-table.png)

## Features

- **Search** filters the rows as you type, across every column. Case doesn't matter.
- **Copy Table** copies the rows you can see to the clipboard as CSV.
- **Toggle Word Wrap** wraps long values.
- The header row stays in view while you scroll.
- Empty cells are marked.
- Colours follow your VS Code theme.
- Quoted values can contain commas, line breaks and doubled quotes.

## Use it

Right-click a `.csv` file in the Explorer and choose **Open as Table**, or run **CSV: Open as Table** from the Command Palette.

## Limits

- Commas only: tabs and semicolons are not treated as separators.
- Spaces at the start and end of a value are not shown or copied.
- The whole file is read into memory, so very large files are slow to open and search.
- You can't edit in the table.

## Develop

```bash
npm install
npm test
```

Press **F5** to try the extension on the file in `examples`.

## Licence

[MIT](LICENSE)
