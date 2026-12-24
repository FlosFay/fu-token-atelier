import { canEditToken } from "../core/permissions.js";
import { selectProfile } from "../appearance/token-appearance.js";
import { readToken, saveToken, actorRights } from "./flags.js";

const open = new Map(); // token uuid -> editor

export const closeEditor = (doc) => open.get(doc.uuid)?.close();
export const closeAllEditors = () => [...open.values()].forEach((app) => app.close());

const t = (key) => game.i18n.localize(key);

export function openEditor(doc) {
  const loaded = readToken(doc);
  if (!canEditToken(loaded.config, actorRights(doc))) return ui.notifications.warn(t("PTA.Error.Denied"));
  if (loaded.backup) return ui.notifications.error(t("PTA.Error.Unreadable"));
  let app = open.get(doc.uuid);
  if (!app) {
    app = new (editorClass())(doc);
    open.set(doc.uuid, app);
  }
  return app.render({ force: true });
}

let EditorClass;
/** Built on first use so the module can be imported without Foundry globals. */
function editorClass() {
  return EditorClass ??= class PtaEditor extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      tag: "form",
      classes: ["pta-editor"],
      window: { title: "PTA.Editor.Title", icon: "fa-solid fa-gem" },
      position: { width: 440 },
      actions: { browse: PtaEditor.#browse, save: PtaEditor.#save, clearImages: PtaEditor.#clear }
    };

    constructor(doc) {
      super({ id: `pta-editor-${doc.uuid.replaceAll(".", "-")}` });
      this.doc = doc;
    }

    async _renderHTML() {
      const profile = selectProfile(readToken(this.doc).config) ?? {};
      const root = document.createElement("div");
      root.className = "pta-body";
      root.innerHTML = `
        <p class="pta-name"></p>
        ${["frame", "overlay"].map((kind) => `
          <label>${t(`PTA.Editor.${kind}`)}</label>
          <div class="pta-row">
            <input type="text" name="${kind}" placeholder="${t("PTA.Editor.PathHint")}">
            <button type="button" data-action="browse" data-target="${kind}" aria-label="${t("PTA.Editor.Browse")}"><i class="fa-solid fa-folder-open"></i></button>
          </div>`).join("")}
        <label>${t("PTA.Editor.Opacity")}</label>
        <input type="range" name="opacity" min="0" max="1" step="0.05">
        ${game.user.isGM ? `<label class="pta-check"><input type="checkbox" name="allowOwner"> ${t("PTA.Editor.AllowOwner")}</label>` : ""}
        <div class="pta-row pta-buttons">
          <button type="button" data-action="clearImages">${t("PTA.Editor.Clear")}</button>
          <button type="button" data-action="save" class="pta-primary">${t("PTA.Editor.Save")}</button>
        </div>`;
      root.querySelector(".pta-name").textContent = this.doc.name;
      root.querySelector("[name=frame]").value = profile.frame ?? "";
      root.querySelector("[name=overlay]").value = profile.overlay ?? "";
      root.querySelector("[name=opacity]").value = profile.opacity ?? 1;
      const allow = root.querySelector("[name=allowOwner]");
      if (allow) allow.checked = readToken(this.doc).config.permission === "OWNER_ALLOWED";
      return root;
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result);
    }

    _onClose(options) {
      super._onClose(options);
      open.delete(this.doc.uuid);
    }

    #input() {
      const field = (name) => this.element.querySelector(`[name=${name}]`);
      const allow = field("allowOwner");
      return {
        frame: field("frame").value,
        overlay: field("overlay").value,
        opacity: field("opacity").value,
        permission: allow ? (allow.checked ? "OWNER_ALLOWED" : "GM_ONLY") : undefined
      };
    }

    static #browse(event, target) {
      const field = this.element.querySelector(`[name=${target.dataset.target}]`);
      new foundry.applications.apps.FilePicker.implementation({
        type: "image",
        current: field.value,
        callback: (path) => { field.value = path; }
      }).render({ force: true });
    }

    static #clear() {
      for (const name of ["frame", "overlay"]) this.element.querySelector(`[name=${name}]`).value = "";
    }

    static async #save() {
      try {
        await saveToken(this.doc, this.#input());
        ui.notifications.info(t("PTA.Saved"));
      } catch (err) {
        ui.notifications.error(err.message.startsWith("PTA.") ? t(err.message) : err.message);
      }
    }
  };
}
