import { translate } from './language.js';

// Texts written by users are inside an element with this attribute and are never translated.
const SKIPPED = '[translate="no"]';
const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];

// The English text and the text on the page for every text node and attribute.
const textRecords = new WeakMap();
const attributeRecords = new WeakMap();

// A text that differs from the last one on the page is new English text from the page's code.
function getUpdate(record, current) {
  const source = record && record.shown === current ? record.source : current;
  return { source, shown: translate(source) };
}

function localizeText(node) {
  const parent = node.parentElement;
  if (!parent || parent.closest(SKIPPED)) {
    return;
  }
  const record = getUpdate(textRecords.get(node), node.data);
  textRecords.set(node, record);
  // Without a value, the translated text would become the value of the option.
  if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) {
    parent.value = record.source.trim();
  }
  if (node.data !== record.shown) {
    node.data = record.shown;
  }
}

function localizeAttribute(element, name) {
  const current = element.getAttribute(name);
  if (!current || element.closest(SKIPPED)) {
    return;
  }
  const records = attributeRecords.get(element) ?? {};
  records[name] = getUpdate(records[name], current);
  attributeRecords.set(element, records);
  if (current !== records[name].shown) {
    element.setAttribute(name, records[name].shown);
  }
}

function localizeTree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    localizeText(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) {
    return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    localizeText(walker.currentNode);
  }
  const selector = ATTRIBUTES.map((name) => `[${name}]`).join(',');
  [root, ...root.querySelectorAll(selector)].forEach((element) => {
    ATTRIBUTES.forEach((name) => localizeAttribute(element, name));
  });
}

function localizePage() {
  localizeTree(document.querySelector('title'));
  localizeTree(document.body);
}

function handleChanges(changes) {
  changes.forEach(({ type, target, addedNodes, attributeName }) => {
    if (type === 'childList') {
      addedNodes.forEach(localizeTree);
    } else if (type === 'characterData') {
      localizeText(target);
    } else {
      localizeAttribute(target, attributeName);
    }
  });
}

// Shows the page in the chosen language, including everything that is added to it later.
export function startLocalizing() {
  localizePage();
  const observer = new MutationObserver(handleChanges);
  const options = { childList: true, characterData: true, subtree: true };
  observer.observe(document.querySelector('title'), options);
  observer.observe(document.body, { ...options, attributes: true, attributeFilter: ATTRIBUTES });
  document.addEventListener('languagechange', localizePage);
}
