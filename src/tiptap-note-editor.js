/**
 * PocketCards Notes — Tiptap (MIT) editor bridge
 * Copyright (c) 2026 Mr H
 * Licensed under the MIT License (see LICENSE).
 *
 * MIT-only @tiptap/* packages. No Tiptap Cloud / Pro / commercial features.
 * Canonical: getJSON() → richJson; getHTML() → richHtml mirror.
 */
import { Editor, Extension, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import Underline from '@tiptap/extension-underline';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Link from '@tiptap/extension-link';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import CharacterCount from '@tiptap/extension-character-count';
import Typography from '@tiptap/extension-typography';
import TextAlign from '@tiptap/extension-text-align';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Image from '@tiptap/extension-image';
import Focus from '@tiptap/extension-focus';
import Youtube from '@tiptap/extension-youtube';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';


function migrateLegacyNoteTasksHtml(html) {
  if (typeof html !== 'string' || !html || html.indexOf('note-task') < 0) return html;
  try {
    if (typeof DOMParser === 'undefined') return html;
    const doc = new DOMParser().parseFromString(`<div id="pc-mig-root">${html}</div>`, 'text/html');
    const root = doc.getElementById('pc-mig-root');
    if (!root) return html;
    const tasks = [...root.querySelectorAll('div.note-task')];
    if (!tasks.length) return html;
    tasks.forEach((div) => {
      const checked = !!(div.querySelector('input[type="checkbox"]')?.checked || div.classList.contains('done'));
      const textEl = div.querySelector('.nt-text') || div.querySelector('span') || div;
      const text = (textEl.textContent || '').trim() || 'Untitled action';
      const ul = doc.createElement('ul');
      ul.setAttribute('data-type', 'taskList');
      ul.className = 'note-task-list';
      const li = doc.createElement('li');
      li.setAttribute('data-type', 'taskItem');
      li.setAttribute('data-checked', checked ? 'true' : 'false');
      li.className = 'note-task';
      const label = doc.createElement('label');
      const inp = doc.createElement('input');
      inp.type = 'checkbox';
      if (checked) inp.checked = true;
      label.appendChild(inp);
      label.appendChild(doc.createElement('span'));
      const content = doc.createElement('div');
      content.textContent = text;
      li.appendChild(label);
      li.appendChild(content);
      ul.appendChild(li);
      div.replaceWith(ul);
    });
    return root.innerHTML;
  } catch (_) {
    return html;
  }
}

function atomInline(name, tagClass, attrsSpec, renderLabel) {
  return Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    draggable: true,
    addAttributes() {
      const out = {};
      for (const [key, def] of Object.entries(attrsSpec)) {
        out[key] = {
          default: def.default ?? null,
          parseHTML: (el) => el.getAttribute(def.attr) || def.default || null,
          renderHTML: (attributes) =>
            attributes[key] != null && attributes[key] !== ''
              ? { [def.attr]: attributes[key] }
              : {}
        };
      }
      return out;
    },
    parseHTML() {
      return [{ tag: `span.${tagClass}` }, { tag: `a.${tagClass}` }];
    },
    renderHTML({ node, HTMLAttributes }) {
      return [
        'span',
        mergeAttributes(HTMLAttributes, {
          class: tagClass,
          contenteditable: 'false',
          'data-type': name
        }),
        renderLabel(node.attrs)
      ];
    }
  });
}

const WebRef = atomInline('webRef', 'note-web-ref', {
  url: { attr: 'data-web-url', default: '' },
  name: { attr: 'data-web-name', default: '' }
}, (a) => `🌐 ${a.name || a.url || 'Link'}`);

const FlowRef = atomInline('flowRef', 'note-flow-ref', {
  diagramId: { attr: 'data-diagram-id', default: '' },
  nodeId: { attr: 'data-node-id', default: '' },
  label: { attr: 'data-label', default: '' }
}, (a) => `◈ ${a.label || 'Flow step'}`);

const NoteRef = atomInline('noteRef', 'note-link-ref', {
  noteId: { attr: 'data-note-id', default: '' },
  label: { attr: 'data-label', default: '' }
}, (a) => `📝 ${a.label || 'Note'}`);

