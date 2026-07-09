# NameIt Manual QA Checklist

Use this checklist before every Figma Community submission or release build.

Release:
Tester:
Figma version:
OS/browser:
Plugin build:
Date:

## Preflight

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Production build | Run `npm run build` from the `NameIt` folder. | TypeScript and Vite build complete successfully. `dist/code.js` and `dist/ui.html` are generated. | [ ] Pass / [ ] Fail |
| Manifest import | In Figma, use Plugins > Development > Import plugin from manifest and select `manifest.json`. | Plugin imports without manifest validation errors. | [ ] Pass / [ ] Fail |
| Fresh launch | Open the plugin from a normal Figma design file. | UI opens at the expected size, default settings are populated, and no console error appears. | [ ] Pass / [ ] Fail |
| Close button | Click the plugin close control. | Plugin closes cleanly with no console error. | [ ] Pass / [ ] Fail |
| Reopen after close | Reopen the plugin after closing it. | Defaults reset, UI is responsive, and current selection state is detected. | [ ] Pass / [ ] Fail |

## Selection States

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Empty selection | Open the plugin with nothing selected. | UI shows an empty-selection state and generation is disabled or blocked with a friendly message. No crash. | [ ] Pass / [ ] Fail |
| Selection cleared while open | Select icons, open the plugin, then clear the selection. | UI updates to empty-selection state without stale previews or console errors. | [ ] Pass / [ ] Fail |
| Single component icon | Select one local component icon and open the plugin. | Icon is detected, preview renders, and documentation generation is available. | [ ] Pass / [ ] Fail |
| Single instance icon | Select one local instance icon and open the plugin. | Instance is detected and preview renders without using deprecated sync component APIs. | [ ] Pass / [ ] Fail |
| Single vector icon | Select one standalone vector icon. | Vector is detected, preview renders, and generated documentation includes one labeled icon. | [ ] Pass / [ ] Fail |
| Single frame icon | Select one frame that represents an icon. | Frame is detected as an icon container and can generate a documentation card. | [ ] Pass / [ ] Fail |
| Single group icon | Select one group that represents an icon. | Group is detected and generation succeeds. | [ ] Pass / [ ] Fail |
| Multiple icons | Select multiple supported icon nodes. | All supported icons are listed, previews render where available, and generation includes all valid icons. | [ ] Pass / [ ] Fail |
| Mixed valid and invalid selection | Select icons together with unsupported nodes such as text-only or image-only layers. | Supported icons are processed and unsupported nodes are ignored or reported without crashing. | [ ] Pass / [ ] Fail |
| Selection changed quickly | Rapidly switch between empty, single, and multiple selections while the plugin is open. | UI always reflects the latest selection and does not show stale loading results. | [ ] Pass / [ ] Fail |
| Deleted selected node | Select an icon, open the plugin, delete the icon while the plugin is open, then trigger generation. | Plugin shows an error or updated empty state. No unhandled Promise rejection. | [ ] Pass / [ ] Fail |
| Invalid stale node reference | Select icons, duplicate/delete some of them, switch selection, and generate from the current UI state. | Only available current nodes are used. Missing nodes are skipped or reported safely. | [ ] Pass / [ ] Fail |

