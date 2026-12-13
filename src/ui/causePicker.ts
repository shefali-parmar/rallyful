/**
 * "Your causes": chosen causes as removable chips, plus a search box with a dropdown
 * (ARIA combobox). Typing filters the list; you can also add your own cause.
 */
import { interestFor, MAX_PICKS, suggest } from '../logic/interests';
import { h, nextId } from './dom';

/** Keeps focus in the search box across the app's full rerender after a pick. */
let refocus = false;

export function causePicker(chosen: string[], onChange: (ids: string[]) => void): HTMLElement {
  const listId = nextId('cp-list');
  const input = h('input', {
    type: 'search',
    class: 'cp-input',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': listId,
    'aria-label': 'Search causes or places to add',
    placeholder: chosen.length ? 'Add a cause or place…' : 'Search causes or places, e.g. tenants, Mission',
    autocomplete: 'off',
    maxlength: '40',
  });
  const list = h('ul', { class: 'cp-list', id: listId, role: 'listbox', 'aria-label': 'Causes', hidden: true });
  let options: { id: string; el: HTMLLIElement }[] = [];
  let active = -1;

  const pick = (id: string) => {
    refocus = true;
    onChange([...chosen, id]);
  };
  const remove = (id: string) => onChange(chosen.filter((x) => x !== id));

  function setActive(i: number) {
    active = options.length ? (i + options.length) % options.length : -1;
    options.forEach((o, n) => o.el.setAttribute('aria-selected', String(n === active)));
    const cur = options[active];
    if (cur) {
      input.setAttribute('aria-activedescendant', cur.el.id);
      cur.el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function open() {
    const { options: found, add, full } = suggest(input.value, chosen);
    const rows = found.map((it) => ({
      id: it.id,
      text: it.place ? `📍 ${it.label}` : it.label,
      note: it.place ? 'Place · within ~1 mile' : it.core ? 'Core cause' : '',
    }));
    if (add) rows.push({ id: `custom:${add}`, text: `Add “${add}”`, note: 'Your own cause' });
    options = rows.map((r) => {
      const el = h('li', {
        id: nextId('cp-opt'),
        role: 'option',
        class: `cp-opt${r.id.startsWith('custom:') ? ' cp-add' : ''}`,
        'aria-selected': 'false',
        // mousedown, not click, so the input doesn't lose focus first
        onmousedown: (e: Event) => {
          e.preventDefault();
          pick(r.id);
        },
      }, h('span', {}, r.text), r.note ? h('span', { class: 'cp-note' }, r.note) : null);
      return { id: r.id, el };
    });
    list.replaceChildren(...(options.length ? options.map((o) => o.el) : [h('li', { class: 'cp-empty' }, full ? `You can pick up to ${MAX_PICKS}. Remove one to add another.` : 'No matches. Type at least 2 letters to add your own.')]));
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(input.value.trim() ? 0 : -1);
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }

  input.addEventListener('input', open);
  input.addEventListener('focus', open);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (list.hidden) open();
      else setActive(active + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(active - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const cur = options[active] ?? (options.length === 1 ? options[0] : undefined);
      if (cur) pick(cur.id);
    } else if (e.key === 'Escape') {
      if (!list.hidden) {
        e.preventDefault();
        close();
      }
    } else if (e.key === 'Backspace' && !input.value && chosen.length) {
      refocus = true;
      remove(chosen[chosen.length - 1]);
    }
  });

  const chips = chosen
    .map((id) => interestFor(id))
    .filter((x) => x !== null)
    .map((it) =>
      h('button', {
        type: 'button',
        class: `chip chip-on cp-chip${it.id.startsWith('custom:') ? ' cp-custom' : ''}${it.place ? ' cp-place' : ''}`,
        'aria-label': `Remove ${it.place ? `place ${it.label}` : it.label}`,
        onclick: () => remove(it.id),
      }, it.place ? `📍 ${it.label}` : it.label, h('span', { class: 'cp-x', 'aria-hidden': 'true' }, '×')),
    );

  if (refocus) {
    refocus = false;
    queueMicrotask(() => input.isConnected && input.focus());
  }

  return h('div', { class: 'cp' },
    chips.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Your causes and places' }, ...chips) : null,
    h('div', { class: 'cp-box' }, h('span', { class: 'cp-icon', 'aria-hidden': 'true' }, '🔍'), input, list),
    chosen.length ? h('button', { type: 'button', class: 'cp-clear', onclick: () => onChange([]) }, 'Clear all') : null,
  );
}