const AttRef = atomInline('attRef', 'note-att-ref', {
  attId: { attr: 'data-att-id', default: '' },
  name: { attr: 'data-name', default: '' }
}, (a) => `📎 ${a.name || 'Attachment'}`);

const TaskRef = atomInline('taskRef', 'note-task-ref', {
  taskId: { attr: 'data-task-id', default: '' },
  label: { attr: 'data-label', default: '' }
}, (a) => `☑ ${a.label || 'Sub-task'}`);

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML() {
    return [{ tag: 'div.note-callout' }, { tag: 'div[data-type="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'note-callout', 'data-type': 'callout' }), 0];
  },
  addCommands() {
    return {
      setCallout: () => ({ commands }) =>
        commands.insertContent({
          type: this.name,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Key observation…' }] }]
        })
    };
  }
});

const SLASH_ITEMS = [
  { title: 'Heading 1', cmd: 'h1', desc: 'Large heading', cat: 'Structure' },
  { title: 'Heading 2', cmd: 'h2', desc: 'Medium heading', cat: 'Structure' },
  { title: 'Heading 3', cmd: 'h3', desc: 'Small heading', cat: 'Structure' },
  { title: 'Text', cmd: 't', desc: 'Paragraph', cat: 'Structure' },
  { title: 'Bullet list', cmd: 'list', desc: 'Unordered list', cat: 'Structure' },
  { title: 'Numbered list', cmd: 'list-number', desc: 'Ordered list', cat: 'Structure' },
  { title: 'Quote', cmd: 'quote', desc: 'Block quote', cat: 'Structure' },
  { title: 'Code', cmd: 'code', desc: 'Code block', cat: 'Structure' },
  { title: 'Checklist', cmd: 'checkbox', desc: 'Task list', cat: 'Insert' },
  { title: 'Website', cmd: 'website', desc: 'Web link chip', cat: 'Insert', host: true },
  { title: 'Attachment', cmd: 'att', desc: 'Attach file', cat: 'Insert', host: true },
  { title: 'Image', cmd: 'image', desc: 'Insert image URL', cat: 'Insert', host: true },
  { title: 'YouTube', cmd: 'youtube', desc: 'Embed video', cat: 'Insert', host: true },
  { title: 'Callout', cmd: 'callout', desc: 'Highlighted block', cat: 'Blocks' },
  { title: 'Table', cmd: 'table', desc: '3×3 table', cat: 'Blocks' },
  { title: 'Divider', cmd: 'line', desc: 'Horizontal rule', cat: 'Blocks' },
  { title: 'Flow step', cmd: 'step', desc: 'Link flow step', cat: 'Links', host: true },
  { title: 'Note link', cmd: 'note', desc: 'Link another note', cat: 'Links', host: true },
  { title: 'Promote to Task', cmd: 'promote', desc: 'Promote checklist item to task', cat: 'Links', host: true }
];

function applyLocalSlash(editor, cmd) {
  const chain = editor.chain().focus();
  switch (cmd) {
    case 'h1': return chain.setHeading({ level: 1 }).run();
    case 'h2': return chain.setHeading({ level: 2 }).run();
    case 'h3': return chain.setHeading({ level: 3 }).run();
    case 't': return chain.setParagraph().run();
    case 'list': return chain.toggleBulletList().run();
    case 'list-number': return chain.toggleOrderedList().run();
    case 'checkbox': return chain.toggleTaskList().run();
    case 'quote': return chain.toggleBlockquote().run();
    case 'code': return chain.toggleCodeBlock().run();
    case 'callout': return chain.setCallout().run();
    case 'table': return chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    case 'line': return chain.setHorizontalRule().run();
    default: return false;
  }
}

