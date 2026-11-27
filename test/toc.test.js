const fs = require('fs');
const path = require('path');

const scripts = Object.fromEntries(['outliner', 'toc'].map(name => [
  name, fs.readFileSync(path.join(__dirname, `../media/${name}.js`), 'utf8')
]));
const styles = fs.readFileSync(path.join(__dirname, '../media/outliner.css'), 'utf8');
const headingSelector = 'h1, h2, h3, h4, h5, h6';
let reducedMotion = false;

function execute(name) {
  const script = document.createElement('script');
  script.textContent = scripts[name];
  document.head.appendChild(script);
}

function setup(html, order = ['outliner', 'toc']) {
  window.markdownOutlinerToc?.dispose();
  delete window.markdownOutliner;
  document.body.innerHTML = `<div class="markdown-body">${html}</div>`;
  document.head.innerHTML = '';
  const style = document.createElement('style');
  style.textContent = styles;
  document.head.appendChild(style);
  document.querySelectorAll(headingSelector).forEach((heading, index) => {
    heading.dataset.top = String(index * 180);
  });
  for (const name of order) {
    execute(name);
    if (name === 'outliner') window.markdownOutliner.refresh();
    else window.markdownOutlinerToc.refresh();
  }
}

function items() { return Array.from(document.querySelectorAll('.outliner-toc-item')); }
function closeButton() { return document.querySelector('.outliner-toc-close'); }
function rail() { return document.querySelector('.outliner-toc-rail'); }
function sidebarButton() { return document.querySelector('.outliner-toc-sidebar-button'); }
function panel() { return document.querySelector('.outliner-toc-panel'); }
function resizeHandle() { return document.querySelector('.outliner-toc-resize'); }
function searchInput() { return document.querySelector('.outliner-toc-search input'); }
function visibleItems() { return items().filter(item => !item.hidden); }
function sidebarWidth() { return Number.parseFloat(document.body.style.getPropertyValue('--outliner-toc-sidebar-width')); }
function press(key, target = document.activeElement, options = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
  target.dispatchEvent(event);
  return event;
}
function filter(query) {
  searchInput().value = query;
  searchInput().dispatchEvent(new Event('input', { bubbles: true }));
}
function resizePointer(type, clientX, pointerId = 1) {
  const handle = resizeHandle();
  handle.setPointerCapture ||= jest.fn();
  handle.hasPointerCapture ||= jest.fn(() => true);
  handle.releasePointerCapture ||= jest.fn();
  const event = new MouseEvent(type, { clientX, button: 0, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  handle.dispatchEvent(event);
}
function pointer(type, pointerType = 'mouse') {
  const event = new Event(type);
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  document.querySelector('.outliner-toc').dispatchEvent(event);
}
function fold(id) {
  const section = document.getElementById(id);
  section.querySelector('.outliner-toggle').click();
}

async function flushUpdates() {
  // MutationObserver callbacks run in microtasks; rendering is batched per frame.
  await Promise.resolve();
  jest.advanceTimersByTime(32);
  await Promise.resolve();
  jest.advanceTimersByTime(32);
}

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  reducedMotion = false;
  jest.replaceProperty(window, 'innerWidth', 1200);
  window.MARKDOWN_OUTLINER_TEST_MODE = true;
  window.scrollTo = jest.fn();
  window.matchMedia = jest.fn(query => ({
    matches: query.includes('prefers-reduced-motion') && reducedMotion
  }));
  jest.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function () {
    return this.matches(headingSelector) && !this.closest('.outliner-hidden, [hidden]') ? [{}] : [];
  });
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const top = Number(this.dataset.top || 0);
    return { top, bottom: top + 24, left: 0, right: 200, width: 200, height: 24, x: 0, y: top };
  });
});

