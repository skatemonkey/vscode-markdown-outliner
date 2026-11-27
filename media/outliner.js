// Markdown Outliner - Client-side script for collapsible sections
(function () {
  'use strict';

  const STORAGE_KEY = 'markdown-outliner-state';
  const controlSelector = '[data-outliner-ui], .outliner-heading-gutter, .outliner-list-gutter';
  const headingSelector = 'h1, h2, h3, h4, h5, h6';
  const foldSelector = headingSelector + ', ul, ol, li';
  const markerWidths = new WeakMap();
  const foldGutters = new WeakMap();
  let collapsedState = {};
  let contextMenu = null;
  let contextMenuTarget = null;

  // Load saved state from localStorage
  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        collapsedState = JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load outliner state:', e);
    }
  }

  // Save state to localStorage
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsedState));
    } catch (e) {
      console.error('Failed to save outliner state:', e);
    }
  }

  // Generate a unique key for an element based on its content and position
  function getElementKey(element) {
    // Clone element to get text without toggle buttons
    const clone = element.cloneNode(true);
    const toggles = clone.querySelectorAll('.outliner-toggle, .outliner-list-toggle');
    toggles.forEach(t => t.remove());

    const text = clone.textContent.trim().substring(0, 100);
    const tag = element.tagName.toLowerCase();
    const parent = element.parentElement?.tagName.toLowerCase() || '';
    return `${tag}:${parent}:${text}`;
  }

  // Get all content elements that should be collapsed under a heading
  function getCollapsibleContent(heading) {
    const level = parseInt(heading.tagName.substring(1));
    const content = [];
    let next = heading.nextElementSibling;

    while (next) {
      // Stop if we hit a heading at the same level or higher (lower number = higher in hierarchy)
      if (next.tagName.match(/^H[1-6]$/)) {
        const nextLevel = parseInt(next.tagName.substring(1));
        // h1=1 is higher than h2=2, so stop if nextLevel <= level
        if (nextLevel <= level) {
          break;
        }
      }
      // Extension controls are outside the document's foldable content.
      if (!next.hasAttribute('data-outliner-ui')) content.push(next);
      next = next.nextElementSibling;
    }

    return content;
  }

  // Fold block content after the item's opening text or block.
  function getListContent(listItem, label = getListLabel(listItem)) {
    return Array.from(listItem.children).filter(child => {
      if (child.matches('ul, ol')) return true;
      if (child.classList.contains('outliner-list-gutter') || child.contains(label)) return false;
      const display = getComputedStyle(child).display;
      return display !== '' && !display.startsWith('inline');
    });
  }

  // Create collapse/expand toggle button
  function createToggleButton(isCollapsed, onToggle) {
    const button = document.createElement('span');
    button.className = 'outliner-toggle';
    button.tabIndex = 0;
    button.setAttribute('aria-label', isCollapsed ? 'Expand' : 'Collapse');
    button.setAttribute('role', 'button');
    button.textContent = isCollapsed ? '▶' : '▼';
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      onToggle();
    });
    button.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      onToggle();
    });
    return button;
  }

  // Create context menu
  function createContextMenu() {
    if (contextMenu) return contextMenu;

    const menu = document.createElement('div');
    menu.className = 'outliner-context-menu';
    menu.dataset.outlinerUi = 'menu';
    menu.innerHTML = `
      <div class="outliner-menu-item" data-action="collapse-children">Collapse All</div>
      <div class="outliner-menu-item" data-action="expand-children">Expand All</div>
      <div class="outliner-menu-divider"></div>
      <div class="outliner-menu-item" data-action="collapse-all">Collapse All in Document</div>
      <div class="outliner-menu-item" data-action="expand-all">Expand All in Document</div>
    `;

    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.outliner-menu-item');
      if (!item) return;

      const action = item.dataset.action;
      handleContextMenuAction(action);
      hideContextMenu();
    });

    document.body.appendChild(menu);
    contextMenu = menu;
    return menu;
  }

  // Show context menu at position
  function showContextMenu(x, y, target) {
    const menu = createContextMenu();
    contextMenuTarget = target;

    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.classList.add('visible');

    // Adjust if menu goes off screen
    setTimeout(() => {
      const rect = menu.getBoundingClientRect();
      if (rect.right > window.innerWidth) {
        menu.style.left = (x - rect.width) + 'px';
      }
      if (rect.bottom > window.innerHeight) {
        menu.style.top = (y - rect.height) + 'px';
      }
    }, 0);
  }

  // Hide context menu
  function hideContextMenu() {
    if (contextMenu) {
      contextMenu.classList.remove('visible');
    }
    contextMenuTarget = null;
  }

  // Handle context menu actions
  function handleContextMenuAction(action) {
    if (!contextMenuTarget) return;

    const isHeading = contextMenuTarget.classList.contains('outliner-heading');

    switch (action) {
      case 'collapse-children':
        if (isHeading) {
          collapseChildrenHeadings(contextMenuTarget);
        } else {
          collapseChildrenLists(contextMenuTarget);
        }
        break;
      case 'expand-children':
        if (isHeading) {
          expandChildrenHeadings(contextMenuTarget);
        } else {
          expandChildrenLists(contextMenuTarget);
        }
        break;
      case 'collapse-all':
        collapseAll();
        break;
      case 'expand-all':
        expandAll();
        break;
    }
  }

  // Collapse all child headings under a heading
  function collapseChildrenHeadings(heading) {
    // Collapse the heading itself
    toggleHeading(heading, true);

    // Collapse all child headings and list items
    const content = getCollapsibleContent(heading);
    content.forEach(el => {
      if (el.tagName.match(/^H[1-6]$/) && el.classList.contains('outliner-heading')) {
        toggleHeading(el, true);
      }
    });

    // Also collapse all list items within this heading's content
    content.forEach(el => {
      const listItems = el.querySelectorAll ? el.querySelectorAll('.outliner-list-item') : [];
      listItems.forEach(item => toggleListItem(item, true));
    });
  }

  // Expand all child headings under a heading
  function expandChildrenHeadings(heading) {
    // Expand the heading itself
    toggleHeading(heading, false);

    // Expand all child headings
    const content = getCollapsibleContent(heading);
    content.forEach(el => {
      if (el.tagName.match(/^H[1-6]$/) && el.classList.contains('outliner-heading')) {
        toggleHeading(el, false);
      }
    });

    // Also expand all list items within this heading's content
    content.forEach(el => {
      const listItems = el.querySelectorAll ? el.querySelectorAll('.outliner-list-item') : [];
      listItems.forEach(item => toggleListItem(item, false));
    });
  }

  // Collapse all child list items under a list item
  function collapseChildrenLists(listItem) {
    // Collapse the list item itself
    toggleListItem(listItem, true);

    // Collapse all nested children
    const nested = listItem.querySelectorAll('.outliner-list-item');
    nested.forEach(item => toggleListItem(item, true));
  }

  // Expand all child list items under a list item
  function expandChildrenLists(listItem) {
    // Expand the list item itself
    toggleListItem(listItem, false);

    // Expand all nested children
    const nested = listItem.querySelectorAll('.outliner-list-item');
    nested.forEach(item => toggleListItem(item, false));
  }

  // Toggle collapse state for a heading
  function toggleHeading(heading, forceState = null) {
    const key = getElementKey(heading);
    const toggle = heading.querySelector('.outliner-toggle');
    if (!toggle) return;

    const isCollapsed = forceState !== null ? forceState : !heading.classList.contains('collapsed');
    const content = getCollapsibleContent(heading);

    if (isCollapsed) {
      heading.classList.add('collapsed');
      toggle.textContent = '▶';
      toggle.setAttribute('aria-label', 'Expand');
      content.forEach(el => el.classList.add('outliner-hidden'));
      collapsedState[key] = true;
    } else {
      heading.classList.remove('collapsed');
      toggle.textContent = '▼';
      toggle.setAttribute('aria-label', 'Collapse');

      // When expanding, track which child headings are collapsed
      // so we don't show their content
      let skipUntil = null;
      content.forEach(el => {
        // If we're skipping content under a collapsed child heading
        if (skipUntil) {
          if (el.tagName.match(/^H[1-6]$/)) {
            const elLevel = parseInt(el.tagName.substring(1));
            const skipLevel = parseInt(skipUntil.tagName.substring(1));
            // Stop skipping when we reach a heading at same or higher level
            if (elLevel <= skipLevel) {
              skipUntil = null;
            }
          }
          // Don't show content that belongs to collapsed child heading
          if (skipUntil) return;
        }

        // If this is a collapsed child heading, start skipping its content
        if (el.tagName.match(/^H[1-6]$/) && el.classList.contains('collapsed')) {
          skipUntil = el;
          // Show the heading itself, but not its content
          el.classList.remove('outliner-hidden');
          return;
        }

        // Show this element
        el.classList.remove('outliner-hidden');
      });

      delete collapsedState[key];
    }

    saveState();
  }

  // Toggle collapse state for a list item
  function toggleListItem(listItem, forceState = null) {
    const key = getElementKey(listItem);
    const toggle = listItem.querySelector('.outliner-list-toggle');
    if (!toggle) return;

    const isCollapsed = forceState !== null ? forceState : !listItem.classList.contains('collapsed');
    const content = getListContent(listItem);

    if (content.length === 0) return;

    if (isCollapsed) {
      listItem.classList.add('collapsed');
      toggle.textContent = '▶';
      toggle.setAttribute('aria-label', 'Expand');
      content.forEach(el => el.classList.add('outliner-hidden'));
      collapsedState[key] = true;
    } else {
      listItem.classList.remove('collapsed');
      toggle.textContent = '▼';
      toggle.setAttribute('aria-label', 'Collapse');
      content.forEach(el => el.classList.remove('outliner-hidden'));
      delete collapsedState[key];
    }

    saveState();
  }

  // Add toggle buttons to all headings
  function processHeadings(headings = document.querySelectorAll(headingSelector)) {
    headings.forEach(heading => {
      if (heading.closest('[data-outliner-ui]')) return;
      const gutter = heading.querySelector(':scope > .outliner-heading-gutter');
      let next = heading.nextElementSibling;
      while (next?.hasAttribute('data-outliner-ui')) next = next.nextElementSibling;
      if (heading.closest('li') || !next || (next.matches(headingSelector) && next.tagName <= heading.tagName)) {
        foldGutters.delete(heading);
        gutter?.remove();
        if (heading.classList.contains('outliner-heading')) heading.classList.remove('outliner-heading', 'collapsed');
        return;
      }
      if (gutter) return;

      const key = getElementKey(heading);
      const isCollapsed = heading.classList.contains('collapsed') || collapsedState[key] || false;
      const toggle = createToggleButton(isCollapsed, () => toggleHeading(heading));

      const newGutter = document.createElement('span');
      newGutter.className = 'outliner-heading-gutter';
      newGutter.appendChild(toggle);
      foldGutters.set(heading, newGutter);
      heading.insertBefore(newGutter, heading.firstChild);
      heading.classList.add('outliner-heading');

      // Apply saved state
      if (isCollapsed) {
        heading.classList.add('collapsed');
        getCollapsibleContent(heading).forEach(el => el.classList.add('outliner-hidden'));
      }

      // Add context menu handler
      toggle.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showContextMenu(e.pageX, e.pageY, heading);
      });
    });
  }

  function setMarkerWidth(item, width) {
    const property = '--outliner-item-marker-width';
    markerWidths.set(item, width);
    if (item.style.getPropertyValue(property) !== width) item.style.setProperty(property, width);
  }

  // Align marker starts without widening neighboring items or separate lists.
  function prepareListGutters(lists) {
    lists.forEach(list => {
      if (list.closest('[data-outliner-ui]')) return;
      if (!list.classList.contains('outliner-list')) list.classList.add('outliner-list');
      if (list.tagName !== 'OL') return;
      const items = Array.from(list.children).filter(item => item.tagName === 'LI');

      let number = list.hasAttribute('start') ? list.start : list.reversed ? items.length : 1;
      items.forEach(item => {
        if (item.hasAttribute('value')) number = item.value;
        setMarkerWidth(item, (String(number).length + 1) + 'ch');
        number += list.reversed ? -1 : 1;
      });
    });
  }

  // Find the first visible line without changing the item's content.
  function getListLabel(listItem) {
    let label = listItem;
    let firstContent = listItem.firstChild;
    while (firstContent) {
      if (firstContent.nodeType === Node.TEXT_NODE && firstContent.textContent.trim()) break;
      if (firstContent.nodeType === Node.ELEMENT_NODE) {
        if (firstContent.classList.contains('outliner-list-gutter')) {
          firstContent = firstContent.nextSibling;
          continue;
        }
        if (firstContent.tagName === 'BLOCKQUOTE') {
          label = firstContent;
          firstContent = firstContent.firstChild;
          continue;
        }
        if (firstContent.classList.contains('outliner-code-row') && firstContent.firstElementChild?.tagName === 'PRE') {
          firstContent = firstContent.firstElementChild;
        }
        if (firstContent.tagName === 'PRE') {
          label = firstContent.querySelector('code > div') ||
            firstContent.querySelector('code') || firstContent;
        } else if (getComputedStyle(firstContent).display !== 'inline') {
          label = firstContent;
        }
        break;
      }
      firstContent = firstContent.nextSibling;
    }
    return label;
  }

  function positionListGutter(listItem, label, gutter) {
    const style = getComputedStyle(label);
    const padding = parseFloat(style.paddingTop) || 0;
    const codeBlock = label.closest('pre');
    if (codeBlock) {
      let row = codeBlock.parentElement;
      if (!row.classList.contains('outliner-code-row')) {
        row = document.createElement('div');
        row.className = 'outliner-code-row';
        codeBlock.before(row);
        row.appendChild(codeBlock);
      }
      const offset = label.getBoundingClientRect().top - codeBlock.getBoundingClientRect().top + padding;
      row.style.setProperty('--outliner-code-offset', offset + 'px');
      row.style.setProperty('--outliner-code-line-height', style.lineHeight);
    }
    const offset = label.getBoundingClientRect().top - listItem.getBoundingClientRect().top + padding;
    gutter.style.setProperty('--outliner-list-offset', offset + 'px');
    gutter.style.setProperty('--outliner-list-line-height', style.lineHeight);
  }

  // Add toggle buttons to list items with collapsible block content.
  function processLists(lists = document.querySelectorAll('ul, ol'), listItems = document.querySelectorAll('li')) {
    prepareListGutters(lists);

    listItems.forEach(listItem => {
      if (listItem.closest('[data-outliner-ui]')) return;
      if (listItem.parentElement?.tagName === 'UL') setMarkerWidth(listItem, '2ch');
      const existing = listItem.querySelector(':scope > .outliner-list-gutter');
      const label = getListLabel(listItem);
      const content = getListContent(listItem, label);
      if (!content.length) {
        foldGutters.delete(listItem);
        existing?.remove();
        if (listItem.classList.contains('outliner-list-item')) listItem.classList.remove('outliner-list-item', 'collapsed');
        if (existing) for (const child of listItem.children) child.classList.remove('outliner-hidden');
        return;
      }
      if (existing) {
        const hidden = new Set(listItem.classList.contains('collapsed') ? content : []);
        for (const child of listItem.children) child.classList.toggle('outliner-hidden', hidden.has(child));
        positionListGutter(listItem, label, existing);
        return;
      }

      const key = getElementKey(listItem);
      const isCollapsed = listItem.classList.contains('collapsed') || collapsedState[key] || false;
      const toggle = createToggleButton(isCollapsed, () => toggleListItem(listItem));

      toggle.classList.add('outliner-list-toggle');

      listItem.classList.add('outliner-list-item');
      const gutter = document.createElement('span');
      gutter.className = 'outliner-list-gutter';
      positionListGutter(listItem, label, gutter);
      gutter.appendChild(toggle);
      foldGutters.set(listItem, gutter);
      listItem.insertBefore(gutter, listItem.firstChild);

      // Apply saved state
      if (isCollapsed) {
        listItem.classList.add('collapsed');
        content.forEach(el => el.classList.add('outliner-hidden'));
      }

      // Add context menu handler
      toggle.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showContextMenu(e.pageX, e.pageY, listItem);
      });
    });
  }

  // Collapse all sections
  function collapseAll() {
    document.querySelectorAll('.outliner-heading').forEach(heading => {
      toggleHeading(heading, true);
    });
    document.querySelectorAll('.outliner-list-item').forEach(listItem => {
      toggleListItem(listItem, true);
    });
  }

  // Expand all sections
  function expandAll() {
    document.querySelectorAll('.outliner-heading').forEach(heading => {
      toggleHeading(heading, false);
    });
    document.querySelectorAll('.outliner-list-item').forEach(listItem => {
      toggleListItem(listItem, false);
    });
  }

  // Reveal a navigation target without expanding unrelated sections or children.
  function revealHeading(heading) {
    if (!heading?.isConnected || !/^H[1-6]$/.test(heading.tagName) ||
        heading.closest('[data-outliner-ui]')) return false;

    document.querySelectorAll('.outliner-heading.collapsed, .outliner-list-item.collapsed')
      .forEach(section => {
        if (section.classList.contains('outliner-heading')) {
          if (section === heading || getCollapsibleContent(section).some(content => content.contains(heading))) {
            toggleHeading(section, false);
          }
        } else if (section.contains(heading)) {
          toggleListItem(section, false);
        }
      });
    return true;
  }

  // Initialize the outliner
  function init() {
    loadState();
    processHeadings();
    processLists();
  }

  // Find the outermost collapsed section active immediately before an edited range.
  function foldedLevelBefore(element) {
    let level = 0;
    let parentLevel = 7;
    for (let prev = element.previousElementSibling; prev; prev = prev.previousElementSibling) {
      if (prev.hasAttribute('data-outliner-ui')) continue;
      if (prev.matches(headingSelector)) {
        const depth = Number(prev.tagName[1]);
        if (depth < parentLevel) {
          parentLevel = depth;
          if (prev.matches('.outliner-heading.collapsed')) level = depth;
        }
      }
      if (parentLevel === 1) break;
    }
    return level;
  }

  function updateSectionVisibility(elements) {
    for (let first of elements) {
      while (elements.has(first.previousElementSibling)) first = first.previousElementSibling;
      let folded = foldedLevelBefore(first);
      for (let el = first; el && elements.delete(el); el = el.nextElementSibling) {
        if (el.hasAttribute('data-outliner-ui')) continue;
        const depth = el.matches(headingSelector) ? Number(el.tagName[1]) : 7;
        if (depth <= folded) folded = 0;
        el.classList.toggle('outliner-hidden', folded > 0);
        if (!folded && el.matches('.outliner-heading.collapsed')) folded = depth;
      }
    }
  }

  function collectSectionChanges(record, added, removed, headings, visibility, removedNeighbors) {
    const parent = record.target;
    let neighbors = removedNeighbors.get(parent);
    // Records are visited newest first. If another edit moved or deleted a
    // boundary, use the siblings left at its old position, even after a move.
    let prev = record.previousSibling;
    let next = record.nextSibling;
    if (neighbors?.has(prev)) prev = neighbors.get(prev).prev;
    if (neighbors?.has(next)) next = neighbors.get(next).next;
    if (removed.length) {
      if (!neighbors) removedNeighbors.set(parent, neighbors = new Map());
      for (const node of removed) neighbors.set(node, { prev, next });
    }

    const changed = [...added, ...removed].filter(node => node.nodeType === Node.ELEMENT_NODE);
    if (!changed.length) return;
    // Losing or gaining its first block can change the previous heading's toggle.
    while (prev && (prev.nodeType !== Node.ELEMENT_NODE || prev.matches(controlSelector))) prev = prev.previousSibling;
    if (prev?.parentElement === parent && prev.matches(headingSelector)) headings.add(prev);
    for (const node of added) {
      if (node.parentElement === parent && node.nodeType === Node.ELEMENT_NODE) visibility.add(node);
    }
    // A changed heading boundary affects following siblings up to the next peer.
    let depth = 7;
    for (const node of changed) {
      if (node.matches(headingSelector)) depth = Math.min(depth, Number(node.tagName[1]));
    }
    if (depth === 7) return;
    if (next && next.nodeType !== Node.ELEMENT_NODE) next = next.nextElementSibling;
    while (next?.parentElement === parent && !(next.matches(headingSelector) && Number(next.tagName[1]) <= depth)) {
      visibility.add(next);
      next = next.nextElementSibling;
    }
  }

  function updateChangedContent(records) {
    const headings = new Set(), lists = new Set(), items = new Set();
    const addedRoots = new Set(), visibility = new Set(), strippedMarkers = new Set(), repairs = new Set();
    const removedNeighbors = new Map();
    function collect(element) {
      if (element.matches(headingSelector)) headings.add(element);
      else if (element.tagName === 'LI') items.add(element);
      else if (element.matches('ul, ol')) lists.add(element);
    }

    for (let index = records.length - 1; index >= 0; index--) {
      const record = records[index];
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      if (!target?.isConnected || target.closest(controlSelector)) continue;
      if (record.type === 'attributes') {
        if (record.attributeName === 'style') {
          if (markerWidths.has(target) && !target.style.getPropertyValue('--outliner-item-marker-width')) {
            strippedMarkers.add(target);
          }
        } else if (record.attributeName === 'class') {
          // The native renderer may strip decorations on surviving elements.
          if (target.matches('ul, ol') && !target.classList.contains('outliner-list')) target.classList.add('outliner-list');
          if (foldGutters.has(target) && !target.matches('.outliner-heading, .outliner-list-item')) repairs.add(target);
          if (record.oldValue?.split(' ').includes('outliner-hidden') && !target.classList.contains('outliner-hidden')) {
            if (target.parentElement?.matches('li')) items.add(target.parentElement);
            else visibility.add(target);
          }
        } else if (target.tagName === 'OL') lists.add(target);
        else if (target.matches('ol > li')) lists.add(target.parentElement);
        continue;
      }

      const owner = target.closest('li');
      if (record.type === 'characterData') {
        if (owner) items.add(owner);
        continue;
      }

      const added = Array.from(record.addedNodes).filter(n => !n.matches?.(controlSelector));
      const removed = Array.from(record.removedNodes).filter(node => {
        if (node === foldGutters.get(target)) {
          repairs.add(target);
          return false;
        }
        return !node.matches?.(controlSelector);
      });
      if (!added.length && !removed.length) continue;
      if (owner) items.add(owner);
      if (target.matches(headingSelector)) headings.add(target);
      if (target.tagName === 'OL' && (added.some(n => n.tagName === 'LI') || removed.some(n => n.tagName === 'LI'))) {
        lists.add(target);
      }
      for (const node of added) {
        if (node.nodeType === Node.ELEMENT_NODE && node.isConnected) addedRoots.add(node);
      }
      if (!owner && !target.matches('ul, ol, ' + headingSelector)) {
        collectSectionChanges(record, added, removed, headings, visibility, removedNeighbors);
      }
    }

    for (const root of addedRoots) {
      let ancestor = root.parentElement;
      while (ancestor && !addedRoots.has(ancestor)) ancestor = ancestor.parentElement;
      if (ancestor || root.closest(controlSelector)) continue;
      collect(root);
      if (root.firstElementChild) root.querySelectorAll(foldSelector).forEach(collect);
    }
    // VS Code can strip controls from unchanged lines while patching the DOM.
    // Reattach their original buttons and handlers without measuring or rebuilding them.
    for (const target of repairs) {
      const gutter = foldGutters.get(target);
      if (gutter.parentElement !== target) target.prepend(gutter);
      const role = target.tagName === 'LI' ? 'outliner-list-item' : 'outliner-heading';
      if (!target.classList.contains(role)) target.classList.add(role);
      target.classList.toggle('collapsed', gutter.firstElementChild?.getAttribute('aria-label') === 'Expand');
    }
    processHeadings(headings);
    processLists(lists, items);
    for (const item of strippedMarkers) setMarkerWidth(item, markerWidths.get(item));
    updateSectionVisibility(visibility);
  }

  function observeContent() {
    const observer = new MutationObserver(updateChangedContent);
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true, attributeOldValue: true,
      attributeFilter: ['start', 'reversed', 'value', 'class', 'style']
    });
    return observer;
  }

  // Expose functions for external control (for command palette integration and testing)
  window.markdownOutliner = {
    collapseAll,
    expandAll,
    revealHeading,
    refresh: init,
    // Internal functions exposed for testing
    _test: {
      observeContent,
      processHeadings,
      processLists,
      toggleHeading,
      toggleListItem,
      getElementKey,
      getCollapsibleContent,
      getListContent
    }
  };

  // Auto-initialize only if not in test mode
  if (typeof window !== 'undefined' && !window.MARKDOWN_OUTLINER_TEST_MODE) {
    // Hide context menu when clicking elsewhere
    document.addEventListener('click', () => {
      hideContextMenu();
    });

    function start() {
      init();
      observeContent();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  }
})();