## Icon Types And Layer Edge Cases

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Nested instances | Create an icon component containing nested instances, select it, and generate documentation. | Nested instances export/render correctly or are skipped safely. No main component error. | [ ] Pass / [ ] Fail |
| Deeply nested icon frame | Place supported icon nodes several levels inside frames/groups and select the parent frame. | Discovery finds supported descendants and does not freeze. | [ ] Pass / [ ] Fail |
| Component set selection | Select a component set with variants. | Variants are detected or grouped appropriately, and generation does not crash. | [ ] Pass / [ ] Fail |
| Individual variant selection | Select one variant inside a component set. | Variant is processed as a component icon with a clean label. | [ ] Pass / [ ] Fail |
| Multiple component sets | Select icons from two or more component sets. | Library analysis groups families correctly and generation succeeds. | [ ] Pass / [ ] Fail |
| Remote library component | Insert an instance from a published remote library, select it, and open the plugin. | Instance is detected using async component APIs. No dynamic-page API rejection. | [ ] Pass / [ ] Fail |
| Missing remote reference | Use a remote instance whose source library is unavailable or inaccessible. | Plugin still processes the instance name or skips safely with no crash. | [ ] Pass / [ ] Fail |
| Detached instance | Detach a library instance, select the detached result, and generate documentation. | Detached layers are treated as regular supported nodes and generation succeeds. | [ ] Pass / [ ] Fail |
| Boolean operation icon | Select union/subtract/intersect/exclude boolean icons. | Boolean icons preview and generate correctly. | [ ] Pass / [ ] Fail |
| SVG pasted icon | Paste an SVG into Figma, select the resulting vector/group, and generate documentation. | SVG-derived layers are detected and exported safely. | [ ] Pass / [ ] Fail |
| SVG with masks/clips | Test an SVG icon that includes masks, clips, or compound paths. | Preview does not break the UI. Generated card preserves expected appearance or fails gracefully. | [ ] Pass / [ ] Fail |
| Hidden icon layer | Hide one selected icon or hide children inside an icon, then generate documentation. | Hidden layers do not cause traversal/export crashes. Expected visible output is generated. | [ ] Pass / [ ] Fail |
| Hidden parent frame | Select a hidden parent frame containing icons. | Plugin handles the selection safely and does not crash. | [ ] Pass / [ ] Fail |
| Locked icon layer | Lock selected icons and generate documentation. | Plugin reads locked layers and creates new documentation without attempting unsafe edits to locked nodes. | [ ] Pass / [ ] Fail |
| Locked parent frame | Lock the selected parent frame containing icons and generate documentation. | Plugin can read the locked hierarchy or reports a friendly error. No crash. | [ ] Pass / [ ] Fail |
| Auto layout source frame | Select an auto-layout frame containing icons. | Discovery works and source auto-layout settings do not break generation. | [ ] Pass / [ ] Fail |
| Auto layout generated output | Generate documentation and inspect the created documentation frame. | Cards and sections align correctly with expected spacing, wrapping, and no overlap. | [ ] Pass / [ ] Fail |
| Image layer selected | Select a raster image layer alone. | Plugin treats it as unsupported and shows an empty/invalid selection state. No crash. | [ ] Pass / [ ] Fail |
| Image inside icon frame | Put an image layer inside an icon frame and generate documentation from the frame. | Unsupported image children do not crash discovery or export. | [ ] Pass / [ ] Fail |
| Text layer selected | Select a text layer alone. | Plugin treats it as unsupported and shows an empty/invalid selection state. No crash. | [ ] Pass / [ ] Fail |
| Text inside icon frame | Put text inside an icon frame and generate documentation. | Text child does not crash traversal. Generated output is visually acceptable or unsupported content is ignored. | [ ] Pass / [ ] Fail |
| Missing fonts | Use text in the source file with a font unavailable on the tester machine, then run generation. | Plugin loads its own output fonts or reports a friendly error. No unhandled rejection. | [ ] Pass / [ ] Fail |
| Missing styles | Use icons with missing, detached, or unavailable paint/effect styles. | Plugin does not depend on style lookup and generation succeeds or reports safely. | [ ] Pass / [ ] Fail |

## Pages And File Structure

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Multiple pages active page | Create at least three pages, select icons on the active page, and open the plugin. | Plugin reads only the current active page selection and does not access unrelated pages unexpectedly. | [ ] Pass / [ ] Fail |
| Switch pages while open | Open the plugin, switch to another page, select icons, and trigger generation. | Selection state updates and generated documentation is created on the current page. | [ ] Pass / [ ] Fail |
| Same icon names on multiple pages | Create duplicate icon names on different pages and generate from one page. | Labels are based on the selected page nodes only. | [ ] Pass / [ ] Fail |
| Existing documentation frame | Generate documentation twice in the same file. | New output is placed predictably and does not corrupt existing generated documentation. | [ ] Pass / [ ] Fail |