afterEach(() => {
  window.markdownOutlinerToc?.dispose();
  delete window.markdownOutlinerToc;
  delete window.markdownOutliner;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('lists all heading levels in document order without folding controls or markup', () => {
  setup(`
    <h1>Project <em>guide</em></h1><p>Introduction</p>
    <h2>Getting started</h2><p>Instructions</p>
    <h3>Configuration</h3><h4>Options</h4><h5>Details</h5><h6>Notes</h6>
    <ul><li><h2>Heading in a list</h2><p>Details</p></li></ul>
    <h2><img alt="Diagram"> &lt;script&gt;literal text&lt;/script&gt;</h2>
  `);
  expect(items().map(item => item.textContent)).toEqual([
    'Project guide', 'Getting started', 'Configuration', 'Options', 'Details', 'Notes',
    'Heading in a list', 'Diagram <script>literal text</script>'
  ]);
  expect(document.querySelector('.outliner-toc-heading').textContent).toBe('Project guide');
  expect(document.querySelector('.outliner-toc-items').firstElementChild).toBe(items()[1]);
  expect(items()[1].style.getPropertyValue('--toc-depth')).toBe('0');
  expect(items()[5].style.getPropertyValue('--toc-depth')).toBe('4');
  expect(document.querySelectorAll('.outliner-toc-mark')).toHaveLength(items().length);
  expect(document.querySelector('.outliner-toc script')).toBeNull();
  expect(document.querySelector('.outliner-toc .outliner-toggle')).toBeNull();
});

test.each([
  ['<h1>First</h1><h2>Details</h2><h1>Second</h1><h3>More</h3>', ['0', '1', '0', '2']],
  ['<h2>Introduction</h2><h1>Later heading</h1><h2>Details</h2>', ['1', '0', '1']],
  ['<h2>First</h2><h3>Details</h3><h2>Second</h2>', ['0', '1', '0']]
])('documents without a single opening H1 keep their normal hierarchy: %s', (html, depths) => {
  setup(html);
  expect(document.querySelector('.outliner-toc-heading').hidden).toBe(true);
  expect(document.querySelectorAll('.outliner-toc-items .outliner-toc-item')).toHaveLength(depths.length);
  expect(items().map(item => item.style.getPropertyValue('--toc-depth'))).toEqual(depths);
});

test('the page title stays separate with skipped levels and returns to the title without scrolling the section list', () => {
  setup('<h1 id="title">Page title</h1><h3>Deep section</h3><h4>Details</h4>');
  sidebarButton().click();
  const title = document.querySelector('.outliner-toc-heading button');
  const navigation = document.querySelector('.outliner-toc-items');
  expect(items().map(item => item.style.getPropertyValue('--toc-depth'))).toEqual(['0', '1', '2']);
  fold('title');
  navigation.scrollTop = 120;
  title.click();
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  expect(document.getElementById('title').classList.contains('collapsed')).toBe(false);
  expect(title.getAttribute('aria-current')).toBe('location');
  expect(navigation.scrollTop).toBe(120);
  expect(panel().hidden).toBe(false);
});

test('search includes the title once and restores its header and focus after navigation', () => {
  setup('<h1>Page title</h1><h2>Details</h2>');
  sidebarButton().click();
  const title = document.querySelector('.outliner-toc-heading button');
  press('/');
  expect(document.querySelector('.outliner-toc-heading').hidden).toBe(true);
  filter('page title');
  expect(visibleItems()).toEqual([title]);
  expect(title.closest('nav')).not.toBeNull();
  press('Enter');
  expect(document.querySelector('.outliner-toc-heading').hidden).toBe(false);
  expect(document.querySelector('.outliner-toc-heading button')).toBe(title);
  expect(document.querySelectorAll('.outliner-toc-item')).toHaveLength(2);
  expect(document.querySelector('.outliner-toc-items').firstElementChild.textContent).toBe('Details');
  expect(document.activeElement).toBe(title);
});

test('live title edits and additional H1s update the header and indentation while preserving focus', async () => {
  setup('<h1 id="title">Original title</h1><h2>Details</h2>');
  sidebarButton().click();
  items()[0].focus();
  document.getElementById('title').lastChild.textContent = 'Updated title';
  await flushUpdates();
  expect(document.querySelector('.outliner-toc-heading').textContent).toBe('Updated title');
  expect(document.activeElement).toBe(items()[0]);
  document.querySelector('.markdown-body').insertAdjacentHTML('beforeend', '<h1 id="second">Second title</h1>');
  await flushUpdates();
  expect(document.querySelector('.outliner-toc-heading').hidden).toBe(true);
  expect(items()[1].style.getPropertyValue('--toc-depth')).toBe('1');
  expect(document.activeElement).toBe(items()[0]);
  document.getElementById('second').remove();
  await flushUpdates();
  expect(document.querySelector('.outliner-toc-heading').hidden).toBe(false);
  expect(items()[1].style.getPropertyValue('--toc-depth')).toBe('0');
  expect(document.activeElement).toBe(items()[0]);
});

test('the rail opens with keyboard focus and Escape returns to the rail without saving a hover state', () => {
  const html = '<h1>Title</h1><p>Content</p>';
  setup(html);
  expect(panel().hidden).toBe(true);
  rail().click();
  expect(panel().hidden).toBe(false);
  expect(document.activeElement).toBe(items()[0]);
  expect(closeButton().hidden).toBe(true);
  expect(sidebarButton().closest('[hidden]')).toBeNull();
  expect(sidebarButton().getAttribute('aria-label')).toBe('Open in Sidebar');
  items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(panel().hidden).toBe(true);
  expect(document.activeElement).toBe(rail());
  expect(rail().getAttribute('aria-expanded')).toBe('false');

  setup(html);
  expect(panel().hidden).toBe(true);
  rail().click();
  expect(panel().hidden).toBe(false);
  expect(document.activeElement).toBe(items()[0]);
  setup(html);
  expect(panel().hidden).toBe(true);
  rail().click();
  items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(panel().hidden).toBe(true);
  expect(document.activeElement).toBe(rail());
  expect(localStorage.getItem('markdown-outliner-toc-mode')).toBeNull();
});

test('selecting a floating entry returns to the rail and scrolls to the section', () => {
  setup('<h1>Title</h1><p>Content</p><h2>Details</h2><p>More</p>');
  expect(panel().hidden).toBe(true);
  rail().click();
  expect(panel().hidden).toBe(false);
  items()[1].click();
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 156, behavior: 'smooth' });
  expect(panel().hidden).toBe(true);
  expect(document.activeElement).toBe(rail());
});

test('the sidebar remains open for navigation, pointer exit and reload, until explicitly closed', () => {
  setup('<h1>Title</h1><p>Content</p><h2>Details</h2>');
  rail().click();
  sidebarButton().click();
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(true);
  expect(rail().hidden).toBe(true);
  items()[1].click();
  pointer('pointerleave');
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(false);
  expect(localStorage.getItem('markdown-outliner-toc-mode')).toBe('sidebar');
  setup('<h1>Title</h1>');
  expect(panel().hidden).toBe(false);
  expect(sidebarButton().hidden).toBe(true);
  expect(panel().querySelector('.outliner-toc-footer')).toBeNull();
  expect(closeButton().hidden).toBe(false);
  closeButton().click();
  expect(panel().hidden).toBe(true);
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(false);
  expect(document.activeElement).toBe(rail());
  expect(localStorage.getItem('markdown-outliner-toc-mode')).toBe('floating');
  rail().click();
  expect(closeButton().hidden).toBe(true);
  expect(sidebarButton().closest('[hidden]')).toBeNull();
  setup('<h1>Title</h1>');
  expect(panel().hidden).toBe(true);
});

test('hover opens an overlay, tolerates crossing into the panel, and closes after leaving', () => {
  setup('<h1>Title</h1><p>Content</p>');
  const previousFocus = document.activeElement;
  pointer('pointerenter');
  expect(panel().hidden).toBe(false);
  expect(document.activeElement).toBe(previousFocus);
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(false);
  pointer('pointerleave');
  jest.advanceTimersByTime(100);
  expect(panel().hidden).toBe(false);
  pointer('pointerenter');
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(false);
  pointer('pointerleave');
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(true);
  expect(localStorage.getItem('markdown-outliner-toc-mode')).toBeNull();
});

