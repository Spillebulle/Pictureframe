<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/images/banner-paper.png">
    <img src="docs/images/banner.png" alt="Pictureframe" width="800">
  </picture>
</p>

<p align="center">A browser extension to <b>inspect, pan and cursor-zoom any picture</b> on the web.</p>

![The Pictureframe viewer open over a web page: a photograph of a purple-lit stairwell fitted to the window at 76 %, the toolbar above it and the size readout below](docs/images/window.png)

## Download

**Pictureframe 1.0.5** · [All files and checksums](https://github.com/Spillebulle/Pictureframe/releases/latest)

| Store | For |
|---|---|
| [Chrome Web Store](https://chromewebstore.google.com/detail/kjhnkokjllmflaendefmhhfdnbechbli) | Chrome, Edge, Brave |
| [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/pictureframe-image-viewer-insp/) | Firefox 140 or later |
| [`.zip`](https://github.com/Spillebulle/Pictureframe/releases/download/v1.0.5/pictureframe-1.0.5.zip) | Loading unpacked |

## Install

Add it from the store for your browser above. To load the `.zip` unpacked in a Chromium browser instead:

1. Unzip it, then open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and pick the unzipped folder.

In Firefox, if the popup says Pictureframe has no site access, choose **Allow on all sites**.

## Click a picture, it opens

<img src="docs/store/1-page.png" alt="A web page of photographs with the small Pictureframe button in the corner of the main picture" align="right" width="300">

Click a plain picture and it opens in a fullscreen viewer; links, buttons and a site's own gallery keep their clicks.
Hold <kbd>Alt</kbd> while clicking, or use the button in the picture's corner, to open it anyway.

<br clear="right">

## Zoom where you point

<img src="docs/store/3-zoom.png" alt="The viewer zoomed to 806 %, showing a photograph's pixels sharp and square under the toolbar" align="right" width="300">

The scroll wheel zooms around the pixel under the cursor, from 5 % to 5000 %, and dragging pans. Past 4× the
picture switches to sharp pixels so you can inspect detail.

<br clear="right">

## Rotate, copy, download

Rotate, flip, copy to the clipboard or download from the toolbar, or with a key. The full list is in
[`docs/controls.md`](docs/controls.md).

| Action | Key or gesture |
|---|---|
| Zoom at the cursor | Scroll wheel |
| Pan | Drag, or arrow keys |
| Fit to window / actual size | `F` / `1` |
| Rotate / flip | `R` / `H` |
| Copy / download | `C` / `D` |
| Close | `Esc` |

## Right click, unblocked

Sites that disable right click, or lay a transparent sheet over their photos, get their own image menu back. The
picture under the sheet is found and opened, not the sheet.

## Report a misfire

<img src="docs/images/report.png" alt="The report panel: a plain-text report saying a canvas did not open because plain clicks never open canvases, with buttons to copy it again and to open an issue on GitHub" align="right" width="300">

Choose **Opened wrongly** or **Did not open** in the toolbar popup and click the element; the page never sees that
click. Pictureframe copies a report of what it saw and why, to paste into a
[new issue](https://github.com/Spillebulle/Pictureframe/issues/new).

<br clear="right">

## Nothing leaves your browser

No account, no analytics, no server. Pictureframe only fetches the picture you ask it to show; see the
[privacy policy](docs/privacy.md).

## Credits

| What | By | Licence |
|---|---|---|
| [Archivo](https://github.com/Omnibus-Type/Archivo), the typeface | Omnibus-Type | SIL Open Font License 1.1 |
| [Lucide](https://lucide.dev), the icon geometry | Lucide Contributors | ISC |
| [Photographs](https://unsplash.com) in the screenshots and `test.html` | Unsplash photographers | Unsplash Licence |

## Smooth zoom

Wheel, button and keyboard zoom ease toward the requested scale while keeping
its anchor fixed. Fit and actual-size changes use a 320 ms ease-out transition.
Dragging or changing orientation interrupts the animation immediately. The
viewer's zoom speed and invert-zoom settings still apply, and animations respect
`prefers-reduced-motion`.

The animation is adapted from [BetterViewer](https://github.com/Ademking/BetterViewer);
see `content/THIRD_PARTY_NOTICES.md` for its MIT license notice.

Run `node tests/zoom.cjs` for dependency-free animation-controller checks. These
use a simulated clock and DOM stubs; use `test.html` with the extension loaded
for visual and site-interaction checks.

## Licence

GNU General Public License v3.0. See [LICENSE](LICENSE).