## Documentation Generation

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Generate one icon | Select one supported icon and click Generate Documentation. | One documentation frame/card is created, selected, and viewport scrolls to it. | [ ] Pass / [ ] Fail |
| Generate multiple icons | Select several icons and click Generate Documentation. | Documentation contains one card per valid icon with correct labels. | [ ] Pass / [ ] Fail |
| Generate from parent frame | Select a frame containing many icons and generate documentation. | Plugin discovers icon descendants and creates organized documentation. | [ ] Pass / [ ] Fail |
| Name formatting | Use icons named with slashes, duplicate suffixes, spaces, underscores, and hyphens. | Labels are human-readable and duplicate suffixes are stripped where expected. | [ ] Pass / [ ] Fail |
| Settings preview | Change text size, font weight, vertical gap, stroke width, text color, and icon color. | Preview updates immediately and generated documentation matches the selected settings. | [ ] Pass / [ ] Fail |
| Reset defaults on reopen | Change settings, close plugin, reopen plugin. | Settings return to expected defaults. | [ ] Pass / [ ] Fail |
| Section organization on | Enable section organization for a library with recognizable families. | Generated documentation is grouped into correct sections. | [ ] Pass / [ ] Fail |
| Section organization off | Disable section organization and generate the same selection. | Generated documentation uses the expected ungrouped layout. | [ ] Pass / [ ] Fail |
| Empty generated categories | Use a selected frame where no valid icons are discovered. | Plugin blocks generation with a friendly message. No empty broken output frame. | [ ] Pass / [ ] Fail |
| Long icon names | Use very long icon names and generate documentation. | Text stays readable, does not overlap cards, and output remains usable. | [ ] Pass / [ ] Fail |
| Special characters in names | Use names containing punctuation, numbers, emoji, and non-Latin characters. | Plugin does not crash and labels remain acceptable in generated output. | [ ] Pass / [ ] Fail |
| Undo generated output | Generate documentation, then use Figma undo. | Generated output is removed cleanly by Figma undo. | [ ] Pass / [ ] Fail |

## Curated Library Workflow

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Curated frame detection | Select a master icon frame and open the curate/library workflow. | Plugin detects available icons and category groups. | [ ] Pass / [ ] Fail |
| Curated empty selection | Open the curate workflow with no selection. | UI asks for a master icon frame and does not crash. | [ ] Pass / [ ] Fail |
| Curated multiple selection | Select more than one master frame and open the curate workflow. | UI asks for only one master icon frame. No crash. | [ ] Pass / [ ] Fail |
| Select all categories | Use select all in the curate workflow and generate. | All categories/icons are selected and output is generated. | [ ] Pass / [ ] Fail |
| Select no categories | Use select none and attempt generation. | Generate action is disabled or shows a clear message. | [ ] Pass / [ ] Fail |
| Toggle category open state | Expand/collapse several categories repeatedly. | UI remains responsive and selected state is preserved. | [ ] Pass / [ ] Fail |
| Curated missing icon ID | Delete one icon after the curate list is shown, then generate. | Missing icon is skipped or reported safely. No crash. | [ ] Pass / [ ] Fail |
| Curated large category | Use a category with many icons selected. | Progress updates and output remains organized. | [ ] Pass / [ ] Fail |

## Export And Preview Functionality

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| SVG preview export | Select supported vector/component icons and inspect preview cards. | SVG previews render without broken markup or UI errors. | [ ] Pass / [ ] Fail |
| Image preview fallback | Select icons that cannot render as inline SVG cleanly. | Image preview fallback renders or the preview is omitted safely. | [ ] Pass / [ ] Fail |
| Export failure handling | Test a malformed or unsupported node that may fail `exportAsync`. | Plugin continues and shows a safe preview state. No unhandled rejection. | [ ] Pass / [ ] Fail |
| Generated frame export from Figma | After generating documentation, export the generated documentation frame from Figma as PNG/SVG/PDF. | Exported file contains the expected icon labels and layout. | [ ] Pass / [ ] Fail |
| Generated icon appearance | Compare generated output against source icons. | Icon proportions, stroke color, fill color, and label alignment are acceptable. | [ ] Pass / [ ] Fail |