test('dismissal suppresses reopening under the pointer until it leaves and returns', () => {
  setup('<h1>Title</h1>');
  const previousFocus = document.activeElement;
  pointer('pointerenter');
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(document.activeElement).toBe(previousFocus);
  pointer('pointerenter');
  expect(panel().hidden).toBe(true);
  pointer('pointerleave');
  pointer('pointerenter');
  expect(panel().hidden).toBe(false);
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(panel().hidden).toBe(true);
});

test('keyboard interaction keeps the overlay open until focus leaves, and touch uses activation', () => {
  setup('<h1>Title</h1>');
  pointer('pointerenter', 'touch');
  expect(panel().hidden).toBe(true);
  rail().click();
  pointer('pointerleave');
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(false);
  const outside = document.createElement('button');
  document.body.appendChild(outside);
  outside.focus();
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(true);
});

test('the old open preference does not turn the new hover outline into a sidebar', () => {
  localStorage.setItem('markdown-outliner-toc-open', 'true');
  setup('<h1>Title</h1>');
  expect(panel().hidden).toBe(true);
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(false);
});

test.each([
  ['folding first', ['outliner', 'toc']],
  ['TOC first', ['toc', 'outliner']]
])('navigation reveals only the selected branch with %s script loading', (_name, order) => {
  setup(`
    <h1 id="parent">Parent</h1><p>Introduction</p>
    <h2 id="target">Target</h2><p id="target-content">Target content</p>
    <h3 id="child">Child</h3><p id="child-content">Child content</p>
    <h2 id="sibling">Sibling</h2><p id="sibling-content">Sibling content</p>
    <h1 id="other">Other</h1><p id="other-content">Other content</p>
  `, order);
  window.markdownOutliner.collapseAll();
  rail().click();
  items().find(item => item.textContent === 'Target').click();
  for (const id of ['parent', 'target']) expect(document.getElementById(id).classList.contains('collapsed')).toBe(false);
  expect(document.getElementById('target-content').classList.contains('outliner-hidden')).toBe(false);
  for (const id of ['child', 'sibling', 'other']) expect(document.getElementById(id).classList.contains('collapsed')).toBe(true);
  for (const id of ['child-content', 'sibling-content', 'other-content']) {
    expect(document.getElementById(id).classList.contains('outliner-hidden')).toBe(true);
  }
  expect(document.querySelector('.outliner-toc').closest('.outliner-hidden')).toBeNull();
  expect(items().find(item => item.textContent === 'Target').getAttribute('aria-current')).toBe('location');
});

test('navigation reveals headings inside folded list items', () => {
  setup(`
    <h1 id="section">Section</h1>
    <ul><li id="list-parent">Parent<ul>
      <li id="list-child"><h2 id="target">Nested heading</h2><p id="details">Details</p></li>
      <li id="list-sibling">Sibling<p>Keep folded</p></li>
    </ul></li></ul>
  `);
  window.markdownOutliner.collapseAll();
  rail().click();
  items().find(item => item.textContent === 'Nested heading').click();
  expect(document.getElementById('target').closest('.outliner-hidden')).toBeNull();
  expect(document.getElementById('details').closest('.outliner-hidden')).toBeNull();
  expect(document.getElementById('list-sibling').classList.contains('collapsed')).toBe(true);
});

test('duplicate heading labels and missing IDs navigate to the correct elements', () => {
  reducedMotion = true;
  setup('<h2>Same</h2><p>First</p><h2>Same</h2><p>Second</p>');
  rail().click();
  items()[1].click();
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 156, behavior: 'instant' });
  rail().click();
  items()[0].click();
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' });
  expect(document.querySelectorAll('.markdown-body [id]')).toHaveLength(0);
});

test('scroll tracking skips folded headings and updates the highlighted entry', async () => {
  setup('<h1 id="a">First</h1><h2 id="b">Nested</h2><p>Nested content</p><h1 id="c">Last</h1><p>Last content</p>');
  expect(items()[0].getAttribute('aria-current')).toBe('location');
  document.getElementById('a').dataset.top = '-100';
  document.getElementById('b').dataset.top = '40';
  window.dispatchEvent(new Event('scroll'));
  await flushUpdates();
  expect(items()[1].getAttribute('aria-current')).toBe('location');
  expect(document.querySelectorAll('.outliner-toc-mark.is-active')).toHaveLength(1);
  expect(document.querySelectorAll('.outliner-toc-mark')[1].classList.contains('is-active')).toBe(true);
  fold('a');
  await flushUpdates();
  expect(items()[0].getAttribute('aria-current')).toBe('location');
  expect(items()[1].hasAttribute('aria-current')).toBe(false);
});

test('heading edits, additions, removals, and preview replacement update the TOC', async () => {
  setup('<h1 id="title"><em>Before</em></h1><p>Content</p>');
  document.querySelector('#title em').firstChild.data = 'After';
  await flushUpdates();
  expect(items()[0].textContent).toBe('After');
  document.querySelector('.markdown-body').insertAdjacentHTML('beforeend', '<h2>Added</h2>');
  await flushUpdates();
  expect(items().map(item => item.textContent)).toEqual(['After', 'Added']);
  document.querySelector('h2').remove();
  await flushUpdates();
  expect(items()).toHaveLength(1);

  const replacement = document.createElement('div');
  replacement.className = 'markdown-body';
  replacement.innerHTML = '<h3>Replacement</h3>';
  document.querySelector('.markdown-body').replaceWith(replacement);
  window.dispatchEvent(new Event('vscode.markdown.updateContent'));
  await flushUpdates();
  expect(items().map(item => item.textContent)).toEqual(['Replacement']);
  expect(document.querySelectorAll('.outliner-toc')).toHaveLength(1);
});

