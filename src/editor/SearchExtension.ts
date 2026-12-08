import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export interface SearchRange {
  from: number;
  to: number;
}

export interface SearchStorage {
  searchTerm: string;
  replaceTerm: string;
  caseSensitive: boolean;
  results: SearchRange[];
  currentIndex: number;
}

export const searchPluginKey = new PluginKey<DecorationSet>('listmdSearch');

function findMatches(
  doc: ProseMirrorNode,
  searchTerm: string,
  caseSensitive: boolean
): SearchRange[] {
  if (!searchTerm) return [];
  const results: SearchRange[] = [];
  const needle = caseSensitive ? searchTerm : searchTerm.toLowerCase();

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const haystack = caseSensitive ? node.text : node.text.toLowerCase();
    let idx = 0;
    while (idx <= haystack.length - needle.length) {
      const found = haystack.indexOf(needle, idx);
      if (found === -1) break;
      results.push({ from: pos + found, to: pos + found + searchTerm.length });
      idx = found + Math.max(1, needle.length);
    }
  });

  return results;
}

function buildDecorations(
  doc: ProseMirrorNode,
  results: SearchRange[],
  currentIndex: number
): DecorationSet {
  if (results.length === 0) return DecorationSet.empty;
  const decorations = results.map((r, i) =>
    Decoration.inline(r.from, r.to, {
      class: i === currentIndex ? 'search-match search-match-active' : 'search-match',
    })
  );
  return DecorationSet.create(doc, decorations);
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    searchReplace: {
      setSearchTerm: (term: string) => ReturnType;
      setReplaceTerm: (term: string) => ReturnType;
      setCaseSensitive: (enabled: boolean) => ReturnType;
      nextSearchResult: () => ReturnType;
      prevSearchResult: () => ReturnType;
      replaceCurrentMatch: () => ReturnType;
      replaceAllMatches: () => ReturnType;
      clearSearch: () => ReturnType;
    };
  }
}

export const SearchExtension = Extension.create<Record<string, never>, SearchStorage>({
  name: 'searchReplace',

  addStorage() {
    return {
      searchTerm: '',
      replaceTerm: '',
      caseSensitive: false,
      results: [],
      currentIndex: -1,
    };
  },

  addCommands() {
    const syncAndScroll = (
      view: import('@tiptap/pm/view').EditorView,
      tr: import('@tiptap/pm/state').Transaction,
      dispatch: ((tr: import('@tiptap/pm/state').Transaction) => void) | undefined,
      shouldScroll = false
    ) => {
      const s = this.storage;
      s.results = findMatches(tr.doc, s.searchTerm, s.caseSensitive);
      if (s.results.length === 0) {
        s.currentIndex = -1;
      } else if (s.currentIndex < 0 || s.currentIndex >= s.results.length) {
        s.currentIndex = 0;
      }
      tr.setMeta(searchPluginKey, true);
      if (dispatch) {
        dispatch(tr);
        if (shouldScroll && s.currentIndex >= 0) {
          const match = s.results[s.currentIndex];
          requestAnimationFrame(() => {
            try {
              const dom = view.domAtPos(match.from).node;
              const el = dom instanceof HTMLElement ? dom : dom.parentElement;
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch {
              // ignore
            }
          });
        }
      }
      return true;
    };

    return {
      setSearchTerm:
        (term: string) =>
        ({ view, tr, dispatch }) => {
          this.storage.searchTerm = term;
          this.storage.currentIndex = 0;
          return syncAndScroll(view, tr, dispatch, Boolean(term));
        },
      setReplaceTerm:
        (term: string) =>
        () => {
          this.storage.replaceTerm = term;
          return true;
        },
      setCaseSensitive:
        (enabled: boolean) =>
        ({ view, tr, dispatch }) => {
          this.storage.caseSensitive = enabled;
          this.storage.currentIndex = 0;
          return syncAndScroll(view, tr, dispatch, Boolean(this.storage.searchTerm));
        },
      nextSearchResult:
        () =>
        ({ view, tr, dispatch }) => {
          const s = this.storage;
          if (s.results.length === 0) return false;
          s.currentIndex = (s.currentIndex + 1) % s.results.length;
          return syncAndScroll(view, tr, dispatch, true);
        },
      prevSearchResult:
        () =>
        ({ view, tr, dispatch }) => {
          const s = this.storage;
          if (s.results.length === 0) return false;
          s.currentIndex = (s.currentIndex - 1 + s.results.length) % s.results.length;
          return syncAndScroll(view, tr, dispatch, true);
        },
      replaceCurrentMatch:
        () =>
        ({ view, tr, dispatch }) => {
          const s = this.storage;
          if (s.results.length === 0 || s.currentIndex < 0) return false;
          const match = s.results[s.currentIndex];
          if (dispatch) {
            tr.insertText(s.replaceTerm, match.from, match.to);
            syncAndScroll(view, tr, dispatch, true);
          }
          return true;
        },
      replaceAllMatches:
        () =>
        ({ view, tr, dispatch }) => {
          const s = this.storage;
          if (s.results.length === 0) return false;
          if (dispatch) {
            for (let i = s.results.length - 1; i >= 0; i--) {
              const { from, to } = s.results[i];
              tr.insertText(s.replaceTerm, from, to);
            }
            syncAndScroll(view, tr, dispatch, false);
          }
          return true;
        },
      clearSearch:
        () =>
        ({ view, tr, dispatch }) => {
          this.storage.searchTerm = '';
          this.storage.results = [];
          this.storage.currentIndex = -1;
          return syncAndScroll(view, tr, dispatch, false);
        },
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage;
    return [
      new Plugin({
        key: searchPluginKey,
        state: {
          init() {
            return DecorationSet.empty;
          },
          apply(tr, oldState) {
            if (tr.getMeta(searchPluginKey) || tr.docChanged) {
              storage.results = findMatches(tr.doc, storage.searchTerm, storage.caseSensitive);
              if (storage.results.length === 0) {
                storage.currentIndex = -1;
              } else if (storage.currentIndex < 0 || storage.currentIndex >= storage.results.length) {
                storage.currentIndex = 0;
              }
              return buildDecorations(tr.doc, storage.results, storage.currentIndex);
            }
            return oldState;
          },
        },
        props: {
          decorations(state) {
            return searchPluginKey.getState(state);
          },
        },
      }),
    ];
  },
});
