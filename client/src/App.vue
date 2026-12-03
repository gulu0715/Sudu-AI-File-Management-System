<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';

const notes = ref([]);
const tags = ref([]);
const loading = ref(true);
const errorMessage = ref('');
const tagsErrorMessage = ref('');
const toast = ref('');
const search = ref('');
const activeTag = ref('all');
const viewMode = ref('grid');
const pageSize = ref(6);
const page = ref(1);
const selectedIds = ref([]);
const selectionMode = ref(false);
const editorOpen = ref(false);
const savingNote = ref(false);
const savingTag = ref(false);
const deletingSelection = ref(false);
const pendingNoteIds = ref([]);
const pendingTagIds = ref([]);
const openMenuNoteId = ref(null);
const detailNote = ref(null);
const tagManagerOpen = ref(false);
const tagEditorOpen = ref(false);
const editingTag = ref(null);
const tagDraft = ref({ name: '', color: '#9B8CFF' });
const noteDraft = ref({ id: null, title: '', content: '', tagIds: [], isPinned: false });
const searchHistory = ref([]);
let toastTimer;
let pressTimer;
let notesLoadSequence = 0;
let tagsLoadSequence = 0;
let pointerDown = false;
let pointerStart = null;
let dragSelecting = false;
let suppressClick = false;