test('folding does not rebuild the TOC or move keyboard focus', async () => {
  setup('<h1 id="title">Title</h1><p>Content</p>');
  rail().click();
  const button = items()[0];
  button.focus();
  fold('title');
  await flushUpdates();
  expect(items()[0]).toBe(button);
  expect(document.activeElement).toBe(button);
  expect(button.textContent).toBe('Title');
});

test('outline search skips folding scans and a simultaneous Markdown edit still gets folding controls', async () => {
  setup('<h1>Plan</h1><h2>Tasks</h2><ol start="9"><li>Existing task</li></ol>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    const list = document.querySelector('ol');
    const markerStyle = jest.spyOn(list.firstElementChild.style, 'setProperty');
    const scan = jest.spyOn(document, 'querySelectorAll');
    rail().focus();
    press('/');
    filter('tasks');
    await flushUpdates();
    expect(visibleItems().map(item => item.textContent)).toEqual(['Tasks']);
    expect(scan).not.toHaveBeenCalledWith('li');
    expect(scan).not.toHaveBeenCalledWith('ul, ol');

    filter('plan');
    list.insertAdjacentHTML('beforeend', '<li>New task<ul><li>Detail</li></ul></li>');
    await flushUpdates();
    const added = list.lastElementChild;
    expect(added.style.getPropertyValue('--outliner-item-marker-width')).toBe('3ch');
    expect(markerStyle).not.toHaveBeenCalled();
    expect(scan).not.toHaveBeenCalledWith('li');
    added.querySelector('.outliner-list-toggle').click();
    await flushUpdates();
    expect(added.querySelector('ul').classList.contains('outliner-hidden')).toBe(true);
    expect(scan).not.toHaveBeenCalledWith('li');

    list.start = 99;
    await flushUpdates();
    expect(added.style.getPropertyValue('--outliner-item-marker-width')).toBe('4ch');
  } finally {
    observer.disconnect();
  }
});

test('preview updates can replace the document or remove a fold control', async () => {
  setup('<h1>Original</h1><p>Body</p>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    document.body.innerHTML = '<div class="markdown-body"><h2>Replacement</h2><p>New text</p></div>';
    await flushUpdates();
    const heading = document.querySelector('h2');
    heading.querySelector('.outliner-heading-gutter').remove();
    await flushUpdates();
    const buttons = heading.querySelectorAll('.outliner-toggle');
    expect(buttons).toHaveLength(1);
    buttons[0].click();
    expect(document.querySelector('p').classList.contains('outliner-hidden')).toBe(true);
  } finally {
    observer.disconnect();
  }
});

test('a one-line list edit and a heading rename leave unrelated source and outline nodes alone', async () => {
  setup('<h1>Plan</h1><section><h2>Today</h2><ul><li>Task<ul><li>Detail</li></ul></li></ul></section>' +
    '<section id="other"><h2>Tomorrow</h2><ol><li>Other task<ul><li>Other detail</li></ul></li></ol></section>');
  const observer = window.markdownOutliner._test.observeContent();
  const untouched = document.getElementById('other');
  const [title, today, tomorrow] = items();
  const changes = [];
  const watch = new MutationObserver(records => changes.push(...records));
  const options = { subtree: true, childList: true, characterData: true, attributes: true };
  watch.observe(untouched, options);
  watch.observe(tomorrow, options);
  try {
    const cloneOtherHeading = jest.spyOn(untouched.querySelector('h2'), 'cloneNode');
    const visitOtherItem = jest.spyOn(untouched.querySelector('li'), 'querySelector');
    const scan = jest.spyOn(document, 'querySelectorAll');
    const leaf = document.querySelector('section li li');
    leaf.firstChild.data = 'Edited detail';
    window.dispatchEvent(new Event('vscode.markdown.updateContent'));
    await flushUpdates();
    const currentHeading = document.querySelector('section h2');
    currentHeading.lastChild.data = 'Today revised';
    await flushUpdates();
    expect(scan).not.toHaveBeenCalled();
    expect(cloneOtherHeading).not.toHaveBeenCalled();
    expect(visitOtherItem).not.toHaveBeenCalled();
    expect(changes).toHaveLength(0);
    const after = items();
    expect(after[0]).toBe(title);
    expect(after[1]).toBe(today);
    expect(after[1].textContent).toBe('Today revised');
    expect(after[2]).toBe(tomorrow);
  } finally {
    observer.disconnect();
    watch.disconnect();
  }
});

test('inserting and removing a section boundary repairs the surrounding folds', async () => {
  setup('<h2 id="parent">Parent</h2><p>First</p><h3 id="child">Child</h3><p id="tail">Body</p><h2 id="end">End</h2>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    fold('parent');
    const tail = document.getElementById('tail');
    tail.insertAdjacentHTML('beforebegin', '<h2 id="peer">New peer</h2>');
    await flushUpdates();
    expect(document.getElementById('child').classList.contains('outliner-hidden')).toBe(true);
    expect(tail.classList.contains('outliner-hidden')).toBe(false);
    document.getElementById('peer').remove();
    await flushUpdates();
    expect(tail.classList.contains('outliner-hidden')).toBe(true);
    const end = document.getElementById('end');
    const paragraph = document.createElement('p');
    end.after(paragraph);
    await flushUpdates();
    expect(end.querySelector('.outliner-toggle')).not.toBeNull();
    paragraph.remove();
    await flushUpdates();
    expect(end.querySelector('.outliner-toggle')).toBeNull();
  } finally { observer.disconnect(); }
});

test('a list item gains and loses its fold as its own blocks change', async () => {
  setup('<h1>Lists</h1><ul><li id="owner">Task</li></ul>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    const owner = document.getElementById('owner');
    owner.insertAdjacentHTML('beforeend', '<p>Extra</p>');
    await flushUpdates();
    owner.querySelector('.outliner-toggle').click();
    owner.insertAdjacentHTML('beforeend', '<blockquote>Another</blockquote>');
    await flushUpdates();
    expect(owner.querySelector('blockquote').classList.contains('outliner-hidden')).toBe(true);
    owner.querySelectorAll('p, blockquote').forEach(block => block.remove());
    await flushUpdates();
    expect(owner.classList.contains('collapsed')).toBe(false);
    expect(owner.querySelector('.outliner-toggle')).toBeNull();
  } finally { observer.disconnect(); }
});

