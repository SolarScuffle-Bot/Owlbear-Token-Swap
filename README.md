# Token Swap for Owlbear Rodeo

Bulk image replacement with reusable tables. GM only.

## Install

Add the extension in Owlbear Rodeo using https://solarscuffle-bot.github.io/Owlbear-Token-Swap/manifest-v2.1.0.json

The standalone [preview](https://solarscuffle-bot.github.io/Owlbear-Token-Swap/) uses simulated forest assets. GitHub Pages serves the static files directly; no build or local server is required.

## Pair images

1. Select a table, then **Add pairs**.
2. Choose source images from the map, the local picker, or Owlbear's multi-image library picker. Click images to toggle, Shift-click to select a range, or use **Select shown** after filtering. Number badges show the order.
3. Select exactly the same number of targets.
4. Review pairs using **Name similarity** (default) or **Selection order**. Drag target cells onto other targets, or click two target cells, to exchange them. Uncertain name matches are outlined.
5. Add the pairs. Existing source rules are updated. Click any cell later to change it; drag within a column to exchange images.

Owlbear's library picker does not document the order of the returned assets. Number badges show the actual received order; to specify exact order, clear the selection and click imported thumbnails in the desired sequence.

The matcher uses normalized names, seasonal modifier removal, numeric identity, character bigram similarity, token overlap, and maximum-weight one-to-one assignment. It suggests matches rather than applying scene changes automatically.

## Fill captured sources

Use **Capture Types** from the extended scene menu to add selected image types as source rows. Then click **Fill N targets**, choose a batch of replacement images in Owlbear's library picker, and the matcher fills the existing empty cells in one pass. Completed rules are preserved. Weak or ambiguous suggestions are marked for review, and unrelated or unavailable targets leave their cells empty. There is no requirement to pick exactly N images in this workflow; the separate Add pairs wizard still supports equal-sized sets and selection order.

**Match known targets** in the overflow menu performs a one-click conservative match against scene images and previously available assets. It excludes the table's source types as candidates and requires stronger name similarity. Owlbear's SDK cannot silently enumerate the entire library, so previously unseen assets need to be shared via its native picker.

An image cannot replace itself: identity is checked by image URL rather than name. Distinct images with identical names remain valid. Explicit two-way swaps remain possible.

## Apply

Choose Selection, Selected types, or Whole scene and click Replace. The active table can also be applied from the scene's extended context menu. Reverse the table with the column-header arrow. Table management, import/export, sizing, direct replacement, and native scene undo/redo are in the overflow menu.

Only image, grid, and scale are changed. IDs and all other properties are retained. Scene undo/redo are scene-wide, not exclusive to this extension. The live host has returned invalid canUndo/canRedo responses, so these status calls are not made. Test native history and large swaps on a duplicate scene.

## Performance

The UI consumes the full item array supplied by scene change events, coalesces bursts using requestAnimationFrame, deduplicates by asset URL before normalization, and updates counts without rebuilding the rule editor. Selection changes use the event payload and cached item index. Rule and asset lists use lazy image loading and content visibility. Initial load and explicit refresh still query the scene.

## Tests

`npm test` runs the replacement engine and name-pairing unit tests. Live embedded rendering and real-world latency require testing in Owlbear Rodeo.
