/**
 * Markdown Outliner Tests
 * Simple, lightweight tests focused on user-facing behavior and regression protection
 */

const fs = require('fs');
const path = require('path');

// Read the outliner script
const scriptPath = path.join(__dirname, '../media/outliner.js');
const scriptContent = fs.readFileSync(scriptPath, 'utf8');
const stylesheetContent = fs.readFileSync(path.join(__dirname, '../media/outliner.css'), 'utf8');

// Shared mock storage that persists across test document setups
const mockStorage = {};

// Helper to create test HTML and initialize outliner
function setupTestDocument(html, clearStorage = true) {
  // Reset document
  document.body.innerHTML = html;
  document.head.innerHTML = '';
  const style = document.createElement('style');
  style.textContent = stylesheetContent;
  document.head.appendChild(style);

  // Clear previous outliner instance and script
  if (window.markdownOutliner) {
    delete window.markdownOutliner;
  }

  // Remove any existing outliner scripts
  document.querySelectorAll('script').forEach(s => s.remove());

  // Enable test mode to prevent auto-initialization
  window.MARKDOWN_OUTLINER_TEST_MODE = true;

  // Optionally clear storage
  if (clearStorage) {
    Object.keys(mockStorage).forEach(k => delete mockStorage[k]);
  }

  // Mock localStorage (reuse same storage object)
  Object.defineProperty(window, 'localStorage', {
    value: {
      getItem: (key) => mockStorage[key] || null,
      setItem: (key, value) => { mockStorage[key] = value.toString(); },
      clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); },
      removeItem: (key) => { delete mockStorage[key]; }
    },
    writable: true,
    configurable: true
  });

  // Execute script
  const script = document.createElement('script');
  script.textContent = scriptContent;
  document.head.appendChild(script);

  // Manually initialize
  window.markdownOutliner.refresh();
}

// Helper to simulate user clicking an element
function click(element) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  element.dispatchEvent(event);
}

// Helper to get toggle button for a heading
function getHeadingToggle(heading) {
  return heading.querySelector('.outliner-toggle');
}

// Helper to get toggle button for a list item
function getListToggle(listItem) {
  return listItem.querySelector(':scope > .outliner-list-gutter > .outliner-list-toggle');
}

// Helper to check if element is hidden
function isHidden(element) {
  return element.classList.contains('outliner-hidden');
}

// Helper to check if element is collapsed
function isCollapsed(element) {
  return element.classList.contains('collapsed');
}