test('removing adjacent headings in one edit reveals the full former section', async () => {
  setup('<h2 id="before">Before</h2><h1 id="parent">Parent</h1><h3 id="child">Child</h3>' +
    '<h2 id="later">Later</h2><p>Body</p><h1>End</h1>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    fold('parent');
    document.getElementById('parent').remove();
    document.getElementById('child').remove();
    await flushUpdates();
    expect(document.getElementById('later').classList.contains('outliner-hidden')).toBe(false);
    expect(document.querySelector('p').classList.contains('outliner-hidden')).toBe(false);
    expect(document.getElementById('before').querySelector('.outliner-toggle')).toBeNull();
  } finally { observer.disconnect(); }
});

test('moving a heading reorders its existing outline button and keeps keyboard focus', async () => {
  setup('<h1>Title</h1><h2 id="first">First</h2><p>First body</p><h2 id="second">Second</h2><p>Second body</p>');
  rail().click();
  const [title, first, second] = items();
  second.focus();
  document.getElementById('first').before(document.getElementById('second'));
  await flushUpdates();
  expect(items()).toEqual([title, second, first]);
  expect(document.activeElement).toBe(second);
});

test('reversed list edits update dependent marker widths without visiting a neighboring list', async () => {
  setup('<ol reversed start="10"><li>A</li><li>B</li><li>C</li></ol><ol><li>Separate list</li></ol>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    const [list, separate] = document.querySelectorAll('ol');
    const outside = jest.spyOn(separate.firstElementChild.style, 'setProperty');
    const widths = () => Array.from(list.children, item => item.style.getPropertyValue('--outliner-item-marker-width'));
    expect(widths()).toEqual(['3ch', '2ch', '2ch']);
    list.children[1].value = 100;
    await flushUpdates();
    expect(widths()).toEqual(['3ch', '4ch', '3ch']);
    list.removeAttribute('start');
    list.firstElementChild.remove();
    await flushUpdates();
    expect(widths()).toEqual(['4ch', '3ch']);
    list.firstElementChild.removeAttribute('value');
    await flushUpdates();
    expect(widths()).toEqual(['2ch', '2ch']);
    expect(outside).not.toHaveBeenCalled();
  } finally { observer.disconnect(); }
});

test('a renderer patch restores stripped controls and numbering without rebuilding unchanged items', async () => {
  setup('<h1>Plan</h1><ol start="10"><li>Parent<ul><li>Child</li></ul></li></ol>');
  const observer = window.markdownOutliner._test.observeContent();
  try {
    const list = document.querySelector('ol');
    const item = list.firstElementChild;
    const button = item.querySelector('.outliner-toggle');
    button.click();
    const subtreeRead = jest.spyOn(item, 'cloneNode');
    button.parentElement.remove();
    list.removeAttribute('class');
    item.removeAttribute('class');
    item.removeAttribute('style');
    window.dispatchEvent(new Event('vscode.markdown.updateContent'));
    await flushUpdates();
    expect(item.querySelector('.outliner-toggle')).toBe(button);
    expect(list.classList.contains('outliner-list')).toBe(true);
    expect(item.classList.contains('collapsed')).toBe(true);
    expect(item.style.getPropertyValue('--outliner-item-marker-width')).toBe('3ch');
    expect(subtreeRead).not.toHaveBeenCalled();
    button.click();
    expect(item.querySelector('ul').classList.contains('outliner-hidden')).toBe(false);
  } finally { observer.disconnect(); }
});

test('empty documents hide both controls, and adding a heading makes the TOC available', async () => {
  setup('<p>No headings</p>');
  expect(document.querySelector('.outliner-toc').hidden).toBe(true);
  document.querySelector('.markdown-body').innerHTML = '<h1>New heading</h1>';
  await flushUpdates();
  expect(document.querySelector('.outliner-toc').hidden).toBe(false);
  document.querySelector('h1').remove();
  await flushUpdates();
  expect(document.querySelector('.outliner-toc').hidden).toBe(true);
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(false);
});

test('script reload and full body replacement keep a single working TOC', async () => {
  setup('<h1>First</h1><p>Content</p>');
  pointer('pointerenter');
  pointer('pointerleave');
  execute('toc');
  window.markdownOutlinerToc.refresh();
  expect(document.querySelectorAll('.outliner-toc')).toHaveLength(1);
  expect(panel().hidden).toBe(true);
  document.body.innerHTML = '<div class="markdown-body"><h1>New document</h1></div>';
  await flushUpdates();
  expect(document.querySelectorAll('.outliner-toc')).toHaveLength(1);
  rail().click();
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(false);
  items()[0].click();
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
});

test('storage failures do not prevent opening, closing, or navigation', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Unavailable'); });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Unavailable'); });
  setup('<h1>Title</h1>', ['toc']);
  rail().click();
  sidebarButton().click();
  items()[0].click();
  expect(panel().hidden).toBe(false);
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
});

test('a document rendered directly in the body cannot fold the TOC or create an empty-section toggle', () => {
  setup('<h1 id="title">Title</h1><p>Content</p><h1 id="empty">Empty section</h1>', ['toc']);
  const markdown = document.querySelector('.markdown-body');
  markdown.replaceWith(...markdown.childNodes);
  execute('outliner');
  window.markdownOutliner.refresh();
  expect(document.getElementById('empty').querySelector('.outliner-toggle')).toBeNull();
  fold('title');
  expect(document.querySelector('.outliner-toc').classList.contains('outliner-hidden')).toBe(false);
});

