# Proposal: Replicate Plate Playground Template

## Background
The user wants a "1:1" replication of the [Plate Playground Template](https://github.com/udecode/plate-playground-template) UI and interaction for the `mindnote` project. This involves upgrading the current basic Plate editor to a full-featured, professional rich-text editor experience.

## Objectives
1.  **UI Consistency**: Match the clean, modern look of the Playground (Shadcn UI style).
2.  **Interaction Parity**: Implement key interactions:
    -   **Fixed Toolbar**: Sticky top bar with comprehensive formatting tools.
    -   **Floating Toolbar**: Contextual formatting menu on text selection.
    -   **Slash Commands**: `/` menu for inserting blocks.
    -   **Link Tooltip**: Inline link editing.
    -   **Draggable Blocks**: Drag handle for reordering blocks (if feasible).
3.  **AI Integration**: Seamlessly integrate AI actions (Continue, Rewrite, Summarize) into the toolbars.

## Non-Goals
-   Backend changes (beyond existing AI proxy).
-   Collaboration features (cursors) for now.
