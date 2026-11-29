/** @import { BrowserCatalogItem } from "./filter-browser-items.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import {
  DEFAULT_GROUP_ID,
  formatFileSize,
} from "shadow-claw/utils/workspace-fs";
import { GENRE_TEMPLATES } from "../../shadow-claw-daw-presets/genre-templates.js";
import { INSTRUMENT_PRESETS } from "../../shadow-claw-daw-presets/instrument-presets.js";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { filterBrowserItems } from "./filter-browser-items.js";
import { getFileIcon } from "../../shadow-claw-daw-fs/get-file-icon.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";

/**
 * Library browser Web Component (`<shadow-claw-daw-browser>`) for presets, devices, and files.
 */
export class ShadowClawDawBrowser extends BaseElement {
  /**
   * Initializes browser tab, search query, and conversation file cache.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {string} */
    this._activeTab = "presets";
    /** @type {string} */
    this._searchQuery = "";
    /** @type {string} */
    this._activeConversationId = DEFAULT_GROUP_ID;
    /** @type {any[]} */
    this._conversations = [];
    /** @type {any[]} */
    this._conversationFiles = [];
    /** @type {boolean} */
    this._filesLoaded = false;
  }

  /**
   * Lifecycle hook rendering the initial browser UI.
   *
   * @returns {void}
   */
  connectedCallback() {
    this.render();
  }

  /**
   * Loads workspace files and conversation list for the given conversation group.
   *
   * @param {string} [groupId]
   * @returns {Promise<void>}
   */
  async loadFilesForConversation(groupId = DEFAULT_GROUP_ID) {
    this._activeConversationId = groupId || DEFAULT_GROUP_ID;
    try {
      this._conversations = await scdaw.listConversations();
      this._conversationFiles = await scdaw.listConversationFiles(
        this._activeConversationId,
      );
    } catch (_) {
      this._conversationFiles = [];
    }
    this._filesLoaded = true;
    this.render();
  }

  /**
   * Builds the full list of browser catalog items across files, presets, instruments, and FX.
   *
   * @returns {BrowserCatalogItem[]}
   */
  _getItems() {
    /** @type {BrowserCatalogItem[]} */
    const items = [];

    // Files in active conversation
    if (this._activeTab === "files" || this._activeTab === "all") {
      for (const file of this._conversationFiles) {
        items.push({
          id: `file_${file.name}`,
          name: file.name,
          rawName: file.name,
          type: "files",
          category: file.format,
          size: file.size,
          format: file.format,
          isProject: file.isProject,
          isAudio: file.isAudio,
        });
      }
    }
    // Presets
    for (const [name, data] of Object.entries(INSTRUMENT_PRESETS)) {
      items.push({
        id: `preset_${name}`,
        name: name.replace("-", " ").toUpperCase(),
        rawName: name,
        type: "presets",
        category: "Synth Preset",
        data,
      });
    }
    // Genre Grooves
    for (const name of Object.keys(GENRE_TEMPLATES)) {
      items.push({
        id: `genre_${name}`,
        name: `${name.toUpperCase()} (Groove)`,
        rawName: name,
        type: "presets",
        category: "Genre Template",
      });
    }
    // Instruments
    items.push({
      id: "dev_808",
      name: "808 Sub Bass",
      type: "devices",
      category: "Instrument",
      kind: "808",
    });
    items.push({
      id: "dev_cubed",
      name: "Cubed (TB-303 Acid)",
      type: "devices",
      category: "Instrument",
      kind: "cubed",
    });
    items.push({
      id: "dev_pluck",
      name: "Pluck (Karplus-Strong)",
      type: "devices",
      category: "Instrument",
      kind: "pluck",
    });
    items.push({
      id: "dev_tubular",
      name: "Tubular (DX7 6-Op FM)",
      type: "devices",
      category: "Instrument",
      kind: "tubular",
    });
    items.push({
      id: "dev_neon",
      name: "Neon (CZ-101 PD)",
      type: "devices",
      category: "Instrument",
      kind: "neon",
    });
    items.push({
      id: "dev_noise_pad",
      name: "Noise Pad (Atmospheric)",
      type: "devices",
      category: "Instrument",
      kind: "noise-pad",
    });
    items.push({
      id: "dev_korpus",
      name: "Korpus (Modal Resonator)",
      type: "devices",
      category: "Instrument",
      kind: "korpus",
    });
    items.push({
      id: "dev_nano",
      name: "Nano (Micro-Sampler)",
      type: "devices",
      category: "Instrument",
      kind: "nano",
    });
    items.push({
      id: "dev_psg",
      name: "PSG (Chiptune Synth)",
      type: "devices",
      category: "Instrument",
      kind: "psg",
    });
    items.push({
      id: "dev_soundfont",
      name: "SoundFont (GM Synth)",
      type: "devices",
      category: "Instrument",
      kind: "soundfont",
    });
    items.push({
      id: "dev_vaporisateur",
      name: "Vaporisateur",
      type: "devices",
      category: "Instrument",
      kind: "synth",
    });
    items.push({
      id: "dev_playfield",
      name: "Playfield (12-Drum Kit)",
      type: "devices",
      category: "Instrument",
      kind: "drums",
    });

    // Audio FX
    items.push({
      id: "fx_autotune",
      name: "Autotune (Pitch Snap)",
      type: "devices",
      category: "Audio FX",
      fxType: "autotune",
    });
    items.push({
      id: "fx_vocoder",
      name: "Vocoder (16-Band)",
      type: "devices",
      category: "Audio FX",
      fxType: "vocoder",
    });
    items.push({
      id: "fx_maximizer",
      name: "Maximizer (Peak Limiter)",
      type: "devices",
      category: "Audio FX",
      fxType: "maximizer",
    });
    items.push({
      id: "fx_tidal",
      name: "Tidal (Modulation LFO)",
      type: "devices",
      category: "Audio FX",
      fxType: "tidal",
    });
    items.push({
      id: "fx_transient",
      name: "Transient Shaper",
      type: "devices",
      category: "Audio FX",
      fxType: "transient",
    });
    items.push({
      id: "fx_sidechain",
      name: "Sidechain Ducker",
      type: "devices",
      category: "Audio FX",
      fxType: "sidechain",
    });
    items.push({
      id: "fx_fold",
      name: "Fold (Wavefolder)",
      type: "devices",
      category: "Audio FX",
      fxType: "fold",
    });
    items.push({
      id: "fx_crusher",
      name: "Crusher (Bitcrush)",
      type: "devices",
      category: "Audio FX",
      fxType: "crusher",
    });
    items.push({
      id: "fx_delay",
      name: "Delay (Stereo Echo)",
      type: "devices",
      category: "Audio FX",
      fxType: "delay",
    });
    items.push({
      id: "fx_reverb",
      name: "Reverb (Plate)",
      type: "devices",
      category: "Audio FX",
      fxType: "reverb",
    });
    items.push({
      id: "fx_stereo",
      name: "StereoTool (Width)",
      type: "devices",
      category: "Audio FX",
      fxType: "stereoTool",
    });

    // MIDI FX
    items.push({
      id: "mfx_zeitgeist",
      name: "Zeitgeist (Groove Engine)",
      type: "devices",
      category: "MIDI FX",
      fxType: "zeitgeist",
    });
    items.push({
      id: "mfx_notefilter",
      name: "Note Filter (Key Zones)",
      type: "devices",
      category: "MIDI FX",
      fxType: "notefilter",
    });
    items.push({
      id: "mfx_chord",
      name: "Chord & Strummer",
      type: "devices",
      category: "MIDI FX",
      fxType: "chord",
    });
    items.push({
      id: "mfx_humanize",
      name: "Humanizer (Micro-Timing)",
      type: "devices",
      category: "MIDI FX",
      fxType: "humanize",
    });
    items.push({
      id: "mfx_arp",
      name: "Arpeggiator",
      type: "devices",
      category: "MIDI FX",
      fxType: "arpeggio",
    });
    items.push({
      id: "mfx_pitch",
      name: "Pitch Transpose",
      type: "devices",
      category: "MIDI FX",
      fxType: "pitch",
    });

    return items;
  }

  /**
   * Renders the browser shadow DOM including tabs, search box, and item list.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const allItems = this._getItems();
    const filtered = filterBrowserItems(
      allItems,
      this._searchQuery,
      this._activeTab,
    );

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          max-height: 100%;
          min-height: 0;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-browser;
          overflow: hidden;
        }
        .scdaw-browser {
          height: 100%;
          max-height: 100%;
          min-height: 0;
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          width: 100%;
          overflow: hidden;
        }
        .scdaw-browser__header,
        .browser-header {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 4px;
          margin-bottom: 0.5rem;
          border-bottom: 1px solid var(--border);
          padding-bottom: 0.4rem;
          width: 100%;
          box-sizing: border-box;
          flex-shrink: 0;
        }
        .scdaw-browser__tab-btn,
        .tab-btn {
          width: 100%;
          min-width: 0;
          padding: 0.35rem 0.2rem;
          font-size: 0.72rem;
          text-align: center;
          background: transparent;
          border: none;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          cursor: pointer;
          border-radius: 4px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: all 0.12s ease;
        }
        .scdaw-browser__tab-btn.active,
        .tab-btn.active {
          background: var(--bg-elevated);
          color: var(--accent);
        }
        .scdaw-browser__search,
        .search-box {
          width: 100%;
          background: var(--bg-elevated);
          border: 1px solid var(--border);
          color: inherit;
          padding: 0.35rem 0.5rem;
          border-radius: 4px;
          font-size: 0.75rem;
          margin-bottom: 0.5rem;
          box-sizing: border-box;
          flex-shrink: 0;
        }
        .scdaw-browser__list,
        .item-list {
          flex: 1 1 0;
          min-height: 0;
          max-height: 100%;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
          display: flex;
          flex-direction: column;
          gap: 2px;
          width: 100%;
          box-sizing: border-box;
        }
        .scdaw-browser__item,
        .browser-item {
          padding: 0.4rem 0.6rem;
          border-radius: 4px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.75rem;
          transition: background 0.1s;
          box-sizing: border-box;
        }
        .scdaw-browser__item:hover,
        .browser-item:hover {
          background: var(--bg-elevated);
          color: var(--accent);
        }

        /* Progressive Enhancement: Wider browser sidebar (>= 220px) */
        @container shadow-claw-daw-browser (min-width: 220px) {
          .scdaw-browser__tab-btn,
          .tab-btn {
            font-size: 0.75rem;
            padding: 0.4rem 0.25rem;
          }
          .scdaw-browser__item,
          .browser-item {
            padding: 0.45rem 0.65rem;
            font-size: 0.78rem;
          }
        }

        /* Fallback for environments lacking CSS container query evaluation */
        @supports not (container-type: inline-size) {
          @media (min-width: 220px) {
            .scdaw-browser__tab-btn,
            .tab-btn {
              font-size: 0.75rem;
            }
          }
        }

        @media (pointer: coarse) {
          .scdaw-browser__tab-btn,
          .tab-btn,
          .scdaw-browser__item,
          .browser-item,
          .browser-refresh-files-btn,
          .search-box {
            min-height: 44px;
          }
        }
      </style>
      <div class="scdaw-browser daw-panel" style="padding:0.75rem; height:100%; max-height:100%; min-height:0; display:flex; flex-direction:column; box-sizing:border-box; width:100%; overflow:hidden;">
        <div class="scdaw-browser__header browser-header" role="tablist" aria-label="Library Categories">
          <button type="button" role="tab" aria-selected="${this._activeTab === "presets"}" class="scdaw-browser__tab-btn tab-btn ${this._activeTab === "presets" ? "active scdaw-browser__tab-btn--active" : ""}" data-tab="presets">Presets</button>
          <button type="button" role="tab" aria-selected="${this._activeTab === "devices"}" class="scdaw-browser__tab-btn tab-btn ${this._activeTab === "devices" ? "active scdaw-browser__tab-btn--active" : ""}" data-tab="devices">Devices</button>
          <button type="button" role="tab" aria-selected="${this._activeTab === "files"}" class="scdaw-browser__tab-btn tab-btn ${this._activeTab === "files" ? "active scdaw-browser__tab-btn--active" : ""}" data-tab="files">Files</button>
          <button type="button" role="tab" aria-selected="${this._activeTab === "all"}" class="scdaw-browser__tab-btn tab-btn ${this._activeTab === "all" ? "active scdaw-browser__tab-btn--active" : ""}" data-tab="all">All</button>
        </div>

        ${
          this._activeTab === "files"
            ? `
          <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:0.5rem;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label for="browser-conversation-select" style="font-size:0.72rem; font-weight:600; color:var(--shadow-claw-text-secondary, #94a3b8);">Conversation</label>
              <button type="button" class="browser-refresh-files-btn btn btn-icon" aria-label="Refresh conversation files" title="Refresh files" style="padding:1px 5px; font-size:0.7rem;">🔄</button>
            </div>
            <select class="browser-conversation-select" id="browser-conversation-select" style="padding:0.35rem; background:var(--bg-elevated); color:inherit; border:1px solid var(--border); border-radius:4px; font-size:0.75rem;">
              ${(this._conversations.length
                ? this._conversations
                : [{ groupId: DEFAULT_GROUP_ID, name: "Main", isDefault: true }]
              )
                .map(
                  (c) =>
                    `<option value="${c.groupId}" ${c.groupId === this._activeConversationId ? "selected" : ""}>${c.name}${c.isDefault ? " (Default)" : ""}</option>`,
                )
                .join("")}
            </select>
          </div>
        `
            : ""
        }

        <input type="text" class="search-box" aria-label="Search presets, devices, and files" placeholder="${this._activeTab === "files" ? "Search conversation files..." : "Search presets & devices..."}" value="${this._searchQuery}" />
        <div class="item-list" role="region" aria-label="Browser items">
          ${this._renderItemListHtml(filtered)}
        </div>
      </div>
    `;

    // Tab buttons
    this.shadowRoot.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const target = /** @type {HTMLElement | null} */ (e.target);
        this._activeTab = target?.dataset.tab || "presets";
        if (this._activeTab === "files" && !this._filesLoaded) {
          this.loadFilesForConversation(this._activeConversationId);
        } else {
          this.render();
        }
      });
    });

    // Conversation select
    const convSelect = this.shadowRoot.querySelector(
      ".browser-conversation-select",
    );
    convSelect?.addEventListener("change", (e) => {
      const target = /** @type {HTMLSelectElement | null} */ (e.target);
      this.loadFilesForConversation(target?.value);
    });

    // Refresh files button
    const refreshBtn = this.shadowRoot.querySelector(
      ".browser-refresh-files-btn",
    );
    refreshBtn?.addEventListener("click", () => {
      this.loadFilesForConversation(this._activeConversationId);
    });

    // Search input (updates only .item-list in place to preserve input focus & cursor)
    const searchInput = this.shadowRoot.querySelector(".search-box");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        const target = /** @type {HTMLInputElement | null} */ (e.target);
        this._searchQuery = target?.value ?? "";
        this._updateList();
      });
    }

    this._bindItemListeners();
  }

  /**
   * Renders HTML markup for the filtered browser item list.
   *
   * @param {BrowserCatalogItem[]} filtered
   * @returns {string}
   */
  _renderItemListHtml(filtered) {
    if (this._activeTab === "files" && filtered.length === 0) {
      return `
        <div style="padding:1.5rem 0.5rem; text-align:center; color:var(--shadow-claw-text-secondary, #94a3b8); font-size:0.75rem;">
          No files found in this conversation.<br/>
          <span style="font-size:0.68rem; opacity:0.8;">Save a project or bounce to this conversation.</span>
        </div>
      `;
    }
    return filtered
      .map(
        (item) => `
        <div class="browser-item" draggable="true" role="button" tabindex="0" aria-label="${item.name} (${item.category}). Drag to track or press Enter to apply." data-id="${item.id}" data-type="${item.type}" data-name="${item.rawName || item.name}" data-kind="${item.kind || ""}" data-category="${item.category || ""}" data-format="${item.format || ""}" data-fx-type="${item.fxType || ""}">
          <span style="display:flex; align-items:center; gap:6px;">
            ${item.type === "files" ? `<span aria-hidden="true">${getFileIcon(item.name)}</span>` : ""}
            <span>${item.name}</span>
          </span>
          <span style="display:flex; align-items:center; gap:6px;">
            <span class="badge" style="font-size:0.65rem;">${item.category}</span>
            ${item.size ? `<span style="font-size:0.65rem; color:var(--shadow-claw-text-secondary, #94a3b8);">${formatFileSize(item.size)}</span>` : ""}
          </span>
        </div>
      `,
      )
      .join("");
  }

  /**
   * Updates only the item list container in place to preserve search input focus.
   *
   * @returns {void}
   */
  _updateList() {
    if (!this.shadowRoot) return;
    const itemListEl = this.shadowRoot.querySelector(".item-list");
    if (!itemListEl) {
      this.render();
      return;
    }
    const allItems = this._getItems();
    const filtered = filterBrowserItems(
      allItems,
      this._searchQuery,
      this._activeTab,
    );
    itemListEl.innerHTML = this._renderItemListHtml(filtered);
    this._bindItemListeners();
  }

  /**
   * Binds drag-and-drop, keyboard, and click listeners to rendered browser items.
   *
   * @returns {void}
   */
  _bindItemListeners() {
    if (!this.shadowRoot) return;
    // Item click and drag handlers
    this.shadowRoot.querySelectorAll(".browser-item").forEach((node) => {
      const el = /** @type {HTMLElement} */ (node);
      // Drag source
      el.addEventListener("dragstart", (ev) => {
        const e = /** @type {DragEvent} */ (ev);
        const type = el.dataset.type;
        const name = el.dataset.name;
        if (type === "files") {
          const filePayload = {
            filename: name,
            format: el.dataset.format,
            conversationId: this._activeConversationId,
          };
          e.dataTransfer?.setData(
            "application/x-scdaw-file",
            JSON.stringify(filePayload),
          );
          e.dataTransfer?.setData("text/plain", name || "");
          if (e.dataTransfer) e.dataTransfer.effectAllowed = "copy";
          el.style.opacity = "0.5";
          return;
        }

        const kind =
          el.dataset.kind ||
          (el.dataset.category?.includes("FX")
            ? "audio_fx"
            : type === "presets"
              ? "preset"
              : "instrument");
        const pluginPayload = {
          id: el.dataset.id,
          name,
          type,
          kind,
          category: el.dataset.category,
        };
        e.dataTransfer?.setData(
          "application/x-scdaw-plugin",
          JSON.stringify(pluginPayload),
        );
        e.dataTransfer?.setData("text/plain", JSON.stringify(pluginPayload));
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "copy";
        el.style.opacity = "0.5";
      });

      el.addEventListener("dragend", () => {
        el.style.opacity = "1.0";
      });

      // Keyboard accessibility
      el.addEventListener("keydown", (ev) => {
        const e = /** @type {KeyboardEvent} */ (ev);
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          el.click();
        }
      });

      el.addEventListener("click", async () => {
        const type = el.dataset.type;
        const name = el.dataset.name;
        const kind = el.dataset.kind;

        if (type === "files") {
          try {
            await scdaw.loadProjectFromFs({
              conversationId: this._activeConversationId,
              filename: name,
            });
          } catch (err) {
            console.error("Error opening file from browser:", err);
          }
          return;
        }

        if (name && (name.includes("Groove") || GENRE_TEMPLATES[name])) {
          await scdaw.sendCommand("new_project", { template: name });
        } else if (type === "presets") {
          const p = scdaw.getProject();
          const targetTrack =
            p.tracks.find((t) => t.kind === "synth") || p.tracks[0];
          if (targetTrack) {
            await scdaw.sendCommand("apply_preset", {
              trackId: targetTrack.id,
              preset: name,
            });
          }
        } else if (kind) {
          const p = scdaw.getProject();
          const selectedTrackId = scdaw.selectedTrackId?.get();
          const targetTrack = p.tracks.find((t) => t.id === selectedTrackId);
          if (targetTrack && targetTrack.kind !== "audio") {
            await scdaw.sendCommand("set_instrument", {
              trackId: targetTrack.id,
              instrument: kind,
            });
          } else {
            await scdaw.sendCommand("add_track", {
              kind: kind === "drums" ? "drums" : "synth",
              instrument: kind,
              name: el.innerText.trim(),
            });
          }
        } else if (el.dataset.fxType) {
          const p = scdaw.getProject();
          const selectedTrackId = scdaw.selectedTrackId?.get();
          const targetTrack =
            p.tracks.find((t) => t.id === selectedTrackId) || p.tracks[0];
          if (targetTrack) {
            await scdaw.sendCommand("manage_fx", {
              action: "add",
              trackId: targetTrack.id,
              fxType: el.dataset.fxType,
            });
          }
        }
      });
    });
  }
}
defineElement("shadow-claw-daw-browser", ShadowClawDawBrowser);