test('dragging the pinned edge adjusts width in both directions and saves only on release', () => {
  setup('<h1>Title</h1><h2>Details</h2>');
  rail().click();
  expect(resizeHandle().hidden).toBe(true);
  sidebarButton().click();
  expect(resizeHandle().hidden).toBe(false);
  resizePointer('pointerdown', 900);
  resizePointer('pointermove', 800, 2);
  expect(sidebarWidth()).toBe(288);
  resizePointer('pointermove', 800);
  expect(sidebarWidth()).toBe(388);
  expect(localStorage.getItem('markdown-outliner-toc-width')).toBeNull();
  resizePointer('pointermove', 900);
  expect(sidebarWidth()).toBe(288);
  resizePointer('pointermove', 780);
  resizePointer('pointerup', 780);
  expect(sidebarWidth()).toBe(408);
  expect(localStorage.getItem('markdown-outliner-toc-width')).toBe('408');
  expect(document.body.classList.contains('outliner-toc-resizing')).toBe(false);
  expect(resizeHandle().getAttribute('aria-valuenow')).toBe('408');
  expect(resizeHandle().releasePointerCapture).toHaveBeenCalledWith(1);
  setup('<h1>Reloaded</h1>');
  expect(sidebarWidth()).toBe(408);
  expect(panel().hidden).toBe(false);
});

test('viewport resizing temporarily clamps the width without losing the saved preference', () => {
  localStorage.setItem('markdown-outliner-toc-mode', 'sidebar');
  localStorage.setItem('markdown-outliner-toc-width', '520');
  setup('<h1>Title</h1>');
  expect(sidebarWidth()).toBe(520);
  window.innerWidth = 320;
  window.dispatchEvent(new Event('resize'));
  expect(sidebarWidth()).toBe(288);
  // Simply clicking the edge is not a width change.
  resizePointer('pointerdown', 32);
  resizePointer('pointerup', 32);
  expect(localStorage.getItem('markdown-outliner-toc-width')).toBe('520');
  window.innerWidth = 1200;
  window.dispatchEvent(new Event('resize'));
  expect(sidebarWidth()).toBe(520);
});

test('dragging and keyboard resizing respect bounds and leave room for the document', () => {
  setup('<h1>Title</h1>');
  sidebarButton().click();
  resizePointer('pointerdown', 900);
  resizePointer('pointermove', 1700);
  resizePointer('pointerup', 1700);
  expect(sidebarWidth()).toBe(224);
  press('ArrowLeft', resizeHandle());
  expect(sidebarWidth()).toBe(240);
  press('ArrowLeft', resizeHandle(), { shiftKey: true });
  expect(sidebarWidth()).toBe(304);
  press('ArrowRight', resizeHandle());
  expect(sidebarWidth()).toBe(288);
  press('End', resizeHandle());
  expect(sidebarWidth()).toBe(560);
  window.innerWidth = 901;
  window.dispatchEvent(new Event('resize'));
  expect(sidebarWidth()).toBe(421);
  expect(resizeHandle().getAttribute('aria-valuemax')).toBe('421');
  press('Home', resizeHandle());
  expect(sidebarWidth()).toBe(224);
  expect(localStorage.getItem('markdown-outliner-toc-width')).toBe('224');
});

test.each(['pointercancel', 'lostpointercapture', 'blur', 'Escape', 'dispose'])(
  '%s during a drag cancels the change and removes resize state', action => {
    setup('<h1>Title</h1>');
    sidebarButton().click();
    resizePointer('pointerdown', 900);
    resizePointer('pointermove', 800);
    expect(sidebarWidth()).toBe(388);
    if (action === 'blur') window.dispatchEvent(new Event('blur'));
    else if (action === 'Escape') press('Escape', resizeHandle());
    else if (action === 'dispose') window.markdownOutlinerToc.dispose();
    else resizePointer(action, 800);
    expect(document.body.classList.contains('outliner-toc-resizing')).toBe(false);
    expect(localStorage.getItem('markdown-outliner-toc-width')).toBeNull();
    if (action !== 'dispose') {
      expect(sidebarWidth()).toBe(288);
      expect(panel().hidden).toBe(false);
    } else expect(document.body.style.getPropertyValue('--outliner-toc-sidebar-width')).toBe('');
  }
);

test.each(['not-a-width', 'Infinity', '-10', '0', ''])(
  'invalid saved width %j uses the default', value => {
    localStorage.setItem('markdown-outliner-toc-width', value);
    setup('<h1>Title</h1>');
    expect(sidebarWidth()).toBe(288);
  }
);