function createSlashExtension(getHostHandler) {
  return Extension.create({
    name: 'slashCommands',
    addOptions() {
      return {
        suggestion: {
          char: '/',
          allowSpaces: false,
          pluginKey: new PluginKey('pocketcardsSlash'),
          command: ({ editor, range, props }) => {
            editor.chain().focus().deleteRange(range).run();
            if (props.host) {
              const handler = getHostHandler();
              if (typeof handler === 'function') handler(props.cmd, { editor });
              return;
            }
            applyLocalSlash(editor, props.cmd);
          },
          items: ({ query }) => {
            const q = (query || '').toLowerCase().trim();
            return SLASH_ITEMS.filter(
              (i) =>
                !q ||
                i.cmd.startsWith(q) ||
                i.title.toLowerCase().includes(q) ||
                i.desc.toLowerCase().includes(q)
            ).slice(0, 16);
          },
          render: () => {
            let popup = null;
            let selected = 0;
            let currentItems = [];
            let currentProps = null;
            let lastQuery = null;
            const ensurePopup = () => {
              popup = document.getElementById('inline-pop');
              if (!popup) {
                popup = document.createElement('div');
                popup.id = 'inline-pop';
                popup.className = 'inline-pop';
                document.body.appendChild(popup);
              }
              return popup;
            };
            const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
            const paint = () => {
              if (!popup) return;
              let html = '';
              let lastCat = '';
              currentItems.forEach((it, i) => {
                if (it.cat && it.cat !== lastCat) {
                  html += `<div class="inline-pop-cat">${escHtml(it.cat)}</div>`;
                  lastCat = it.cat;
                }
                html += `<div class="inline-pop-item${i === selected ? ' on' : ''}" data-slash-i="${i}">
                  <span style="font-weight:700;color:var(--accent);min-width:4.2em">/${escHtml(it.cmd)}</span>
                  <span style="flex:1">${escHtml(it.title)}</span>
                  <span style="font-size:11px;color:var(--text3)">${escHtml(it.desc)}</span>
                </div>`;
              });
              popup.innerHTML = html || '<div class="inline-pop-item">No matches</div>';
              popup.querySelectorAll('[data-slash-i]').forEach((el) => {
                el.onmousedown = (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const item = currentItems[+el.dataset.slashI];
                  if (item && currentProps) currentProps.command(item);
                };
              });
              popup.querySelector('.inline-pop-item.on')?.scrollIntoView({ block: 'nearest' });
            };
            const place = (props) => {
              const rect = props.clientRect?.();
              if (!popup || !rect) return;
              popup.style.left = Math.min(window.innerWidth - 300, Math.max(8, rect.left)) + 'px';
              popup.style.top = Math.max(8, Math.min(window.innerHeight - 260, rect.bottom + 6)) + 'px';
              popup.style.maxHeight = '240px';
              popup.style.minWidth = '260px';
            };
            return {
              onStart: (props) => {
                currentProps = props;
                currentItems = props.items || [];
                selected = 0;
                lastQuery = props.query;
                ensurePopup();
                popup.hidden = false;
                place(props);
                paint();
              },
              onUpdate: (props) => {
                currentProps = props;
                const changed = props.query !== lastQuery;
                currentItems = props.items || [];
                if (changed) selected = 0;
                lastQuery = props.query;
                if (selected >= currentItems.length) selected = Math.max(0, currentItems.length - 1);
                place(props);
                paint();
              },
              onKeyDown: ({ event }) => {
                if (!popup || popup.hidden) return false;
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  if (!currentItems.length) return true;
                  selected = (selected + 1) % currentItems.length;
                  paint();
                  return true;
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  if (!currentItems.length) return true;
                  selected = (selected - 1 + currentItems.length) % currentItems.length;
                  paint();
                  return true;
                }
                if (event.key === 'Enter' || event.key === 'Tab') {
                  event.preventDefault();
                  const item = currentItems[selected];
                  if (item && currentProps) currentProps.command(item);
                  return true;
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  popup.hidden = true;
                  return true;
                }
                return false;
              },
              onExit: () => {
                if (popup) popup.hidden = true;
                currentProps = null;
                currentItems = [];
                selected = 0;
              }
            };
          }
        }
      };
    },
    addProseMirrorPlugins() {
      return [Suggestion({ editor: this.editor, ...this.options.suggestion })];
    }
  });
}

