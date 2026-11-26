"use strict";

// This code is serialized into the app's preload. Keep both functions self-contained.
function createCommandMenuLookup(catalog) {
  const key = value => (value || "").trim().replace(/\s+/g, " ").toLowerCase();
  const commands = new Map();
  for (const [slug, entry] of Object.entries(catalog.builtins)) {
    commands.set(key(slug), entry);
    commands.set(key(entry.label), entry);
  }
  const providers = new Map();
  for (const group of catalog.plugins) {
    const skills = new Map(Object.entries(group.skills));
    for (const name of group.providers) providers.set(key(name), skills);
  }
  return (name, description, provider) => {
    const slug = key(name);
    const summary = key(description);
    if (!summary) return null;
    if (key(provider)) return providers.get(key(provider))?.get(slug) || null;
    const command = commands.get(slug);
    if (command && summary.startsWith(command.prefix)) return [command.label, command.description];
    return null;
  };
}

function createCommandMenuView(lookup) {
  const menuSelector = '[data-mention-menu][role="listbox"]';
  const optionSelector = '[role="option"]';
  const field = name => '[data-testid="menu-option-' + name + '"]';
  const privateRegion = '[data-message-id],[data-turn-id],[contenteditable="true"],article,pre,code,[data-ag-localization-skip]';
  const attr = "data-ag-public-command-ru";
  const accessible = new WeakMap();
  let style;

  function display(element, value) {
    if (!element) return;
    if (!value) {
      if (element.hasAttribute(attr)) element.removeAttribute(attr);
    } else if (element.getAttribute(attr) !== value) {
      element.setAttribute(attr, value);
    }
  }

  function render(row) {
    if (row.closest(privateRegion)) return;
    const label = row.querySelector(field("label"));
    const summary = row.querySelector(field("description"));
    const provider = row.querySelector(field("trailing-label"))?.textContent.trim() || "";
    const translation = lookup(label?.textContent, summary?.textContent, provider);
    if (translation && !style?.isConnected) {
      style = document.createElement("style");
      const selector = menuSelector + " [" + attr + "]";
      style.textContent = selector + "{font-size:0!important}" + selector + ">*{display:none!important}" +
        selector + "::after{content:attr(" + attr + ");font-size:var(--text-sm,.875rem)}";
      (document.head || document.documentElement).appendChild(style);
    }
    display(label, translation?.[0]);
    display(summary, translation?.[1]);
    const previous = accessible.get(row);
    const current = row.getAttribute("aria-label");
    if (translation) {
      const next = [...translation, provider].filter(Boolean).join(". ");
      const original = previous && current === previous.applied ? previous.original : current;
      accessible.set(row, {original, applied: next});
      if (current !== next) row.setAttribute("aria-label", next);
    } else if (previous) {
      if (current === previous.applied) {
        if (previous.original === null) row.removeAttribute("aria-label");
        else row.setAttribute("aria-label", previous.original);
      }
      accessible.delete(row);
    }
  }

  return function refresh(root) {
    const element = root?.nodeType === 1 ? root : root?.parentElement;
    if (!element || element.closest(privateRegion)) return;
    const menu = element.closest(menuSelector);
    if (menu) {
      const row = element.closest(optionSelector);
      if (row && menu.contains(row)) render(row);
      else element.querySelectorAll(optionSelector).forEach(render);
    } else {
      for (const list of element.querySelectorAll(menuSelector)) {
        if (!list.closest(privateRegion)) list.querySelectorAll(optionSelector).forEach(render);
      }
    }
  };
}

module.exports = {createCommandMenuLookup, createCommandMenuView};