test('search opens only for an unmodified slash within the TOC and filters plain heading text', () => {
  setup('<h1>Guide</h1><h2>Advanced Configuration</h2><h2>Basic Configuration</h2><h3>Paths / URLs</h3>');
  expect(searchInput().closest('[hidden]')).not.toBeNull();
  expect(press('/', document.body).defaultPrevented).toBe(false);
  rail().focus();
  expect(press('/', rail(), { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(panel().hidden).toBe(true);
  press('/');
  expect(panel().hidden).toBe(false);
  expect(document.activeElement).toBe(searchInput());
  filter(' CONFIG advanced ');
  expect(visibleItems().map(item => item.textContent)).toEqual(['Advanced Configuration']);
  expect(document.querySelectorAll('.markdown-body h1, .markdown-body h2, .markdown-body h3')).toHaveLength(4);
  expect(document.querySelectorAll('.outliner-toc-mark')).toHaveLength(4);
  expect(press('/').defaultPrevented).toBe(false);
  filter('/');
  expect(visibleItems().map(item => item.textContent)).toEqual(['Paths / URLs']);
  expect(localStorage.getItem('markdown-outliner-toc-mode')).toBeNull();
});

test.each([false, true])('Escape dismisses search first, then the outline (pinned: %s)', pinned => {
  setup('<h1>Title</h1><h2>Details</h2>');
  rail().click();
  if (pinned) sidebarButton().click();
  press('/');
  filter('Details');
  press('Escape');
  expect(searchInput().closest('[hidden]')).not.toBeNull();
  expect(searchInput().value).toBe('');
  expect(visibleItems()).toHaveLength(2);
  expect(panel().hidden).toBe(false);
  expect(document.activeElement).toBe(items()[0]);
  expect(document.body.classList.contains('outliner-toc-sidebar')).toBe(pinned);
  press('Escape');
  expect(panel().hidden).toBe(true);
  expect(document.activeElement).toBe(rail());
});

test.each([false, true])('Enter reveals a filtered folded heading and clears search (pinned: %s)', pinned => {
  setup('<h1 id="parent">Parent</h1><h2 id="target">Target</h2><p>Details</p><h1 id="other">Other</h1><p>Keep folded</p>');
  window.markdownOutliner.collapseAll();
  rail().click();
  if (pinned) sidebarButton().click();
  press('/');
  filter('target');
  press('Enter');
  expect(document.getElementById('target').closest('.outliner-hidden')).toBeNull();
  expect(document.getElementById('parent').classList.contains('collapsed')).toBe(false);
  expect(document.getElementById('other').classList.contains('collapsed')).toBe(true);
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 156, behavior: 'smooth' });
  expect(searchInput().value).toBe('');
  expect(searchInput().closest('[hidden]')).not.toBeNull();
  expect(visibleItems()).toHaveLength(3);
  expect(panel().hidden).toBe(!pinned);
  expect(document.activeElement).toBe(pinned ? items()[1] : rail());
});

test('search supports keyboard result selection and a safe empty state', () => {
  setup('<h1>Title</h1><h2>First match</h2><h2>Other</h2><h2>Second match</h2>');
  rail().click();
  press('/');
  filter('match');
  press('ArrowDown');
  expect(document.activeElement).toBe(items()[1]);
  press('ArrowDown');
  expect(document.activeElement).toBe(items()[3]);
  press('ArrowUp');
  press('ArrowUp');
  expect(document.activeElement).toBe(searchInput());
  filter('<script>');
  expect(visibleItems()).toHaveLength(0);
  expect(document.querySelector('.outliner-toc-empty').hidden).toBe(false);
  press('Enter');
  press('ArrowDown');
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(searchInput());
  expect(document.querySelector('.outliner-toc').hidden).toBe(false);
  expect(panel().hidden).toBe(false);
  filter('');
  expect(visibleItems()).toHaveLength(4);
  expect(document.querySelector('.outliner-toc-empty').hidden).toBe(true);
});

test('IME composition keys do not submit search or dismiss the floating outline', () => {
  setup('<h1>Title</h1><h2>Details</h2>');
  rail().click();
  press('/');
  filter('Details');
  expect(press('Enter', searchInput(), { isComposing: true }).defaultPrevented).toBe(false);
  expect(press('Escape', searchInput(), { isComposing: true }).defaultPrevented).toBe(false);
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(panel().hidden).toBe(false);
  expect(searchInput().closest('[hidden]')).toBeNull();
  expect(searchInput().value).toBe('Details');
});

test('choosing the already active search result reveals its position in the restored sidebar', () => {
  setup('<h2>Current section</h2><h2>Other section</h2>');
  sidebarButton().click();
  press('/');
  filter('Current section');
  const navigation = document.querySelector('.outliner-toc-items');
  items()[0].dataset.top = '600';
  navigation.scrollTop = 0;
  press('Enter');
  expect(searchInput().closest('[hidden]')).not.toBeNull();
  expect(navigation.scrollTop).toBeGreaterThan(0);
  expect(document.activeElement).toBe(items()[0]);
});

test('a live heading rebuild preserves the query and input focus, without following reading progress', async () => {
  setup('<h1 id="first">First</h1><h2 id="target">Target</h2>');
  rail().click();
  press('/');
  filter('target');
  const navigation = document.querySelector('.outliner-toc-items');
  navigation.scrollTop = 120;
  document.getElementById('target').dataset.top = '20';
  window.dispatchEvent(new Event('scroll'));
  await flushUpdates();
  expect(navigation.scrollTop).toBe(120);
  document.getElementById('target').lastChild.textContent = 'Renamed';
  await flushUpdates();
  expect(searchInput().value).toBe('target');
  expect(document.activeElement).toBe(searchInput());
  expect(visibleItems()).toHaveLength(0);
  document.querySelector('.markdown-body').insertAdjacentHTML('beforeend', '<h2>New Target</h2>');
  await flushUpdates();
  expect(visibleItems().map(item => item.textContent)).toEqual(['New Target']);
  expect(document.querySelector('.outliner-toc-empty').hidden).toBe(true);
  expect(document.activeElement).toBe(searchInput());
});

test('search retains focus when the pointer leaves, and resets when the outline is dismissed or reloaded', () => {
  setup('<h1>Title</h1><h2>Details</h2>');
  rail().click();
  press('/');
  filter('Details');
  searchInput().dispatchEvent(new Event('pointerdown', { bubbles: true }));
  pointer('pointerleave');
  jest.advanceTimersByTime(200);
  expect(panel().hidden).toBe(false);
  sidebarButton().click();
  expect(searchInput().value).toBe('Details');
  expect(document.activeElement).toBe(searchInput());
  execute('toc');
  window.markdownOutlinerToc.refresh();
  expect(document.querySelectorAll('.outliner-toc-search')).toHaveLength(1);
  expect(searchInput().closest('[hidden]')).not.toBeNull();
  expect(searchInput().value).toBe('');
  closeButton().click();
  rail().click();
  press('/');
  filter('Details');
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(panel().hidden).toBe(true);
  rail().click();
  expect(visibleItems()).toHaveLength(2);
  expect(searchInput().value).toBe('');
});

test('width changes and search remain usable when browser storage is unavailable', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Unavailable'); });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Unavailable'); });
  setup('<h1>Title</h1><h2>Details</h2>', ['toc']);
  sidebarButton().click();
  press('ArrowLeft', resizeHandle());
  expect(sidebarWidth()).toBe(304);
  press('/', items()[0]);
  filter('Details');
  press('Enter');
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
  expect(panel().hidden).toBe(false);
});

