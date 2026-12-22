// Pictureframe - Content Script Orchestrator
// Coordinates Smart Click Detection, Hover Action Badge, Context Menus, and Settings.
// Follows House Design Principles.

(function() {
  let settings = {
    enabled: true,
    smartClickEnabled: true,
    triggerMode: 'smart',         // 'smart' | 'modifier' | 'hover_only' | 'always'
    modifierKey: 'Alt',           // 'Alt' | 'Shift' | 'Ctrl' | 'None'
    hoverIconEnabled: true,
    hoverIconMinSize: 100,
    unblockRightClick: true,
    zoomSpeed: 1.18,
    minZoom: 0.05,
    maxZoom: 50,
    invertZoom: false,
    backdropOpacity: 0.90,
    closeOnBackdropClick: true
  };

  // 1. Load initial settings
  if (chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(null, (items) => {
      if (items) {
        settings = Object.assign(settings, items);
        syncSettings();
      }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync') {
        for (const [key, { newValue }] of Object.entries(changes)) {
          settings[key] = newValue;
        }
        syncSettings();
      }
    });
  }

  function syncSettings() {
    window.__pictureframe_unblockEnabled = settings.unblockRightClick && settings.enabled;
    if (window.__pictureframeViewer) {
      window.__pictureframeViewer.updateSettings(settings);
    }
  }

  // 2. Smart Click Detection
  // Each check returns a reason string (truthy = interactive) so the misfire
  // reporter can say *why* a click was yielded, not just that it was.
  const INTERACTIVE_TAGS = ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY', 'NAV', 'LABEL'];
  const INTERACTIVE_ROLES = [
    'button', 'link', 'tab', 'menuitem', 'checkbox', 'radio', 'option', 'switch',
    'slider', 'gridcell', 'treeitem', 'textbox', 'combobox'
  ];
  const INTERACTIVE_ATTRS = [
    'data-fancybox', 'data-lightbox', 'data-pswp', 'data-toggle',
    'data-bs-toggle', 'data-fslightbox', 'data-magnific', 'data-action'
  ];
  // Regions that are apps, not documents: every click there means something.
  const APP_REGION_SELECTOR = [
    '[contenteditable=""]', '[contenteditable="true"]',
    '[role="application"]', '[role="grid"]', '[role="treegrid"]',
    '[role="textbox"]', '[role="listbox"]', '[role="menu"]', '[role="toolbar"]'
  ].join(',');

  function interactiveReason(el) {
    if (!el || el === document.body || el === document.documentElement) return null;

    const tag = el.tagName.toUpperCase();
    if (INTERACTIVE_TAGS.includes(tag)) return `tag <${tag.toLowerCase()}>`;

    const role = el.getAttribute('role');
    if (role && INTERACTIVE_ROLES.includes(role.toLowerCase())) return `role="${role}"`;

    for (const attr of ['onclick', 'onmousedown', 'onmouseup', 'onpointerdown']) {
      if (el.hasAttribute(attr)) return `inline ${attr}`;
    }

    for (const attr of INTERACTIVE_ATTRS) {
      if (el.hasAttribute(attr)) return `attribute ${attr}`;
    }

    const tabindex = el.getAttribute('tabindex');
    if (tag !== 'IMG' && tabindex !== null && parseInt(tabindex, 10) >= 0) return `tabindex="${tabindex}"`;

    const classList = el.className && typeof el.className === 'string' ? el.className.toLowerCase() : '';
    const cls = classList.match(/(lightbox|gallery|fslightbox|spotlight|glightbox|magnific|photoswipe|zoom-in)/);
    if (cls) return `class contains "${cls[1]}"`;

    try {
      const style = window.getComputedStyle(el);
      if (style && style.cursor === 'pointer' && tag !== 'IMG') return 'cursor: pointer';
    } catch (e) {}

    return null;
  }

  // A link whose only job is to show the picture it wraps: its href names the
  // same file as the image (GitHub wraps every README image in a link to its
  // blob page; CMSs link thumbnails to the file itself). Following it shows the
  // same picture, worse, so the viewer may take the click instead. Not when the
  // link carries its own lightbox hooks or inline handler, and not on
  // Ctrl/Cmd/Shift-clicks, which mean "open in a new tab or window".
  const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?|jxl|heic)$/i;
  function fileName(url) {
    try {
      const path = new URL(url, location.href).pathname;
      return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1)).toLowerCase();
    } catch (e) { return ''; }
  }
  function isSelfImageLink(el, imgUrl, e) {
    if (!imgUrl || el.tagName !== 'A' || !el.hasAttribute('href')) return false;
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) return false;
    if (el.getAttribute('role') || el.hasAttribute('download')) return false;
    for (const attr of ['onclick', 'onmousedown', 'onmouseup', 'onpointerdown', ...INTERACTIVE_ATTRS]) {
      if (el.hasAttribute(attr)) return false;
    }
    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    if (/(lightbox|gallery|spotlight|magnific|photoswipe|zoom)/.test(cls)) return false;
    const name = fileName(el.href);
    return IMAGE_EXT.test(name) && name === fileName(imgUrl);
  }

  function findInteractiveAncestor(el, imgUrl, e) {
    let current = el;
    let depth = 0;
    while (current && depth < 6) {
      if (isSelfImageLink(current, imgUrl, e)) {
        current = current.parentElement;
        depth++;
        continue;
      }
      const reason = interactiveReason(current);
      if (reason) return { element: current, depth, reason };
      current = current.parentElement;
      depth++;
    }
    return null;
  }

  function isModifierPressed(e) {
    switch (settings.modifierKey) {
      case 'Alt': return e.altKey;
      case 'Shift': return e.shiftKey;
      case 'Ctrl': return e.ctrlKey || e.metaKey;
      case 'None': return false;   // no force key: every click is a plain click
      default: return e.altKey;
    }
  }

  // The whole click decision, side-effect free.
  // Returns { open, stopPropagation, reason, imgInfo, ancestor }.
  function explainClick(target, e) {
    const verdict = (open, reason, extra) => Object.assign({ open, stopPropagation: false, reason, imgInfo: null, ancestor: null }, extra);

    if (!settings.enabled) return verdict(false, 'Extension is switched off.');

    const modifierActive = isModifierPressed(e);
    if (e.defaultPrevented && !modifierActive) return verdict(false, 'Page already called preventDefault().');

    const imgInfo = window.__pictureframe_extractImageInfo ? window.__pictureframe_extractImageInfo(target) : null;
    if (!imgInfo || !imgInfo.url) return verdict(false, 'Extractor found no image on the target.');

    if (imgInfo.renderedWidth > 0 && imgInfo.renderedHeight > 0 &&
        imgInfo.renderedWidth < 32 && imgInfo.renderedHeight < 32) {
      return verdict(false, `Too small (${imgInfo.renderedWidth}×${imgInfo.renderedHeight} < 32×32).`, { imgInfo });
    }

    if (modifierActive) {
      return verdict(true, `${settings.modifierKey} held.`, { imgInfo, stopPropagation: true });
    }

    if (settings.triggerMode === 'hover_only') return verdict(false, 'triggerMode is hover_only.', { imgInfo });
    if (settings.triggerMode === 'always') return verdict(true, 'triggerMode is always.', { imgInfo, stopPropagation: true });

    if (!settings.smartClickEnabled) return verdict(false, 'Smart click is off; plain clicks never open.', { imgInfo });

    // Canvas, inline SVG and video are almost always live UI (spreadsheets,
    // charts, maps, players). They open via modifier, hover badge or menu only.
    if (imgInfo.kind === 'canvas' || imgInfo.kind === 'svg' || imgInfo.kind === 'video') {
      return verdict(false, `Plain clicks never open <${imgInfo.kind}>.`, { imgInfo });
    }

    const region = imgInfo.element && imgInfo.element.closest && imgInfo.element.closest(APP_REGION_SELECTOR);
    if (region) {
      return verdict(false, 'Inside an app region (editable or interactive role).', {
        imgInfo, ancestor: { element: region, depth: -1, reason: 'app region' }
      });
    }

    const ancestor = findInteractiveAncestor(target, imgInfo.url, e);
    if (ancestor) return verdict(false, `Yielded to interactive ancestor (${ancestor.reason}).`, { imgInfo, ancestor });

    const selfLink = target.closest && target.closest('a[href]');
    if (selfLink && isSelfImageLink(selfLink, imgInfo.url, e)) {
      return verdict(true, 'Image wrapped in a link to the same file.', { imgInfo, selfLink: true, stopPropagation: true });
    }
    return verdict(true, 'Plain image, nothing interactive around it.', { imgInfo });
  }

  window.__pictureframe_explainClick = explainClick;
  window.__pictureframe_interactiveReason = interactiveReason;
  window.__pictureframe_getSettings = () => Object.assign({}, settings);

  // The decision is taken here, before any page handler runs, and acted on in
  // the bubble phase. A page handler can remove the clicked picture from its
  // link mid-click (comic readers turning the page); asked afterwards, the
  // detached <img> has no ancestors and looks like a plain image.
  const clickVerdicts = new WeakMap();

  // 3a. Self-image links are taken in the capture phase, before the page sees
  // the click. Sites route link clicks themselves (GitHub's soft navigation
  // runs after our bubble handler and ignores defaultPrevented), so cancelling
  // late still navigated. The link only leads to the same picture, so no page
  // behaviour is lost by going first.
  window.addEventListener('click', function(e) {
    if (e.button !== 0) return;
    if (window.__pictureframe_isPicking && window.__pictureframe_isPicking()) return;
    if (!e.target || !e.target.closest) return;
    if (e.composedPath().some(node => node && node.id === 'pictureframe-root')) return;

    const result = explainClick(e.target, e);
    clickVerdicts.set(e, result);
    if (!result.open || !result.selfLink) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    openViewer(result.imgInfo);
  }, true);

  // 3b. Document Click Handler (Bubble Phase)
  document.addEventListener('click', function(e) {
    const result = clickVerdicts.get(e);
    if (!result || !result.open) return;
    // The page handled the click itself; only a held modifier overrides that.
    if (e.defaultPrevented && !isModifierPressed(e)) return;

    e.preventDefault();
    if (result.stopPropagation) e.stopPropagation();
    openViewer(result.imgInfo);
  }, false);

  function openViewer(imgInfo) {
    if (window.__pictureframeViewer) {
      window.__pictureframeViewer.open(imgInfo.url, imgInfo);
    }
  }

  // 4. Floating Hover Quick-Action Button with Lucide Geometry
  let hoverBadge = null;
  let currentHoveredEl = null;

  function ensureHoverBadgeStyle() {
    if (document.getElementById('pictureframe-hover-badge-style')) return;
    const style = document.createElement('style');
    style.id = 'pictureframe-hover-badge-style';
    style.textContent = `
      #pictureframe-hover-badge {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        background: rgba(15, 17, 21, 0.95);
        border: 1px solid rgba(255, 255, 255, 0.18);
        border-radius: 5px;
        color: #FFFFFF;
        cursor: pointer;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        transition: color 80ms, border-color 80ms, background 80ms, opacity 160ms;
        z-index: 2147483640;
        opacity: 0;
        pointer-events: none;
        box-sizing: border-box;
        padding: 0;
        margin: 0;
      }
      #pictureframe-hover-badge.pf-visible {
        opacity: 1;
        pointer-events: auto;
      }
      #pictureframe-hover-badge:hover {
        background: rgba(25, 28, 35, 0.98);
        border-color: #6a4cce;
      }
      #pictureframe-hover-badge:hover svg,
      #pictureframe-hover-badge:hover svg * {
        stroke: #6a4cce !important;
      }
      #pictureframe-hover-badge svg {
        width: 14px;
        height: 14px;
        stroke: #FFFFFF;
        fill: none;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
        display: block;
        pointer-events: none;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function createHoverBadge() {
    if (hoverBadge) return hoverBadge;

    ensureHoverBadgeStyle();

    hoverBadge = document.createElement('div');
    hoverBadge.className = 'pf-hover-badge';
    hoverBadge.id = 'pictureframe-hover-badge';
    hoverBadge.title = 'Inspect with Pictureframe.';
    // Lucide maximize-2
    hoverBadge.innerHTML = `
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 3 21 3 21 9" fill="none" stroke="#FFFFFF"></polyline>
        <polyline points="9 21 3 21 3 15" fill="none" stroke="#FFFFFF"></polyline>
        <line x1="21" x2="14" y1="3" y2="10" stroke="#FFFFFF"></line>
        <line x1="3" x2="10" y1="21" y2="14" stroke="#FFFFFF"></line>
      </svg>
    `;

    hoverBadge.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (currentHoveredEl) {
        const info = window.__pictureframe_extractImageInfo(currentHoveredEl);
        if (info) openViewer(info);
      }
      hideHoverBadge();
    });

    document.documentElement.appendChild(hoverBadge);
    return hoverBadge;
  }

  // Where the pixels actually are. An <img> with object-fit: contain (logo
  // tiles, avatars) paints a smaller picture inside its box; anchoring the
  // badge to the box parks it on empty card background, where it steals the
  // click meant for the card's link.
  function paintedRect(el) {
    const r = el.getBoundingClientRect();
    if (el.tagName !== 'IMG' || !el.naturalWidth || !el.naturalHeight) return r;
    let cs;
    try { cs = window.getComputedStyle(el); } catch (e) { return r; }
    const fit = cs.objectFit;
    if (fit !== 'contain' && fit !== 'scale-down' && fit !== 'none') return r;

    const px = v => parseFloat(v) || 0;
    const left = r.left + px(cs.borderLeftWidth) + px(cs.paddingLeft);
    const top = r.top + px(cs.borderTopWidth) + px(cs.paddingTop);
    const cw = r.right - px(cs.borderRightWidth) - px(cs.paddingRight) - left;
    const ch = r.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom) - top;
    if (cw <= 0 || ch <= 0) return r;

    let s = fit === 'none' ? 1 : Math.min(cw / el.naturalWidth, ch / el.naturalHeight);
    if (fit === 'scale-down') s = Math.min(s, 1);
    const w = el.naturalWidth * s;
    const h = el.naturalHeight * s;

    // object-position: two values, each a length or a percentage of the slack.
    const pos = (cs.objectPosition || '50% 50%').split(/\s+/);
    const place = (v, slack) => v && v.endsWith('%') ? slack * parseFloat(v) / 100 : (v ? px(v) : slack / 2);
    const x = left + place(pos[0], cw - w);
    const y = top + place(pos[1] || pos[0], ch - h);

    // Clip to the content box (fit: none can overflow it).
    const L = Math.max(x, left), T = Math.max(y, top);
    const R = Math.min(x + w, left + cw), B = Math.min(y + h, top + ch);
    return { left: L, top: T, right: R, bottom: B, width: Math.max(0, R - L), height: Math.max(0, B - T) };
  }

  // A modifier-free, not-yet-handled click, for asking explainClick() ahead of time.
  const PLAIN_CLICK = { altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, defaultPrevented: false };

  // Viewport rect the badge would occupy over `el`, or null if it would not show.
  // The badge only marks images a plain click would open: where the click is
  // left to the page (links, app tiles, canvas), it shows nothing, so it can
  // never contradict the click or steal one meant for the page.
  function hoverBadgeRect(el) {
    if (!el || !settings.hoverIconEnabled || !settings.enabled) return null;
    if (!explainClick(el, PLAIN_CLICK).open) return null;
    const rect = paintedRect(el);
    if (rect.width < settings.hoverIconMinSize || rect.height < settings.hoverIconMinSize) return null;
    return { left: rect.right - 34, top: rect.top + 8, width: 26, height: 26, image: rect };
  }
  window.__pictureframe_hoverBadgeRect = hoverBadgeRect;

  function positionHoverBadge(el) {
    const rect = hoverBadgeRect(el);
    if (!rect) {
      hideHoverBadge();
      return;
    }

    const badge = createHoverBadge();
    currentHoveredEl = el;

    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;

    badge.style.top = `${rect.top + scrollY}px`;
    badge.style.left = `${rect.left + scrollX}px`;
    badge.classList.add('pf-visible');
  }

  function hideHoverBadge() {
    if (hoverBadge) {
      hoverBadge.classList.remove('pf-visible');
    }
    currentHoveredEl = null;
  }

  let hoverTimeout = null;
  document.addEventListener('mousemove', (e) => {
    if (!settings.hoverIconEnabled || !settings.enabled) return;

    if (hoverTimeout) return;
    hoverTimeout = setTimeout(() => {
      hoverTimeout = null;

      if (e.target && (e.target === hoverBadge || (hoverBadge && hoverBadge.contains(e.target)))) {
        return;
      }

      const info = window.__pictureframe_extractImageInfo ? window.__pictureframe_extractImageInfo(e.target) : null;
      if (info && info.renderedWidth >= settings.hoverIconMinSize && info.renderedHeight >= settings.hoverIconMinSize) {
        positionHoverBadge(e.target);
      } else {
        hideHoverBadge();
      }
    }, 40);
  }, { passive: true });

  // 5. Message Listener for Background Context Menus
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.action) return;

    if (message.action === 'OPEN_FROM_CONTEXT_MENU') {
      let url = message.url;
      if (!url && window.__pictureframe_lastTarget) {
        const info = window.__pictureframe_extractImageInfo(window.__pictureframe_lastTarget);
        if (info) url = info.url;
      }
      if (url) {
        openViewer({ url: url });
      }
    } else if (message.action === 'DOWNLOAD_LAST_TARGET') {
      if (window.__pictureframe_lastTarget) {
        const info = window.__pictureframe_extractImageInfo(window.__pictureframe_lastTarget);
        if (info && info.url) {
          chrome.runtime.sendMessage({
            action: 'DOWNLOAD_IMAGE',
            url: info.url
          });
        }
      }
    } else if (message.action === 'COPY_TEXT') {
      if (message.text) {
        navigator.clipboard.writeText(message.text);
      }
    }
  });
})();