describe('Markdown Outliner - Core User Behaviors', () => {
  test('heading toggle - click to collapse, click again to expand', () => {
    setupTestDocument(`
      <h1>Title</h1>
      <p id="content">Content paragraph</p>
      <h2>Next section</h2>
    `);

    const h1 = document.querySelector('h1');
    const content = document.getElementById('content');
    const toggle = getHeadingToggle(h1);

    expect(toggle).toBeTruthy();
    expect(isHidden(content)).toBe(false);

    // Click to collapse
    click(toggle);
    expect(isCollapsed(h1)).toBe(true);
    expect(isHidden(content)).toBe(true);
    expect(toggle.textContent).toBe('▶');

    // Click to expand
    click(toggle);
    expect(isCollapsed(h1)).toBe(false);
    expect(isHidden(content)).toBe(false);
    expect(toggle.textContent).toBe('▼');
  });

  test('list item toggle - click to collapse nested list', () => {
    setupTestDocument(`
      <ul>
        <li id="parent">Parent
          <ul id="nested">
            <li>Child 1</li>
            <li>Child 2</li>
          </ul>
        </li>
      </ul>
    `);

    const parentLi = document.getElementById('parent');
    const nestedList = document.getElementById('nested');
    const toggle = getListToggle(parentLi);

    expect(toggle).toBeTruthy();
    expect(isHidden(nestedList)).toBe(false);

    // Click to collapse
    click(toggle);
    expect(isCollapsed(parentLi)).toBe(true);
    expect(isHidden(nestedList)).toBe(true);

    // Click to expand
    click(toggle);
    expect(isCollapsed(parentLi)).toBe(false);
    expect(isHidden(nestedList)).toBe(false);
  });

  test('collapse state persists across page reload', () => {
    setupTestDocument(`
      <h1>Title</h1>
      <p id="content">Content</p>
    `);

    const h1 = document.querySelector('h1');
    const toggle = getHeadingToggle(h1);

    // Collapse and verify state is saved
    click(toggle);
    expect(isCollapsed(h1)).toBe(true);

    // Simulate reload by re-initializing with same HTML (don't clear storage)
    setupTestDocument(`
      <h1>Title</h1>
      <p id="content">Content</p>
    `, false);

    const h1After = document.querySelector('h1');
    const contentAfter = document.getElementById('content');

    expect(isCollapsed(h1After)).toBe(true);
    expect(isHidden(contentAfter)).toBe(true);
  });

  test('expand all makes everything visible', () => {
    setupTestDocument(`
      <h1>H1</h1>
      <p id="p1">Content 1</p>
      <h2>H2</h2>
      <p id="p2">Content 2</p>
    `);

    const h1 = document.querySelector('h1');
    const h2 = document.querySelector('h2');
    const toggle1 = getHeadingToggle(h1);
    const toggle2 = getHeadingToggle(h2);

    // Collapse both
    click(toggle1);
    click(toggle2);
    expect(isCollapsed(h1)).toBe(true);
    expect(isCollapsed(h2)).toBe(true);

    // Expand all
    window.markdownOutliner.expandAll();

    expect(isCollapsed(h1)).toBe(false);
    expect(isCollapsed(h2)).toBe(false);
    expect(isHidden(document.getElementById('p1'))).toBe(false);
    expect(isHidden(document.getElementById('p2'))).toBe(false);
  });

  test('collapse all hides everything', () => {
    setupTestDocument(`
      <h1>H1</h1>
      <p id="p1">Content 1</p>
      <h2>H2</h2>
      <p id="p2">Content 2</p>
    `);

    // All should be expanded initially
    const p1 = document.getElementById('p1');
    const p2 = document.getElementById('p2');
    expect(isHidden(p1)).toBe(false);
    expect(isHidden(p2)).toBe(false);

    // Collapse all
    window.markdownOutliner.collapseAll();

    const h1 = document.querySelector('h1');
    const h2 = document.querySelector('h2');
    expect(isCollapsed(h1)).toBe(true);
    expect(isCollapsed(h2)).toBe(true);
    expect(isHidden(p1)).toBe(true);
    expect(isHidden(p2)).toBe(true);
  });

  test('nested headings collapse with parent', () => {
    setupTestDocument(`
      <h1>Parent</h1>
      <p id="p1">Parent content</p>
      <h2 id="child">Child</h2>
      <p id="p2">Child content</p>
      <h1>Next section</h1>
    `);

    const parent = document.querySelector('h1');
    const toggle = getHeadingToggle(parent);

    // Collapse parent
    click(toggle);

    const childHeading = document.getElementById('child');
    const p1 = document.getElementById('p1');
    const p2 = document.getElementById('p2');

    expect(isCollapsed(parent)).toBe(true);
    expect(isHidden(childHeading)).toBe(true);
    expect(isHidden(p1)).toBe(true);
    expect(isHidden(p2)).toBe(true);
  });
});

