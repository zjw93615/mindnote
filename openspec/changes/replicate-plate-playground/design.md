# Design: Replicate Plate Playground UI

## Overview
Replicate the visual style and interaction patterns of the Plate Playground Template using the latest `@platejs/*` ecosystem and custom React components styled with Tailwind CSS (Shadcn UI theme).

## UI Components

### 1. Fixed Toolbar (Top)
-   **Structure**: Sticky header.
-   **Groups**:
    -   **History**: Undo/Redo.
    -   **Basic Marks**: Bold, Italic, Underline, Strikethrough, Code.
    -   **Blocks**: Heading 1-3, Quote, Code Block.
    -   **Lists**: Bullet, Ordered.
    -   **Alignment**: Left, Center, Right, Justify.
    -   **Insert**: Image, Link, Table.
    -   **AI Actions**: Dropdown or button group (Continue, Rewrite, Summarize).
-   **Implementation**: `@radix-ui/react-toolbar` with custom `ToolbarButton` and `ToolbarToggleItem` components.

### 2. Floating Toolbar (Selection)
-   **Trigger**: Text selection.
-   **Content**: Condensed formatting tools (Bold, Italic, Underline) + "Ask AI" button.
-   **Implementation**: `@platejs/floating` (if available) or manual `useFloating` / `react-popper` implementation hooked into Plate selection state.
    -   *Fallback*: Simple absolute positioned div calculated from selection rect.

### 3. Slash Command Menu (/)
-   **Trigger**: Typing `/` at start of line.
-   **Content**: List of block types to insert (Heading, List, Quote, Code Block, Table, Image).
-   **Implementation**: `cmdk` library for accessible command palette.
    -   Filtered list based on input.
    -   Keyboard navigation (Up/Down/Enter).

### 4. Link Tooltip
-   **Trigger**: Clicking a link node or selecting link text.
-   **Content**: Edit URL input + Open/Unlink buttons.
-   **Implementation**: `@radix-ui/react-popover` anchored to the link element.

### 5. Draggable Blocks (Optional/Advanced)
-   **Trigger**: Hovering over a block.
-   **UI**: Six-dots handle on the left margin.
-   **Interaction**: Drag to reorder.
-   **Implementation**: Requires `dnd-kit` or native HTML5 drag/drop API integration with Plate nodes. *Scope: Basic implementation if feasible, otherwise skip for MVP.*

## Styling (Shadcn UI Theme)
-   **Colors**: Semantic variables (`--background`, `--foreground`, `--muted`, `--accent`, etc.) defined in `index.css`.
-   **Typography**: `@tailwindcss/typography` (`prose`) for content.
-   **Icons**: `lucide-react`.
-   **Animation**: `tailwindcss-animate` for dropdowns/popovers.

## Dependencies
-   `@radix-ui/react-toolbar`
-   `@radix-ui/react-popover`
-   `@radix-ui/react-tooltip`
-   `@radix-ui/react-dropdown-menu`
-   `cmdk`
-   `lucide-react`
-   `clsx`, `tailwind-merge`
