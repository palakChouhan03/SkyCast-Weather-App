import { debounce, escapeHTML } from "./utils.js";

/**
 * Accessible autocomplete search box (ARIA combobox pattern).
 * - Debounced API calls while typing
 * - Cancels outdated requests with AbortController
 * - Keyboard navigation: ↑ ↓ Enter Esc
 */
export class SearchBox {
  constructor({ form, input, list, fetchSuggestions, onSelect, onError, delay = 300 }) {
    Object.assign(this, { form, input, list, fetchSuggestions, onSelect, onError });
    this.items = [];
    this.activeIndex = -1;
    this.isOpen = false;
    this.controller = null;
    this.debouncedSuggest = debounce((q) => this.suggest(q), delay);
    this.bindEvents();
  }

  bindEvents() {
    this.input.addEventListener("input", () => {
      const query = this.input.value.trim();
      if (query.length < 2) {
        this.debouncedSuggest.cancel();
        this.controller?.abort();
        this.close();
        return;
      }
      this.debouncedSuggest(query);
    });

    this.input.addEventListener("keydown", (e) => this.handleKeydown(e));
    this.input.addEventListener("blur", () => this.close());

    // mousedown + preventDefault keeps focus in the input while clicking an option
    this.list.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const option = e.target.closest("[data-index]");
      if (option) this.select(Number(option.dataset.index));
    });

    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.submit();
    });
  }

  async suggest(query) {
    this.controller?.abort();
    this.controller = new AbortController();
    try {
      this.items = await this.fetchSuggestions(query, this.controller.signal);
      this.activeIndex = -1;
      this.render(query);
    } catch (err) {
      if (err.name !== "AbortError") this.onError(err);
    }
  }

  async submit() {
    const query = this.input.value.trim();
    if (!query) return;
    if (this.isOpen && this.items[this.activeIndex]) {
      this.select(this.activeIndex);
      return;
    }
    this.debouncedSuggest.cancel();
    this.controller?.abort();
    try {
      const results = await this.fetchSuggestions(query);
      if (!results.length) throw new Error(`No city found for “${query}”.`);
      this.items = results;
      this.select(0);
    } catch (err) {
      if (err.name !== "AbortError") this.onError(err);
    }
  }

  select(index) {
    const place = this.items[index];
    if (!place) return;
    this.input.value = "";
    this.close();
    this.input.blur();
    this.onSelect(place);
  }

  handleKeydown(e) {
    if (e.key === "Escape") {
      this.close();
      return;
    }
    if (!this.isOpen || !this.items.length) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      this.activeIndex = (this.activeIndex + step + this.items.length) % this.items.length;
      this.render(this.input.value.trim());
    }
  }

  highlight(name, query) {
    if (!name.toLowerCase().startsWith(query.toLowerCase())) return escapeHTML(name);
    return `<mark>${escapeHTML(name.slice(0, query.length))}</mark>${escapeHTML(name.slice(query.length))}`;
  }

  render(query) {
    if (!this.items.length) {
      this.list.innerHTML = `<li class="suggestion suggestion--empty" role="option" aria-disabled="true">
        No matches for “${escapeHTML(query)}”</li>`;
    } else {
      this.list.innerHTML = this.items.map((p, i) => `
        <li id="suggestion-${i}" class="suggestion${i === this.activeIndex ? " is-active" : ""}"
            role="option" aria-selected="${i === this.activeIndex}" data-index="${i}">
          <span class="suggestion__pin" aria-hidden="true">📍</span>
          <span class="suggestion__name">${this.highlight(p.name, query)}</span>
          <span class="suggestion__meta">${escapeHTML([p.state, p.country].filter(Boolean).join(", "))}</span>
        </li>`).join("");
    }

    if (this.activeIndex >= 0) {
      this.input.setAttribute("aria-activedescendant", `suggestion-${this.activeIndex}`);
    } else {
      this.input.removeAttribute("aria-activedescendant");
    }
    this.open();
  }

  open() {
    this.list.hidden = false;
    this.isOpen = true;
    this.input.setAttribute("aria-expanded", "true");
  }

  close() {
    this.list.hidden = true;
    this.isOpen = false;
    this.activeIndex = -1;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
  }
}