test('search marks literal matches safely and preserves original Unicode text', () => {
  setup('<h1>🧭 C++ [setup] .* Café CAFÉ İstanbul</h1><h2>&lt;img src=x onerror=alert(1)&gt;</h2>');
  const original = document.querySelector('.markdown-body').innerHTML;
  rail().click();
  press('/');
  filter('c++ [se .*');
  expect(visibleItems()).toHaveLength(1);
  expect(Array.from(visibleItems()[0].querySelectorAll('mark'), mark => mark.textContent)).toEqual(['C++', '[se', '.*']);
  expect(visibleItems()[0].textContent).toBe('🧭 C++ [setup] .* Café CAFÉ İstanbul');
  filter('café');
  expect(Array.from(visibleItems()[0].querySelectorAll('mark'), mark => mark.textContent)).toEqual(['Café', 'CAFÉ']);
  filter('İstanbul');
  expect(visibleItems()[0].querySelector('mark').textContent).toBe('İstanbul');
  filter('<img');
  expect(visibleItems()[0].querySelector('mark').textContent).toBe('<img');
  expect(document.querySelector('.outliner-toc img')).toBeNull();
  expect(document.querySelector('.markdown-body').innerHTML).toBe(original);
  expect(document.activeElement).toBe(searchInput());
});

test('overlapping and repeated query words produce readable marks without duplicating text', () => {
  setup('<h1>Configure configuration</h1>');
  rail().click();
  press('/');
  filter('con config CON');
  expect(items()[0].textContent).toBe('Configure configuration');
  expect(Array.from(items()[0].querySelectorAll('mark'), mark => mark.textContent)).toEqual(['Config', 'config']);
  expect(items()[0].querySelector('mark mark')).toBeNull();
  expect(items()[0].getAttribute('aria-label')).toBe('Configure configuration');
});

test('only duplicate search results show parent context, and clearing search restores the plain outline', () => {
  setup('<h1>Handbook</h1><h2>Linux</h2><h3>Setup</h3><h2>Windows</h2><h3>Setup</h3><h2>Setup guide</h2>');
  rail().click();
  press('/');
  expect(document.querySelector('.outliner-toc-context')).toBeNull();
  filter('setup');
  expect(visibleItems().map(item => item.getAttribute('aria-label'))).toEqual(['Setup, Linux', 'Setup, Windows', 'Setup guide']);
  expect(Array.from(document.querySelectorAll('.outliner-toc-context'), item => item.textContent)).toEqual(['Linux', 'Windows']);
  expect(visibleItems()[2].querySelector('.outliner-toc-context')).toBeNull();
  expect(visibleItems()[0].title).toBe('Setup\nLinux');
  filter('');
  expect(document.querySelector('.outliner-toc-context')).toBeNull();
  expect(document.querySelector('.outliner-toc-match')).toBeNull();
  expect(items()[2].textContent).toBe('Setup');
  expect(items()[2].getAttribute('aria-label')).toBe('Setup');
  expect(items()[2].title).toBe('Setup');
});

test('ambiguous parents use ancestor paths and repeated siblings or root titles use occurrence numbers', () => {
  setup(`
    <h1>Alpha</h1><h2>Shared</h2><h4>Configuration</h4><h4>Configuration</h4>
    <h1>Beta</h1><h3>Shared</h3><h6>configuration</h6>
    <h1>Configuration</h1><h1>Configuration</h1>
  `);
  rail().click();
  press('/');
  filter('configuration');
  expect(visibleItems().map(item => item.querySelector('.outliner-toc-context').textContent)).toEqual([
    'Alpha › Shared · 1 of 2', 'Alpha › Shared · 2 of 2', 'Beta › Shared', 'Top level · 1 of 2', 'Top level · 2 of 2'
  ]);
});

test('selecting a duplicate result reveals its own folded branch and restores its normal label', () => {
  setup('<h1 id="linux">Linux</h1><h2 id="first">Setup</h2><p>Linux setup</p><h1 id="windows">Windows</h1><h2 id="second">Setup</h2><p>Windows setup</p>');
  window.markdownOutliner.collapseAll();
  sidebarButton().click();
  press('/');
  filter('setup');
  press('ArrowDown');
  press('ArrowDown');
  expect(document.activeElement.getAttribute('aria-label')).toBe('Setup, Windows');
  document.activeElement.click();
  expect(document.getElementById('second').closest('.outliner-hidden')).toBeNull();
  expect(document.getElementById('windows').classList.contains('collapsed')).toBe(false);
  expect(document.getElementById('linux').classList.contains('collapsed')).toBe(true);
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 516, behavior: 'smooth' });
  expect(document.activeElement).toBe(items()[3]);
  expect(document.activeElement.getAttribute('aria-label')).toBe('Setup');
  expect(document.querySelector('.outliner-toc-context')).toBeNull();
  expect(document.querySelector('.outliner-toc-match')).toBeNull();
});

test('editing parents and removing duplicate headings refreshes context without losing the query or focus', async () => {
  setup('<h1 id="linux">Linux</h1><h2 id="first">Setup</h2><h1>Windows</h1><h2 id="second">Setup</h2>');
  rail().click();
  press('/');
  filter('setup');
  document.getElementById('linux').lastChild.textContent = 'Unix';
  await flushUpdates();
  expect(visibleItems()[0].getAttribute('aria-label')).toBe('Setup, Unix');
  expect(document.activeElement).toBe(searchInput());
  document.getElementById('second').remove();
  await flushUpdates();
  expect(visibleItems()).toHaveLength(1);
  expect(visibleItems()[0].getAttribute('aria-label')).toBe('Setup');
  expect(visibleItems()[0].querySelector('.outliner-toc-context')).toBeNull();
  expect(visibleItems()[0].querySelector('mark').textContent).toBe('Setup');
  expect(searchInput().value).toBe('setup');
  expect(document.activeElement).toBe(searchInput());
});