const colors = ['#9B8CFF', '#54C8D5', '#F4A261', '#E879A8', '#83C995', '#E6C85C', '#7CA7F8'];
const filteredNotes = computed(() => {
  const query = search.value.trim().toLowerCase();
  return notes.value.filter((note) => {
    const matchesSearch = !query || note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query);
    const matchesTag = activeTag.value === 'all' || (activeTag.value === 'pinned'
      ? note.is_pinned
      : note.tags.some((tag) => tag.id === Number(activeTag.value)));
    return matchesSearch && matchesTag;
  });
});
const pageCount = computed(() => pageSize.value === 'all' ? 1 : Math.max(1, Math.ceil(filteredNotes.value.length / pageSize.value)));
const visibleNotes = computed(() => pageSize.value === 'all'
  ? filteredNotes.value
  : filteredNotes.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const selectedVisible = computed(() => visibleNotes.value.length > 0 && visibleNotes.value.every((note) => selectedIds.value.includes(note.id)));

watch([search, activeTag, pageSize], () => { page.value = 1; selectedIds.value = []; selectionMode.value = false; });
watch(pageCount, (count) => { if (page.value > count) page.value = count; });

function notify(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ''; }, 2600);
}
async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return response.status === 204 ? null : response.json();
}
function updateTagCountsFromNotes() {
  const counts = new Map(tags.value.map((tag) => [Number(tag.id), 0]));

  for (const note of notes.value) {
    for (const tag of note.tags || []) {
      const tagId = Number(tag.id);
      if (counts.has(tagId)) counts.set(tagId, counts.get(tagId) + 1);
    }
  }

  tags.value = tags.value.map((tag) => ({
    ...tag,
    note_count: counts.get(Number(tag.id)) || 0
  }));
}
function syncNoteTagsWithTagList() {
  const tagsById = new Map(tags.value.map((tag) => [Number(tag.id), tag]));
  notes.value = notes.value.map((note) => ({
    ...note,
    tags: (note.tags || [])
      .map((tag) => tagsById.get(Number(tag.id)))
      .filter(Boolean)
  }));

  if (detailNote.value) {
    detailNote.value = notes.value.find((note) => note.id === detailNote.value.id) || null;
  }
}
async function loadNotes({ showLoading = false } = {}) {
  const currentRequest = ++notesLoadSequence;
  if (showLoading) loading.value = true;
  errorMessage.value = '';

  try {
    const noteData = await request('/api/notes');
    if (currentRequest !== notesLoadSequence) return false;

    notes.value = noteData.notes;
    if (detailNote.value) {
      detailNote.value = noteData.notes.find((note) => note.id === detailNote.value.id) || null;
    }
    updateTagCountsFromNotes();
    return true;
  } catch (error) {
    if (currentRequest === notesLoadSequence) errorMessage.value = error.message;
    return false;
  } finally {
    if (currentRequest === notesLoadSequence) loading.value = false;
  }
}
async function loadTags() {
  const currentRequest = ++tagsLoadSequence;

  try {
    const tagData = await request('/api/tags');
    if (currentRequest !== tagsLoadSequence) return false;

    tags.value = tagData.tags;
    tagsErrorMessage.value = '';
    syncNoteTagsWithTagList();
    updateTagCountsFromNotes();
    return true;
  } catch (error) {
    if (currentRequest === tagsLoadSequence) tagsErrorMessage.value = error.message;
    return false;
  }
}
function closeCardMenu() {
  openMenuNoteId.value = null;
}
function toggleCardMenu(note) {
  openMenuNoteId.value = openMenuNoteId.value === note.id ? null : note.id;
}
function onGlobalPointerDown(event) {
  if (!event.target.closest?.('.card-menu')) closeCardMenu();
}
function addSearchHistory() {
  const value = search.value.trim();
  if (value) searchHistory.value = [value, ...searchHistory.value.filter((item) => item !== value)].slice(0, 5);
}
function toggleTagFilter(filter) {
  const nextFilter = String(filter);
  activeTag.value = activeTag.value === nextFilter ? 'all' : nextFilter;
}
function highlightParts(value) {
  const text = String(value ?? '');
  const query = search.value.trim();
  if (!query) return [{ text, match: false }];

  const source = text.toLowerCase();
  const target = query.toLowerCase();
  const parts = [];
  let cursor = 0;

  while (cursor < text.length) {
    const index = source.indexOf(target, cursor);
    if (index === -1) break;
    if (index > cursor) parts.push({ text: text.slice(cursor, index), match: false });
    parts.push({ text: text.slice(index, index + query.length), match: true });
    cursor = index + query.length;
  }

  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts.length ? parts : [{ text, match: false }];
}
function openNewNote() {
  detailNote.value = null;
  noteDraft.value = { id: null, title: '', content: '', tagIds: [], isPinned: false };
  editorOpen.value = true;
}
function openEdit(note) {
  closeCardMenu();
  detailNote.value = null;
  noteDraft.value = { id: note.id, title: note.title, content: note.content, tagIds: note.tags.map((tag) => tag.id), isPinned: note.is_pinned };
  editorOpen.value = true;
}
async function saveNote() {
  if (savingNote.value) return;
  const title = noteDraft.value.title.trim();
  if (!title) return notify('Add a title before saving.');

  savingNote.value = true;
  try {
    const payload = { title, content: noteDraft.value.content, tagIds: noteDraft.value.tagIds };
    if (noteDraft.value.id) {
      await request('/api/notes/' + noteDraft.value.id, { method: 'PATCH', body: JSON.stringify(payload) });
      notify('Note updated');
    } else {
      await request('/api/notes', { method: 'POST', body: JSON.stringify(payload) });
      notify('Note created');
    }
    editorOpen.value = false;
    await loadNotes();
  } catch (error) {
    notify(error.message);
  } finally {
    savingNote.value = false;
  }
}
async function togglePin(note) {
  if (pendingNoteIds.value.includes(note.id)) return;

  const wasPinned = Boolean(note.is_pinned);
  pendingNoteIds.value = [...pendingNoteIds.value, note.id];
  closeCardMenu();

  try {
    await request('/api/notes/' + note.id, {
      method: 'PATCH',
      body: JSON.stringify({ isPinned: !wasPinned })
    });
    await loadNotes();
    notify(wasPinned ? 'Removed from Pinned' : 'Pinned note');
  } catch (error) {
    notify(error.message);
  } finally {
    pendingNoteIds.value = pendingNoteIds.value.filter((id) => id !== note.id);
  }
}
async function deleteNote(note) {
  if (pendingNoteIds.value.includes(note.id)) return;
  if (!confirm('Delete this note? This cannot be undone.')) return;

  pendingNoteIds.value = [...pendingNoteIds.value, note.id];
  closeCardMenu();

  try {
    await request('/api/notes/' + note.id, { method: 'DELETE' });
    if (detailNote.value?.id === note.id) detailNote.value = null;
    selectedIds.value = selectedIds.value.filter((id) => id !== note.id);
    if (!selectedIds.value.length) selectionMode.value = false;
    await loadNotes();
    notify('Note deleted');
  } catch (error) {
    notify(error.message);
  } finally {
    pendingNoteIds.value = pendingNoteIds.value.filter((id) => id !== note.id);
  }
}
function toggleSelection(note) {
  if (!selectionMode.value) return;
  selectedIds.value = selectedIds.value.includes(note.id)
    ? selectedIds.value.filter((id) => id !== note.id)
    : [...selectedIds.value, note.id];
}
function startPress(note, event) {
  if (event.button !== 0 || event.target.closest('button, a, input, textarea, select')) return;

  pointerDown = true;
  pointerStart = { x: event.clientX, y: event.clientY };
  dragSelecting = false;
  clearTimeout(pressTimer);

  if (selectionMode.value) return;

  pressTimer = setTimeout(() => {
    if (!pointerDown) return;
    selectionMode.value = true;
    suppressClick = true;
    if (!selectedIds.value.includes(note.id)) {
      selectedIds.value = [...selectedIds.value, note.id];
    }
  }, 480);
}
function onPointerMove(event) {
  if (!pointerDown || !pointerStart) return;
  const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  if (distance < 10) return;

  clearTimeout(pressTimer);
  if (selectionMode.value) {
    dragSelecting = true;
    suppressClick = true;
    const card = event.target.closest?.('[data-note-id]');
    const noteId = Number(card?.dataset.noteId);
    const targetNote = visibleNotes.value.find((note) => note.id === noteId);
    if (targetNote) dragSelect(targetNote);
  }
}
function dragSelect(note) {
  if (!dragSelecting || !selectionMode.value || selectedIds.value.includes(note.id)) return;
  selectedIds.value = [...selectedIds.value, note.id];
}
function finishPointer() {
  if (!pointerDown) return;
  pointerDown = false;
  pointerStart = null;
  dragSelecting = false;
  clearTimeout(pressTimer);
  if (suppressClick) window.setTimeout(() => { suppressClick = false; }, 0);
}
function cancelPointer() {
  pointerDown = false;
  pointerStart = null;
  dragSelecting = false;
  suppressClick = false;
  clearTimeout(pressTimer);
}
function handleCardClick(note) {
  closeCardMenu();
  if (suppressClick) { suppressClick = false; return; }
  if (selectionMode.value) toggleSelection(note);
  else detailNote.value = note;
}
function selectVisible() {
  const ids = visibleNotes.value.map((note) => note.id);
  selectedIds.value = selectedVisible.value
    ? selectedIds.value.filter((id) => !ids.includes(id))
    : [...new Set([...selectedIds.value, ...ids])];
  selectionMode.value = selectedIds.value.length > 0;
}
function cancelSelection() { selectedIds.value = []; selectionMode.value = false; }
async function batchDelete() {
  if (deletingSelection.value || !selectedIds.value.length) return;
  const idsToDelete = [...selectedIds.value];
  if (!confirm('Delete ' + idsToDelete.length + ' selected notes? This cannot be undone.')) return;

  deletingSelection.value = true;
  try {
    const result = await request('/api/notes/batch-delete', {
      method: 'POST',
      body: JSON.stringify({ ids: idsToDelete })
    });
    notify(result.deletedCount + ' notes deleted');
    cancelSelection();
    await loadNotes();
  } catch (error) {
    notify(error.message);
  } finally {
    deletingSelection.value = false;
  }
}
function openTagEditor(tag = null) {
  editingTag.value = tag;
  tagDraft.value = tag ? { name: tag.name, color: tag.color } : { name: '', color: colors[tags.value.length % colors.length] };
  tagEditorOpen.value = true;
}
async function saveTag() {
  if (savingTag.value) return;
  const name = tagDraft.value.name.trim();
  if (!name) return notify('Enter a tag name.');

  savingTag.value = true;
  try {
    if (editingTag.value) {
      await request('/api/tags/' + editingTag.value.id, { method: 'PATCH', body: JSON.stringify({ name, color: tagDraft.value.color }) });
    } else {
      await request('/api/tags', { method: 'POST', body: JSON.stringify({ name, color: tagDraft.value.color }) });
    }
    tagEditorOpen.value = false;
    const refreshed = await loadTags();
    notify(refreshed ? (editingTag.value ? 'Tag updated' : 'Tag created') : 'Tag saved, but the tag section could not refresh.');
  } catch (error) {
    notify(error.message);
  } finally {
    savingTag.value = false;
  }
}
async function deleteTag(tag) {
  if (pendingTagIds.value.includes(tag.id)) return;
  if (!confirm('Delete the tag "' + tag.name + '"? Notes will remain.')) return;

  pendingTagIds.value = [...pendingTagIds.value, tag.id];
  try {
    await request('/api/tags/' + tag.id, { method: 'DELETE' });
    noteDraft.value.tagIds = noteDraft.value.tagIds.filter((id) => Number(id) !== Number(tag.id));
    if (activeTag.value === String(tag.id)) activeTag.value = 'all';
    const refreshed = await loadTags();
    notify(refreshed ? 'Tag deleted' : 'Tag deleted, but the tag section could not refresh.');
  } catch (error) {
    notify(error.message);
  } finally {
    pendingTagIds.value = pendingTagIds.value.filter((id) => id !== tag.id);
  }
}
function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}
function onKeydown(event) {
  if (event.key === 'Escape') {
    if (editorOpen.value) editorOpen.value = false;
    else if (detailNote.value) detailNote.value = null;
    else if (tagEditorOpen.value) tagEditorOpen.value = false;
    else if (selectionMode.value) cancelSelection();
    else if (tagManagerOpen.value) tagManagerOpen.value = false;
  }
}
onMounted(() => {
  loadNotes({ showLoading: true });
  loadTags();
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('pointerdown', onGlobalPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', cancelPointer);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('pointerdown', onGlobalPointerDown);
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', finishPointer);
  window.removeEventListener('pointercancel', cancelPointer);
  clearTimeout(toastTimer);
  clearTimeout(pressTimer);
});
</script>

<template>
  <main class="app-shell">
    <div class="topbar-fixed">
      <header class="topbar">
        <a class="brand" href="/" aria-label="四角星首页">
          <span class="brand-mark">✦</span>
          <span class="brand-copy"><strong>四角星</strong></span>
        </a>
        <button class="primary-button new-note-button" @click="openNewNote"><span>＋</span> New note</button>
      </header>
    </div>

    <section class="welcome-row">
      <div><h1>Thoughts, <span>in their place.</span></h1></div>
    </section>

    <section class="toolbar-panel">
      <div class="search-wrap">
        <span class="search-icon">⌕</span>
        <input v-model="search" @keydown.enter="addSearchHistory" placeholder="Search your notes..." aria-label="Search notes">
        <button v-if="search" class="clear-search" @click="search = ''" aria-label="Clear search">×</button>
      </div>
      <div v-if="searchHistory.length && search" class="search-history">
        <span>RECENT</span><button v-for="item in searchHistory" :key="item" @click="search = item">{{ item }}</button>
      </div>
      <div class="tag-heading"><button class="text-button" @click="tagManagerOpen = true">Manage tags <span>↗</span></button></div>
      <div class="tag-row" role="group" aria-label="Filter notes by tag">
        <button class="tag-chip all-filter" :class="{ active: activeTag === 'all' }" :aria-pressed="activeTag === 'all'" @click="activeTag = 'all'">
          <span>All notes</span><span class="tag-count">{{ notes.length }}</span>
        </button>
        <button class="tag-chip pin-filter" :class="{ active: activeTag === 'pinned' }" :aria-pressed="activeTag === 'pinned'" title="Click again to clear this filter" @click="toggleTagFilter('pinned')">
          <span class="pin-mark" aria-hidden="true">⌖</span><span>Pinned</span><span class="tag-count">{{ notes.filter(n => n.is_pinned).length }}</span>
        </button>
        <button v-for="tag in tags" :key="tag.id" class="tag-chip" :style="{ '--tag-color': tag.color }" :class="{ active: activeTag === String(tag.id) }" :aria-pressed="activeTag === String(tag.id)" title="Click again to clear this filter" @click="toggleTagFilter(tag.id)">
          <i class="tag-dot" :style="{ background: tag.color }"></i><span class="tag-name">{{ tag.name }}</span><span class="tag-count">{{ tag.note_count }}</span>
        </button>
        <button class="add-tag-chip" @click="openTagEditor()">＋ Add tag</button>
      </div>
      <p v-if="tagsErrorMessage" class="tag-refresh-error">Could not refresh tags: {{ tagsErrorMessage }} <button class="text-button" @click="loadTags">Retry</button></p>
    </section>

    <section class="notes-section">
      <div class="notes-heading">
        <div><h2>{{ activeTag === 'pinned' ? 'Pinned notes' : activeTag === 'all' ? 'Your notes' : (tags.find(t => String(t.id) === activeTag)?.name || 'Your notes') }} <span class="result-count">{{ filteredNotes.length }}</span></h2></div>
        <div class="view-controls">
          <template v-if="selectionMode">
            <button class="subtle-button" @click="selectVisible">{{ selectedVisible ? 'Unselect visible' : 'Select visible' }}</button>
            <span class="selected-count">{{ selectedIds.length }} selected</span>
            <button class="danger-button" :disabled="deletingSelection" @click="batchDelete">{{ deletingSelection ? 'Deleting...' : 'Delete selected' }}</button>
            <button class="icon-button" @click="cancelSelection" aria-label="Cancel selection">×</button>
          </template>
          <template v-else>
            <label class="page-size">Show <select v-model="pageSize"><option v-for="n in [2,4,6,8,10,12]" :key="n" :value="n">{{ n }}</option><option value="all">All</option></select></label>
            <div class="segmented"><button :class="{ active: viewMode === 'grid' }" @click="viewMode = 'grid'" aria-label="Grid view">▦</button><button :class="{ active: viewMode === 'list' }" @click="viewMode = 'list'" aria-label="List view">☷</button></div>
          </template>
        </div>
      </div>

      <div v-if="loading" class="empty-state"><div class="loader"></div><h3>Gathering your notes</h3><p>Connecting to your workspace...</p></div>
      <div v-else-if="errorMessage" class="empty-state"><span class="empty-icon">!</span><h3>Could not load your notes</h3><p>{{ errorMessage }}</p><button class="primary-button" @click="loadNotes({ showLoading: true })">Try again</button></div>
      <div v-else-if="!filteredNotes.length" class="empty-state"><span class="empty-icon">✧</span><h3>{{ search ? 'No matching notes' : 'A fresh page' }}</h3><p>{{ search ? 'Try another keyword or clear your search.' : 'Create your first note and let the ideas begin.' }}</p><button v-if="!search" class="primary-button" @click="openNewNote">Create a note <span>＋</span></button></div>
      <div v-else class="notes-grid" :class="{ 'list-view': viewMode === 'list' }">
        <article v-for="note in visibleNotes" :key="note.id" :data-note-id="note.id" class="note-card" :class="{ pinned: note.is_pinned, selected: selectedIds.includes(note.id) }"
          @click="handleCardClick(note)" @pointerdown="startPress(note, $event)" @pointerenter="dragSelect(note)">
          <div class="note-card-top"><span v-if="note.is_pinned" class="pin-label">⌖ PINNED</span><span v-else class="note-date">{{ formatDate(note.updated_at) }}</span>
            <div class="card-menu" @click.stop><button class="more-button" :aria-label="'Actions for ' + note.title" @click="toggleCardMenu(note)">···</button>
              <div v-if="openMenuNoteId === note.id" class="menu-popover"><button @click="detailNote = note; closeCardMenu()">Open</button><button @click="openEdit(note)">Edit</button><button :disabled="pendingNoteIds.includes(note.id)" @click="togglePin(note)">{{ note.is_pinned ? 'Unpin' : 'Pin' }}</button><button class="menu-danger" :disabled="pendingNoteIds.includes(note.id)" @click="deleteNote(note)">Delete</button></div>
            </div>
          </div>
          <h3><template v-for="(part, index) in highlightParts(note.title)" :key="index"><mark v-if="part.match" class="search-highlight">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></h3>
          <p class="note-excerpt"><template v-for="(part, index) in highlightParts(note.content || 'No additional text')" :key="index"><mark v-if="part.match" class="search-highlight">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></p>
          <div class="note-card-bottom"><div class="note-tags"><span v-for="tag in note.tags" :key="tag.id" class="mini-tag"><i :style="{ background: tag.color }"></i>{{ tag.name }}</span></div><span class="open-arrow">↗</span></div>
          <span v-if="selectionMode" class="selection-mark">{{ selectedIds.includes(note.id) ? '✓' : '' }}</span>
        </article>
      </div>
      <div v-if="!loading && pageSize !== 'all' && filteredNotes.length > pageSize" class="pagination"><button :disabled="page === 1" @click="page--">←</button><span>{{ page }} / {{ pageCount }}</span><button :disabled="page === pageCount" @click="page++">→</button></div>
    </section>


    <div v-if="editorOpen" class="modal-backdrop" @click.self="editorOpen = false">
      <section class="modal note-editor"><div class="modal-head"><div><h2>{{ noteDraft.id ? 'Edit note' : 'New note' }}</h2></div><button class="icon-button" @click="editorOpen = false">×</button></div>
        <label class="field-label">TITLE<input v-model="noteDraft.title" maxlength="120" placeholder="Give your note a title..."></label>
        <label class="field-label">CONTENT<textarea v-model="noteDraft.content" rows="8" maxlength="20000" placeholder="Start writing..."></textarea></label>
        <div class="field-label">TAGS<div class="tag-picker"><button v-for="tag in tags" :key="tag.id" class="tag-chip" :class="{ active: noteDraft.tagIds.includes(tag.id) }" @click="noteDraft.tagIds = noteDraft.tagIds.includes(tag.id) ? noteDraft.tagIds.filter(id => id !== tag.id) : [...noteDraft.tagIds, tag.id]"><i :style="{ background: tag.color }"></i>{{ tag.name }} <span>{{ noteDraft.tagIds.includes(tag.id) ? '✓' : '+' }}</span></button><span v-if="!tags.length" class="muted">Create tags to organize your notes.</span></div></div>
        <div class="modal-actions"><button class="subtle-button" @click="editorOpen = false">Cancel</button><button class="primary-button" :disabled="savingNote" :aria-busy="savingNote" @click="saveNote">{{ savingNote ? 'Saving...' : 'Save note' }} <span>↗</span></button></div>
      </section>
    </div>

    <div v-if="detailNote" class="modal-backdrop" @click.self="detailNote = null"><section class="modal detail-modal"><div class="modal-head detail-modal-head"><button class="icon-button" @click="detailNote = null">×</button></div><div class="detail-meta">{{ detailNote.is_pinned ? '⌖ PINNED · ' : '' }}{{ formatDate(detailNote.updated_at) }}</div><h2><template v-for="(part, index) in highlightParts(detailNote.title)" :key="index"><mark v-if="part.match" class="search-highlight">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></h2><p class="detail-content"><template v-for="(part, index) in highlightParts(detailNote.content || 'No additional text.')" :key="index"><mark v-if="part.match" class="search-highlight">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></p><div class="note-tags detail-tags"><span v-for="tag in detailNote.tags" :key="tag.id" class="mini-tag"><i :style="{ background: tag.color }"></i>{{ tag.name }}</span></div><div class="modal-actions"><button class="danger-button" @click="deleteNote(detailNote)">Delete</button><span class="spacer"></span><button class="subtle-button" @click="togglePin(detailNote)">{{ detailNote.is_pinned ? 'Unpin' : 'Pin' }}</button><button class="primary-button" @click="openEdit(detailNote)">Edit note</button></div></section></div>

    <div v-if="tagManagerOpen" class="modal-backdrop" @click.self="tagManagerOpen = false"><section class="modal tag-manager"><div class="modal-head"><div><h2>Manage tags</h2></div><button class="icon-button" @click="tagManagerOpen = false">×</button></div><div v-if="!tags.length" class="muted tag-empty">No tags yet. Create one to start organizing.</div><div v-for="tag in tags" :key="tag.id" class="managed-tag"><span class="tag-swatch" :style="{ background: tag.color }"></span><span class="managed-tag-name">{{ tag.name }}</span><span class="muted">{{ tag.note_count }} notes</span><button class="icon-button" @click="openTagEditor(tag)">✎</button><button class="icon-button danger-text" @click="deleteTag(tag)">×</button></div><div class="modal-actions"><button class="subtle-button" @click="tagManagerOpen = false">Done</button><button class="primary-button" @click="tagManagerOpen = false; openTagEditor()">＋ Create tag</button></div></section></div>

    <div v-if="tagEditorOpen" class="modal-backdrop tag-editor-layer" @click.self="tagEditorOpen = false"><section class="modal tag-editor"><div class="modal-head"><div><h2>{{ editingTag ? 'Edit tag' : 'New tag' }}</h2></div><button class="icon-button" @click="tagEditorOpen = false">×</button></div><label class="field-label">TAG NAME<input v-model="tagDraft.name" maxlength="24" placeholder="e.g. Ideas, Work, Personal"></label><div class="field-label">COLOR<div class="color-options"><button v-for="color in colors" :key="color" :style="{ background: color }" :class="{ chosen: tagDraft.color === color }" @click="tagDraft.color = color" :aria-label="'Choose ' + color"></button><input type="color" v-model="tagDraft.color" aria-label="Custom tag color"></div></div><div class="modal-actions"><button class="subtle-button" @click="tagEditorOpen = false">Cancel</button><button class="primary-button" :disabled="savingTag" :aria-busy="savingTag" @click="saveTag">{{ savingTag ? 'Saving...' : 'Save tag' }}</button></div></section></div>
    <transition name="toast"><div v-if="toast" class="toast-message">{{ toast }}</div></transition>
  </main>
</template>
