# Changelog

## 1.0.7

- Clicking a page in an online comic reader turns the page without also opening Pictureframe.
- Pictureframe decides what a click means before the page reacts to it, so pictures that change or disappear on a click no longer open by mistake.
- With the modifier key set to None, Pictureframe again leaves alone the clicks a page handles itself.

## 1.0.6

- A picture wrapped in a link to the same picture, as on GitHub README pages, now opens in Pictureframe on a plain click instead of following the link.
- The corner button shows on those pictures too.
- Ctrl, Cmd or Shift + click on such a picture still opens the link in a new tab or window.

## 1.0.5

- The corner button shows only on pictures that a click would open, so it no longer covers links, app tiles or buttons.
- On logos and pictures shrunk to fit their box, the corner button sits on the picture itself instead of on the empty space beside it.
- Misfire reports say whether the corner button was showing and where.

## 1.0.4

- Pictureframe now runs in Firefox 140 and later, from the same package as Chrome.
- In Firefox, the popup tells you when Pictureframe has no access to websites and lets you allow it in one click.
- Releases are submitted to Firefox Add-ons as well as the Chrome Web Store.

## 1.0.3

- The popup and the settings page link to the Chrome Web Store listing and the GitHub project.

## 1.0.2

- Zooming past 4× shows sharp pixels again instead of a blur.
- The corner button no longer shows while you are picking an element to report.

## 1.0.1

- Shorter extension description, so the Chrome Web Store accepts the package.

## 1.0.0

- Click a plain picture to open it in a fullscreen viewer; links, buttons and site galleries keep their clicks.
- Zoom at the cursor from 5 % to 5000 %, pan, rotate, flip, copy and download.
- Right click works again on sites that block it, and transparent sheets over photos are seen through.
- Canvases, inline SVG and videos open only with Alt + click or the corner button, so spreadsheets and charts behave.
- Report a misfire from the popup: pick the element and paste the copied report into a GitHub issue.