function createNoteEditor(element, options = {}) {
  const {
    content = '',
    placeholder = 'Write rich notes… Type / for commands',
    onUpdate = () => {},
    onSlashHost = null,
    onChipClick = null,
    onSelectionUpdate = null,
    editable = true
  } = options;

  let hostHandler = onSlashHost;
  let chipHandler = onChipClick;
  const SlashCommands = createSlashExtension(() => hostHandler);
  let updateTimer = null;

  const editor = new Editor({
    element,
    editable,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: { HTMLAttributes: { class: 'note-code' } },
        horizontalRule: { HTMLAttributes: { class: 'note-hr' } }
      }),
      Placeholder.configure({ placeholder }),
      Highlight.configure({ multicolor: true, HTMLAttributes: { class: 'note-hl' } }),
      Underline,
      TextStyle,
      Color,
      Subscript,
      Superscript,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Typography,
      CharacterCount,
      Focus.configure({ className: 'has-focus', mode: 'all' }),
      Image.configure({
        inline: false,
        allowBase64: true,
        HTMLAttributes: { class: 'note-image' }
      }),
      Youtube.configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: { class: 'note-youtube' }
      }),
      TaskList.configure({ HTMLAttributes: { class: 'note-task-list' } }),
      TaskItem.configure({ nested: true, HTMLAttributes: { class: 'note-task' } }),
      Table.configure({
        resizable: false,
        HTMLAttributes: { 'data-normal': '1', class: 'note-tiptap-table' }
      }),
      TableRow,
      TableHeader,
      TableCell,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { class: 'note-link', rel: 'noopener noreferrer', target: '_blank' }
      }),
      Callout,
      WebRef,
      FlowRef,
      NoteRef,
      AttRef,
      TaskRef,
      SlashCommands
    ],
    content: content || { type: 'doc', content: [{ type: 'paragraph' }] },
    onUpdate: ({ editor: ed }) => {
      if (updateTimer) clearTimeout(updateTimer);
      updateTimer = setTimeout(() => {
        updateTimer = null;
        onUpdate(ed.getJSON(), ed.getHTML());
      }, 120);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (typeof onSelectionUpdate === 'function') onSelectionUpdate(ed);
    },
    editorProps: {
      attributes: {
        class: 'note-editor ProseMirror',
        'data-placeholder': placeholder
      },
      handleClick: (_view, _pos, event) => {
        const el = event.target?.closest?.(
          '.note-web-ref, .note-flow-ref, .note-link-ref, .note-att-ref, .note-task-ref'
        );
        if (!el || typeof chipHandler !== 'function') return false;
        event.preventDefault();
        const type = el.classList.contains('note-web-ref')
          ? 'web'
          : el.classList.contains('note-flow-ref')
            ? 'flow'
            : el.classList.contains('note-link-ref')
              ? 'note'
              : el.classList.contains('note-att-ref')
                ? 'att'
                : el.classList.contains('note-task-ref')
                  ? 'task'
                  : null;
        if (!type) return false;
        chipHandler(type, el.dataset, el);
        return true;
      }
    }
  });

  const insertAtom = (type, attrs) => {
    editor.chain().focus().insertContent([{ type, attrs }, { type: 'text', text: ' ' }]).run();
  };

  return {
    editor,
    getJSON: () => editor.getJSON(),
    setJSON: (doc) => {
      editor.commands.setContent(doc || { type: 'doc', content: [{ type: 'paragraph' }] }, false);
    },
    getHTML: () => editor.getHTML(),
    setHTML: (html) => {
      editor.commands.setContent(html || '<p></p>', false);
    },
    load: (payload) => {
      if (payload && typeof payload === 'object' && payload.type === 'doc') {
        editor.commands.setContent(payload, false);
        return 'json';
      }
      if (typeof payload === 'string' && payload.trim()) {
        editor.commands.setContent(migrateLegacyNoteTasksHtml(payload), false);
        return 'html';
      }
      editor.commands.setContent({ type: 'doc', content: [{ type: 'paragraph' }] }, false);
      return 'empty';
    },
    focus: () => editor.commands.focus('end'),
    destroy: () => {
      if (updateTimer) clearTimeout(updateTimer);
      const pop = document.getElementById('inline-pop');
      if (pop) pop.hidden = true;
      try { editor.destroy(); } catch (_) {}
    },
    isEmpty: () => editor.isEmpty,
    getCharacterCount: () => ({
      characters: editor.storage.characterCount?.characters?.() ?? 0,
      words: editor.storage.characterCount?.words?.() ?? 0
    }),
    isInTable: () => editor.isActive('table'),
    setHostSlashHandler: (fn) => { hostHandler = fn; },
    setChipClickHandler: (fn) => { chipHandler = fn; },
    insertWebRef: (url, name) => insertAtom('webRef', { url, name: name || url }),
    insertFlowRef: (diagramId, nodeId, label) => insertAtom('flowRef', { diagramId, nodeId, label }),
    insertNoteRef: (noteId, label) => insertAtom('noteRef', { noteId, label }),
    insertAttRef: (attId, name) => insertAtom('attRef', { attId, name }),
    insertTaskRef: (taskId, label) => insertAtom('taskRef', { taskId, label }),
    replaceSelectionWithTaskRef: (taskId, label, sel) => {
      const chain = editor.chain().focus();
      if (sel && typeof sel.from === 'number') chain.setTextSelection({ from: sel.from, to: sel.to });
      chain.deleteSelection().insertContent([{ type: 'taskRef', attrs: { taskId, label } }, { type: 'text', text: ' ' }]).run();
    },
    insertImage: (src, alt = '') => { editor.chain().focus().setImage({ src, alt }).run(); },
    insertYoutube: (src) => { editor.chain().focus().setYoutubeVideo({ src }).run(); },
    actions: {
      undo: () => editor.chain().focus().undo().run(),
      redo: () => editor.chain().focus().redo().run(),
      paragraph: () => editor.chain().focus().setParagraph().run(),
      h1: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      h2: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      h3: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      bold: () => editor.chain().focus().toggleBold().run(),
      italic: () => editor.chain().focus().toggleItalic().run(),
      underline: () => editor.chain().focus().toggleUnderline().run(),
      strike: () => editor.chain().focus().toggleStrike().run(),
      subscript: () => editor.chain().focus().toggleSubscript().run(),
      superscript: () => editor.chain().focus().toggleSuperscript().run(),
      alignLeft: () => editor.chain().focus().setTextAlign('left').run(),
      alignCenter: () => editor.chain().focus().setTextAlign('center').run(),
      alignRight: () => editor.chain().focus().setTextAlign('right').run(),
      alignJustify: () => editor.chain().focus().setTextAlign('justify').run(),
      clearFormat: () => editor.chain().focus().unsetAllMarks().clearNodes().setParagraph().run(),
      bulletList: () => editor.chain().focus().toggleBulletList().run(),
      orderedList: () => editor.chain().focus().toggleOrderedList().run(),
      taskList: () => editor.chain().focus().toggleTaskList().run(),
      callout: () => editor.chain().focus().setCallout().run(),
      table: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      addRowBefore: () => editor.chain().focus().addRowBefore().run(),
      addRowAfter: () => editor.chain().focus().addRowAfter().run(),
      deleteRow: () => editor.chain().focus().deleteRow().run(),
      addColumnBefore: () => editor.chain().focus().addColumnBefore().run(),
      addColumnAfter: () => editor.chain().focus().addColumnAfter().run(),
      deleteColumn: () => editor.chain().focus().deleteColumn().run(),
      deleteTable: () => editor.chain().focus().deleteTable().run(),
      toggleHeaderRow: () => editor.chain().focus().toggleHeaderRow().run(),
      highlight: (color) => {
        if (!color || color === 'transparent') return editor.chain().focus().unsetHighlight().run();
        return editor.chain().focus().setHighlight({ color }).run();
      },
      setColor: (color) => {
        if (!color || color === 'inherit') return editor.chain().focus().unsetColor().run();
        return editor.chain().focus().setColor(color).run();
      },
      unsetColor: () => editor.chain().focus().unsetColor().run(),
      horizontalRule: () => editor.chain().focus().setHorizontalRule().run(),
      setLink: (href) => {
        if (!href) return editor.chain().focus().unsetLink().run();
        return editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
      }
    },
    isActive: (name, attrs) => editor.isActive(name, attrs)
  };
}

const api = {
  createNoteEditor,
  SLASH_ITEMS,
  version: '2.1.0-mit',
  extensions: [
    'StarterKit','Placeholder','Highlight','Underline','TextStyle','Color',
    'Subscript','Superscript','TextAlign','Typography','CharacterCount','Focus',
    'Image','Youtube','TaskList','TaskItem','Table','TableRow','TableHeader','TableCell',
    'Link','Callout','WebRef','FlowRef','NoteRef','AttRef','TaskRef','SlashCommands'
  ]
};
if (typeof window !== 'undefined') window.PocketCardsTiptap = api;
export default api;
export { createNoteEditor, SLASH_ITEMS };
