# Changelog

All notable changes to the CSV Table Viewer extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.4] - 2026-12-23

### Added
- Works in folders you haven't trusted (Restricted Mode).
- Listed under Data Science.

### Changed
- Shorter README with a screenshot.

## [0.0.3] - 2026-12-22

### Fixed
- **Copy Table** writes valid CSV: quotes, line breaks and headers are quoted properly, empty headers stay empty, and a value of `(empty)` is kept.
- A quote in the middle of a value (`5" pipe`) no longer swallows the rest of the file.
- The header row stays in view while you scroll.
- **CSV: Open as Table** works from the Command Palette.
- The search stays applied when the file changes, and searching an empty file no longer fails.
- Large files open and search faster, because rows are added as you scroll.

### Security
- The page's Content Security Policy allows only its own script and style, instead of any inline code.
- Removed an unused message that let the page rewrite the file.

### Changed
- New icon.

## [0.0.2] - 2026-07-17

### Added
- Initial CSV Table Viewer extension
- Interactive table display for CSV files
- Search functionality to filter table rows
- Copy table data to clipboard
- Toggle word wrap for better readability
- VS Code theme integration
- MIT License

### Features
- Custom editor for CSV files
- Right-click context menu "Open as Table"
- Sticky header rows
- Row highlighting on hover
- Empty cell indicators
- Responsive design

## [0.0.1] - 2025-10-03

### Added
- Initial release of CSV Table Viewer extension