describe('Markdown Outliner - Regression Protection', () => {
  test.each([1, 2, 3, 4, 5, 6])('H%s controls fold only their section and stay visible while collapsed', (level) => {
    const html = `
      <h${level} id="heading">Heading <em id="label">label</em></h${level}>
      <p id="content">Section content</p>
      <h${level} id="next">Next section</h${level}>
      <p id="following">Following content</p>
    `;
    setupTestDocument(html);
    const heading = document.getElementById('heading');
    const toggle = getHeadingToggle(heading);
    expect(toggle.tabIndex).toBe(0);
    expect(getComputedStyle(toggle).opacity).toBe('0');

    click(heading);
    click(document.getElementById('label'));
    expect(isHidden(document.getElementById('content'))).toBe(false);

    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(isHidden(document.getElementById('content'))).toBe(true);
    expect(isHidden(document.getElementById('next'))).toBe(false);
    expect(isHidden(document.getElementById('following'))).toBe(false);
    expect(getComputedStyle(toggle).opacity).toBe('1');

    setupTestDocument(html, false);
    const restored = document.getElementById('heading');
    const restoredToggle = getHeadingToggle(restored);
    expect(isCollapsed(restored)).toBe(true);
    expect(getComputedStyle(restoredToggle).opacity).toBe('1');
    restoredToggle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(isHidden(document.getElementById('content'))).toBe(false);
    expect(getComputedStyle(restoredToggle).opacity).toBe('0');

    window.markdownOutliner.refresh();
    expect(restored.querySelectorAll('.outliner-toggle')).toHaveLength(1);
  });

  test.each([
    ['paragraph', '<p id="label">Parent item</p>'],
    ['heading', '<h2 id="label">Parent item</h2>'],
    ['blockquote', '<blockquote><p id="label"><strong>Sol:</strong> Shift wind-down times earlier.</p></blockquote>'],
    ['nested blockquote', '<blockquote><blockquote><p id="label">Parent item</p></blockquote></blockquote>'],
  ])('list toggle stays outside the parent content in a %s', (_type, labelHtml) => {
    setupTestDocument(`
      <ul>
        <li id="parent">
          ${labelHtml}
          <ul id="nested"><li>Child item</li></ul>
        </li>
      </ul>
    `);

    const parent = document.getElementById('parent');
    const label = document.getElementById('label');
    const nested = document.getElementById('nested');
    const toggle = getListToggle(parent);

    expect(toggle.closest('li')).toBe(parent);
    expect(label.contains(toggle)).toBe(false);
    expect(getComputedStyle(toggle).opacity).toBe('0');

    click(label);
    expect(isHidden(nested)).toBe(false);

    click(toggle);
    expect(isHidden(nested)).toBe(true);
    expect(isHidden(label)).toBe(false);
    expect(getComputedStyle(toggle).opacity).toBe('1');

    click(toggle);
    expect(isHidden(nested)).toBe(false);
    expect(getComputedStyle(toggle).opacity).toBe('0');

    window.markdownOutliner.refresh();
    expect(parent.querySelectorAll('.outliner-list-toggle')).toHaveLength(1);
  });

  test.each(['ul', 'ol'])('collapsed %s image items have compact labels and reopen independently', (tag) => {
    setupTestDocument(`<${tag}>
      <li><p>First example</p><p><img src="first.png" alt="First chart"></p><ul><li>Detail</li></ul></li>
      <li><p>Second example</p><p><img src="second.png" alt="Second chart"></p></li>
    </${tag}>`);
    const [first, second] = document.querySelectorAll('body > ul > li, body > ol > li');
    const labelMargin = item => getComputedStyle(item.querySelector('p')).marginBlock;
    const expandedMargin = labelMargin(first);

    for (const item of [first, second]) {
      click(getListToggle(item));
      expect(labelMargin(item)).toBe('0');
      expect(isHidden(item.querySelector('img').parentElement)).toBe(true);
    }
    expect(isHidden(first.querySelector('ul'))).toBe(true);

    click(getListToggle(second));
    expect(getComputedStyle(second.querySelector('p')).marginBlockStart).toBe('0');
    expect(isHidden(second.querySelector('img').parentElement)).toBe(false);
    expect(isHidden(first.querySelector('img').parentElement)).toBe(true);
    click(getListToggle(second));

    click(getListToggle(first));
    expect(labelMargin(first)).toBe(expandedMargin);
    expect(isHidden(first.querySelector('img').parentElement)).toBe(false);
    expect(isHidden(first.querySelector('ul'))).toBe(false);
    expect(labelMargin(second)).toBe('0');
    expect(isHidden(second.querySelector('img').parentElement)).toBe(true);
  });

  test('list toggle stays with leading text when a blockquote follows it', () => {
    setupTestDocument(`
      <ul>
        <li id="parent">Parent item
          <blockquote><p>Supporting quote</p></blockquote>
          <ul><li>Child item</li></ul>
        </li>
      </ul>
    `);

    const parent = document.getElementById('parent');
    expect(getListToggle(parent).closest('li')).toBe(parent);
    expect(parent.querySelector('blockquote').querySelector('.outliner-toggle')).toBeNull();
  });

  test.each(['ul', 'ol'].flatMap(listTag => [
    ['paragraph', '<p id="content">Supporting paragraph</p>'],
    ['table', '<table id="content"><tbody><tr><td>Table cell</td></tr></tbody></table>'],
    ['quote', '<blockquote id="content"><p>Supporting quote</p></blockquote>'],
    ['code', '<pre id="content"><code>const answer = 42;</code></pre>'],
  ].map(([type, content]) => [listTag, type, content])))('%s item folds its %s without a nested list', (listTag, _type, content) => {
    const html = `<${listTag}><li id="parent"><p id="label">Parent item</p>${content}</li></${listTag}>`;
    setupTestDocument(html);
    const parent = document.getElementById('parent');
    const toggle = getListToggle(parent);
    expect(toggle).toBeTruthy();

    click(toggle);
    expect(isHidden(document.getElementById('content'))).toBe(true);
    expect(isHidden(document.getElementById('label'))).toBe(false);

    setupTestDocument(html, false);
    const restored = document.getElementById('parent');
    expect(isCollapsed(restored)).toBe(true);
    expect(isHidden(document.getElementById('content'))).toBe(true);
    click(getListToggle(restored));
    expect(isHidden(document.getElementById('content'))).toBe(false);

    window.markdownOutliner.refresh();
    expect(restored.querySelectorAll('.outliner-list-toggle')).toHaveLength(1);
  });

  test('folding block content preserves inline formatting in a tight list label', () => {
    setupTestDocument(`
      <ul><li id="parent"><strong id="label">Parent</strong> with <code id="inline">inline code</code>
        <p id="content">Supporting paragraph</p>
      </li></ul>
    `);

    click(getListToggle(document.getElementById('parent')));
    expect(isHidden(document.getElementById('content'))).toBe(true);
    expect(isHidden(document.getElementById('label'))).toBe(false);
    expect(isHidden(document.getElementById('inline'))).toBe(false);
  });

  test('mixed blocks fold together while nested items retain their independent state', () => {
    const html = `
      <ul><li id="parent"><p>Parent item</p>
        <p id="paragraph">Supporting paragraph</p>
        <table id="table"><tbody><tr><td>Table cell</td></tr></tbody></table>
        <blockquote id="quote"><p>Supporting quote</p></blockquote>
        <pre id="code"><code>const answer = 42;</code></pre>
        <ol id="children">
          <li id="child"><p>Child item</p>
            <blockquote id="child-quote"><p>Child quote</p></blockquote>
            <ul id="grandchildren"><li id="grandchild">Grandchild
              <p id="deep-paragraph">Deep paragraph</p>
            </li></ul>
          </li>
          <li id="sibling">Sibling<p id="sibling-paragraph">Sibling paragraph</p></li>
        </ol>
      </li></ul>
    `;
    setupTestDocument(html);
    click(getListToggle(document.getElementById('grandchild')));
    click(getListToggle(document.getElementById('child')));
    expect(isHidden(document.getElementById('child-quote'))).toBe(true);
    expect(isHidden(document.getElementById('grandchildren'))).toBe(true);
    expect(isHidden(document.getElementById('sibling-paragraph'))).toBe(false);

    click(getListToggle(document.getElementById('parent')));
    const parentContent = ['paragraph', 'table', 'quote', 'code', 'children'];
    parentContent.forEach(id => expect(isHidden(document.getElementById(id))).toBe(true));

    setupTestDocument(html, false);
    parentContent.forEach(id => expect(isHidden(document.getElementById(id))).toBe(true));
    click(getListToggle(document.getElementById('parent')));
    parentContent.forEach(id => expect(isHidden(document.getElementById(id))).toBe(false));
    expect(isCollapsed(document.getElementById('child'))).toBe(true);
    expect(isHidden(document.getElementById('child-quote'))).toBe(true);
    expect(isHidden(document.getElementById('grandchildren'))).toBe(true);

    click(getListToggle(document.getElementById('child')));
    expect(isHidden(document.getElementById('child-quote'))).toBe(false);
    expect(isHidden(document.getElementById('grandchildren'))).toBe(false);
    expect(isHidden(document.getElementById('deep-paragraph'))).toBe(true);

    window.markdownOutliner.expandAll();
    expect(isHidden(document.getElementById('deep-paragraph'))).toBe(false);
    window.markdownOutliner.collapseAll();
    expect(isHidden(document.getElementById('sibling-paragraph'))).toBe(true);
  });

  test.each([
    ['code block', '<pre><code><div>let x = 42;\nsecond line</div></code></pre>'],
    ['quoted code block', '<blockquote><pre><code><div>let x = 42;\nsecond line</div></code></pre></blockquote>'],
  ])('list toggle sits beside a %s without changing its code', (_type, codeHtml) => {
    setupTestDocument(`
      <ul>
        <li id="parent">
          ${codeHtml}
          <ul id="nested"><li>Child item</li></ul>
        </li>
      </ul>
    `);

    const parent = document.getElementById('parent');
    const codeBlock = parent.querySelector('pre');
    const code = codeBlock.querySelector('code');
    const nested = document.getElementById('nested');
    const toggle = getListToggle(parent);

    expect(toggle.closest('li')).toBe(parent);
    expect(codeBlock.contains(toggle)).toBe(false);
    expect(codeBlock.textContent).toBe('let x = 42;\nsecond line');

    click(toggle);
    expect(isHidden(nested)).toBe(true);
    expect(isHidden(codeBlock)).toBe(false);
    click(toggle);
    expect(isHidden(nested)).toBe(false);

    window.markdownOutliner.refresh();
    expect(parent.querySelectorAll('.outliner-list-toggle')).toHaveLength(1);
    expect(parent.querySelector('code')).toBe(code);
  });

  test.each(['ul', 'ol'])('only the toggle folds a %s item, and its collapsed state persists', (listTag) => {
    const html = `
      <${listTag}>
        <li id="parent"><span id="label">Parent item</span>
          <ul id="nested"><li>Child item</li></ul>
        </li>
      </${listTag}>
    `;
    setupTestDocument(html);
    const parent = document.getElementById('parent');
    const toggle = getListToggle(parent);

    click(parent);
    click(document.getElementById('label'));
    click(toggle.parentElement);
    expect(isCollapsed(parent)).toBe(false);

    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(isHidden(document.getElementById('nested'))).toBe(true);
    expect(getComputedStyle(toggle).opacity).toBe('1');

    setupTestDocument(html, false);
    const restored = document.getElementById('parent');
    expect(isCollapsed(restored)).toBe(true);
    expect(getComputedStyle(getListToggle(restored)).opacity).toBe('1');

    click(getListToggle(restored));
    expect(isHidden(document.getElementById('nested'))).toBe(false);
  });

  test.each([
    ['ul', 'ol'],
    ['ol', 'ul'],
  ])('a separate %s followed by %s keeps compact spacing and independent folding', (firstTag, nextTag) => {
    setupTestDocument(`
      <${firstTag} id="first-list">
        <li>First item</li>
        <li>Second item</li>
        <li id="parent">Parent item
          <${nextTag} id="nested"><li>Nested item</li><li>Another nested item</li></${nextTag}>
        </li>
      </${firstTag}>
      <${nextTag} id="next-list"><li>First separate item</li><li>Second separate item</li></${nextTag}>
    `);

    const first = document.getElementById('first-list');
    const next = document.getElementById('next-list');
    const nested = document.getElementById('nested');
    const nextPadding = getComputedStyle(next).paddingInlineStart;

    expect(nextPadding).toBe('4px');
    expect(getComputedStyle(first).paddingInlineStart).toBe(nextPadding);
    expect(nextPadding).toBe(getComputedStyle(nested).paddingInlineStart);
    expect(next.previousElementSibling).toBe(first);
    expect(next.closest('li')).toBeNull();
    expect(next.querySelector('.outliner-toggle')).toBeNull();

    click(getListToggle(document.getElementById('parent')));
    expect(isHidden(nested)).toBe(true);
    expect(isHidden(next)).toBe(false);

    window.markdownOutliner.refresh();
    expect(getComputedStyle(next).paddingInlineStart).toBe(nextPadding);
    expect(getComputedStyle(first).paddingInlineStart).toBe(nextPadding);
    expect(isHidden(nested)).toBe(true);
    expect(isHidden(next)).toBe(false);

    click(getListToggle(document.getElementById('parent')));
    expect(isHidden(nested)).toBe(false);
    expect(isHidden(next)).toBe(false);
  });

  test('each item reserves its own marker space across 9 and 10', () => {
    setupTestDocument(`
      <ul id="bullets"><li id="bullet">Parent bullet
        <ul><li>Bullet child</li></ul>
      </li></ul>
      <ol id="numbers" start="9">
        <li id="nine">Ninth item<ul><li>Ninth child</li></ul></li>
        <li id="ten">Tenth item<ul><li id="child">Tenth child
          <ul><li>Grandchild</li></ul>
        </li></ul></li>
      </ol>
    `);
    const bullet = document.getElementById('bullet');
    const nine = document.getElementById('nine');
    const ten = document.getElementById('ten');
    const child = document.getElementById('child');
    const markerWidth = item => getComputedStyle(item).getPropertyValue('--outliner-item-marker-width');
    const bullets = document.getElementById('bullets');
    const numbers = document.getElementById('numbers');

    expect(getComputedStyle(bullets).paddingInlineStart).toBe('4px');
    expect(getComputedStyle(numbers).paddingInlineStart).toBe('4px');
    expect(markerWidth(bullet)).toBe('2ch');
    expect(markerWidth(nine)).toBe('2ch');
    expect(markerWidth(ten)).toBe('3ch');
    expect(markerWidth(child)).toBe('2ch');

    click(getListToggle(nine));
    window.markdownOutliner.refresh();
    expect(isHidden(nine.querySelector('ul'))).toBe(true);
    expect(isHidden(ten)).toBe(false);
    expect(markerWidth(nine)).toBe('2ch');
    expect(getComputedStyle(numbers).paddingInlineStart).toBe('4px');
  });

  test('adding a wider number changes only that item, including across separate lists', () => {
    setupTestDocument(`
      <ul id="bullets"><li id="parent">Parent bullet
        <ul id="nested"><li>Nested bullet</li></ul>
      </li></ul>
      <ol id="numbers" start="98"><li>Step 98</li><li>Step 99</li></ol>
      <h2>Separate section</h2>
      <ol id="separate" start="100000"><li>Separate list</li></ol>
    `);
    const bullets = document.getElementById('bullets');
    const numbers = document.getElementById('numbers');
    const nested = document.getElementById('nested');
    const markerWidth = item => getComputedStyle(item).getPropertyValue('--outliner-item-marker-width');
    const bullet = document.getElementById('parent');
    const first = numbers.firstElementChild;
    const separate = document.getElementById('separate');

    expect(markerWidth(bullet)).toBe('2ch');
    expect(markerWidth(first)).toBe('3ch');
    expect(markerWidth(nested.firstElementChild)).toBe('2ch');
    expect(markerWidth(separate.firstElementChild)).toBe('7ch');
    [bullets, numbers, nested, separate].forEach(list => {
      expect(getComputedStyle(list).paddingInlineStart).toBe('4px');
    });

    numbers.insertAdjacentHTML('beforeend', '<li>Step 100</li>');
    window.markdownOutliner.refresh();
    expect(markerWidth(bullet)).toBe('2ch');
    expect(markerWidth(first)).toBe('3ch');
    expect(markerWidth(numbers.lastElementChild)).toBe('4ch');
    expect(numbers.firstElementChild).toBe(first);

    click(getListToggle(document.getElementById('parent')));
    window.markdownOutliner.refresh();
    expect(isHidden(nested)).toBe(true);
    expect(isHidden(numbers)).toBe(false);
    expect(markerWidth(bullet)).toBe('2ch');
    expect(markerWidth(first)).toBe('3ch');
    expect(markerWidth(numbers.lastElementChild)).toBe('4ch');

    numbers.lastElementChild.remove();
    window.markdownOutliner.refresh();
    expect(markerWidth(bullet)).toBe('2ch');
    expect(markerWidth(first)).toBe('3ch');
    [bullets, numbers, nested, separate].forEach(list => {
      expect(getComputedStyle(list).paddingInlineStart).toBe('4px');
    });
    expect(isHidden(nested)).toBe(true);
  });

  test('numbered list markers retain their start, reversed order, and explicit values', () => {
    setupTestDocument(`
      <ol id="numbers" start="100" reversed>
        <li id="first">First<ul><li>Child</li></ul></li>
        <li id="second" value="20">Second<ul><li>Child</li></ul></li>
        <li>Last</li>
      </ol>
    `);
    const list = document.getElementById('numbers');
    expect(list.start).toBe(100);
    expect(list.reversed).toBe(true);
    expect(document.getElementById('second').value).toBe(20);
    expect(Array.from(list.children).map(item => item.tagName)).toEqual(['LI', 'LI', 'LI']);
    const itemWidths = () => Array.from(list.children).map(item =>
      getComputedStyle(item).getPropertyValue('--outliner-item-marker-width'));
    expect(itemWidths()).toEqual(['4ch', '3ch', '3ch']);

    document.getElementById('second').value = -100;
    window.markdownOutliner.refresh();
    expect(itemWidths()).toEqual(['4ch', '5ch', '5ch']);
  });

  test('empty document does not crash', () => {
    expect(() => setupTestDocument('')).not.toThrow();
  });

  test('heading with no content gets no toggle button', () => {
    setupTestDocument(`
      <h1>Empty Heading</h1>
      <h1>Next Section</h1>
    `);

    const h1 = document.querySelector('h1');
    const h1Toggle = getHeadingToggle(h1);

    // h1 has no content at all (immediately followed by same-level heading)
    expect(h1Toggle).toBeFalsy();
  });

  test('corrupted localStorage does not crash', () => {
    // Set up corrupted data before initialization
    document.body.innerHTML = '<h1>Title</h1><p>Content</p>';
    document.head.innerHTML = '';

    window.MARKDOWN_OUTLINER_TEST_MODE = true;

    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: () => '{invalid json',
        setItem: () => {},
        clear: () => {},
        removeItem: () => {}
      },
      writable: true,
      configurable: true
    });

    const script = document.createElement('script');
    script.textContent = scriptContent;

    // Suppress expected console.error from corrupted JSON
    const originalError = console.error;
    console.error = jest.fn();

    expect(() => {
      document.head.appendChild(script);
      window.markdownOutliner.refresh();
    }).not.toThrow();

    // Restore console.error
    console.error = originalError;

    const h1 = document.querySelector('h1');
    const toggle = getHeadingToggle(h1);
    expect(toggle).toBeTruthy();
  });

  test('headings inside list items are not double-processed', () => {
    setupTestDocument(`
      <ul>
        <li>
          <h2 id="heading-in-list">Heading in list</h2>
          <p>Content</p>
        </li>
      </ul>
    `);

    const heading = document.getElementById('heading-in-list');
    const headingToggle = getHeadingToggle(heading);

    // Heading should not get its own toggle (handled by list item)
    expect(headingToggle).toBeFalsy();
  });

  test('list item without nested content gets no toggle', () => {
    setupTestDocument(`
      <ul>
        <li id="simple">Just text</li>
      </ul>
    `);

    const li = document.getElementById('simple');
    const toggle = getListToggle(li);

    expect(toggle).toBeFalsy();
  });

  test('deeply nested structure does not crash', () => {
    expect(() => {
      setupTestDocument(`
        <h1>L1</h1>
        <h2>L2</h2>
        <h3>L3</h3>
        <h4>L4</h4>
        <h5>L5</h5>
        <h6>L6</h6>
        <p>Deep content</p>
      `);
    }).not.toThrow();
  });
});