## Progress, Errors, And Responsiveness

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Progress opens | Generate documentation for enough icons to show progress. | Progress overlay appears promptly with clear status. | [ ] Pass / [ ] Fail |
| Progress increments | Generate a medium library and watch the progress count. | Progress count advances and final completion state appears. | [ ] Pass / [ ] Fail |
| Progress final state | Wait for generation to finish. | Overlay shows completion and then closes or allows normal use as designed. | [ ] Pass / [ ] Fail |
| Error dialog invalid generation | Trigger generation with no valid icons. | UI shows a clear error message and remains usable. | [ ] Pass / [ ] Fail |
| Error recovery | After an error, select valid icons and generate again. | Plugin recovers without requiring a Figma reload. | [ ] Pass / [ ] Fail |
| UI during selection changes | Change selection while previews are being prepared. | UI remains responsive and ends on the latest selection. | [ ] Pass / [ ] Fail |
| UI during generation | Try clicking controls during active generation. | Duplicate generation is prevented or handled safely. UI does not lock permanently. | [ ] Pass / [ ] Fail |
| Keyboard navigation | Use Tab, Shift+Tab, Enter, and Space through controls. | Focus order is logical and buttons/tabs operate correctly. | [ ] Pass / [ ] Fail |
| Small viewport behavior | Resize the plugin window to its minimum practical size. | Content remains usable, scrollable, and without text overlap. | [ ] Pass / [ ] Fail |

## Large Files, Performance, And Memory

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| 100 icon library | Generate documentation for about 100 icons. | Generation completes quickly with accurate progress and no console errors. | [ ] Pass / [ ] Fail |
| 500+ icon library | Generate documentation for at least 500 icons. | Plugin remains responsive enough, progress updates continue, and output completes. | [ ] Pass / [ ] Fail |
| 1000+ node file | Test in a file with at least 1000 total nodes across pages. | Plugin opens and reads selection without scanning unrelated pages excessively. | [ ] Pass / [ ] Fail |
| Large nested library | Use 500+ icons inside nested frames/groups/component sets. | Discovery completes without stack overflow, timeout, or memory spike. | [ ] Pass / [ ] Fail |
| Large hidden content | Include many hidden instance children or hidden layers in the test file. | Hidden content does not cause slow traversal or crashes. | [ ] Pass / [ ] Fail |
| Repeated generation memory | Generate documentation 5 times in the same Figma session. | Memory usage does not grow unbounded and UI remains responsive. | [ ] Pass / [ ] Fail |
| Reopen memory check | Open and close the plugin 5 times. | No progressive slowdown, stale UI state, or console errors. | [ ] Pass / [ ] Fail |
| Cancel by closing during work | Start a large generation and close the plugin window. | Figma remains stable and no persistent broken state is left behind. | [ ] Pass / [ ] Fail |

## Console And Review Readiness

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| Console clean on launch | Open DevTools for the plugin, launch with empty selection. | No console errors or unhandled Promise rejections. | [ ] Pass / [ ] Fail |
| Console clean on selection | Change through empty, single, multiple, component set, and remote instance selections. | No console errors or unhandled Promise rejections. | [ ] Pass / [ ] Fail |
| Console clean on generation | Generate documentation from valid icons. | No console errors or unhandled Promise rejections. | [ ] Pass / [ ] Fail |
| Console clean on error paths | Trigger expected error states such as no valid icons and stale deleted nodes. | Friendly UI errors may appear, but no unhandled Promise rejection appears. | [ ] Pass / [ ] Fail |
| No network calls | Watch the network panel while launching and generating. | No external network requests are made. | [ ] Pass / [ ] Fail |
| Dynamic-page compatibility | Test remote instances and component sets in a plugin imported from the production manifest. | No `documentAccess: dynamic-page` API error appears. | [ ] Pass / [ ] Fail |
| Community submission smoke test | Complete empty selection, single icon, multiple icons, remote instance, large library, and error recovery tests in one Figma session. | All pass without reload, crash, console errors, or broken output. | [ ] Pass / [ ] Fail |

## Final Release Signoff

| Test Name | Steps | Expected Result | Pass/Fail |
| --- | --- | --- | --- |
| QA complete | Confirm every applicable row above is marked Pass or intentionally documented as not applicable. | Release has no unknown manual QA gaps. | [ ] Pass / [ ] Fail |
| Blocker review | Review all failed rows. | No blocker remains before Figma Community submission. | [ ] Pass / [ ] Fail |
| Final production build | Run `npm run build` again after any final changes. | Final build succeeds and generated files are current. | [ ] Pass / [ ] Fail |
