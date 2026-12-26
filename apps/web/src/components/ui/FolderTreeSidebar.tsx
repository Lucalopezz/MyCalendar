import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Folder,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { useState } from 'react';

export interface FolderTreeFolder {
  id: string;
  name: string;
}

export interface FolderTreeItem {
  id: string;
  name: string;
  meta?: string;
  folderId: string | null;
  active: boolean;
  accentColor?: string;
}

export interface FolderTreeSidebarProps {
  title: string;
  itemKind: 'workout' | 'diet';
  newItemLabel: string;
  folders: FolderTreeFolder[];
  items: FolderTreeItem[];
  selectedItemId: string;
  sidebarOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectItem: (itemId: string) => void;
  onCreateItem: (folderId: string | null) => void;
  onCreateFolder: () => void;
  onEditFolder: (folder: FolderTreeFolder) => void;
  onMoveItemToFolder: (itemId: string, folderId: string | null) => void;
}

/**
 * Explorador em árvore (1 nível de profundidade) para organizar treinos ou dietas
 * em pastas e itens soltos na raiz. Funciona como barra lateral recolhível no desktop
 * e gaveta deslizante no celular, com suporte a arrastar e soltar entre pastas.
 */
export function FolderTreeSidebar({
  title,
  itemKind,
  newItemLabel,
  folders,
  items,
  selectedItemId,
  sidebarOpen,
  mobileOpen,
  onCloseMobile,
  onSelectItem,
  onCreateItem,
  onCreateFolder,
  onEditFolder,
  onMoveItemToFolder,
}: FolderTreeSidebarProps) {
  const [collapsedById, setCollapsedById] = useState<Record<string, boolean>>({});
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const validFolderIds = new Set(folders.map((f) => f.id));
  const itemsByFolder = new Map<string, FolderTreeItem[]>();
  const rootItems: FolderTreeItem[] = [];

  for (const item of items) {
    if (item.folderId && validFolderIds.has(item.folderId)) {
      const list = itemsByFolder.get(item.folderId) ?? [];
      list.push(item);
      itemsByFolder.set(item.folderId, list);
    } else {
      rootItems.push(item);
    }
  }

  const toggleFolder = (folderId: string) => {
    setCollapsedById((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const handleSelect = (itemId: string) => {
    onSelectItem(itemId);
    onCloseMobile();
  };

  const handleDropOnTarget = (targetFolderId: string | null) => {
    if (!draggedItemId) return;
    const item = items.find((i) => i.id === draggedItemId);
    if (item && (item.folderId ?? null) !== targetFolderId) {
      onMoveItemToFolder(draggedItemId, targetFolderId);
    }
    setDraggedItemId(null);
    setDragOverTarget(null);
  };

  const renderItemRow = (item: FolderTreeItem) => {
    const isSelected = item.id === selectedItemId;
    const isDragging = draggedItemId === item.id;
    return (
      <div
        key={item.id}
        draggable
        onDragStart={(e) => {
          setDraggedItemId(item.id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', item.id);
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDragOverTarget(null);
        }}
        onClick={() => handleSelect(item.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelect(item.id);
          }
        }}
        className={`group flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 transition select-none ${
          isSelected
            ? 'border-[var(--primary)]/50 bg-[var(--primary-soft)] text-[var(--primary)]'
            : 'border-transparent text-[var(--text)] hover:bg-[var(--bg-hover)]'
        } ${isDragging ? 'opacity-45' : ''}`}
      >
        <GripVertical
          className="hidden h-3.5 w-3.5 shrink-0 cursor-grab text-[var(--text-muted)] opacity-50 group-hover:opacity-100 lg:inline"
          aria-hidden="true"
        />

        {itemKind === 'workout' ? (
          <Dumbbell
            className={`h-4 w-4 shrink-0 ${
              isSelected ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
            }`}
          />
        ) : (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: item.accentColor || '#e67c00' }}
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{item.name}</span>
          </div>
          {item.meta && (
            <div
              className={`truncate text-[11px] tabular-nums ${
                isSelected ? 'text-[var(--primary)]/80' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.meta}
            </div>
          )}
        </div>

        {item.active && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success)]"
            title="Ativo atualmente"
          >
            <CheckCircle2 className="h-3 w-3" />
            Ativo
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`no-print flex w-[288px] max-w-[88vw] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-elevated)] transition-all ${
          mobileOpen
            ? 'fixed inset-y-0 left-0 z-50 shadow-2xl lg:static lg:shadow-none'
            : 'hidden'
        } ${sidebarOpen ? 'lg:flex' : 'lg:hidden'}`}
      >
        {/* Cabeçalho do explorador */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-light)] px-4 py-3">
          <span className="text-sm font-bold text-[var(--text)]">{title}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCreateFolder}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
              title="Criar nova pasta"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Pasta</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateItem(null)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
              title={newItemLabel}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden cursor-pointer"
              title="Fechar painel"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Árvore de pastas (1 nível) + raiz */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {folders.length > 0 && (
            <div className="space-y-1.5">
              {folders.map((folder) => {
                const folderItems = itemsByFolder.get(folder.id) ?? [];
                const isCollapsed = Boolean(collapsedById[folder.id]);
                const isDragOver = dragOverTarget === folder.id;
                const hasActiveInside = folderItems.some((i) => i.active);

                return (
                  <div
                    key={folder.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverTarget !== folder.id) setDragOverTarget(folder.id);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDragOverTarget((cur) => (cur === folder.id ? null : cur));
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnTarget(folder.id);
                    }}
                    className={`rounded-xl border transition ${
                      isDragOver
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="group flex min-h-[38px] items-center gap-1 rounded-xl px-2 py-1 hover:bg-[var(--bg-hover)]">
                      <button
                        type="button"
                        onClick={() => toggleFolder(folder.id)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        )}
                        {isCollapsed ? (
                          <Folder className="h-4 w-4 shrink-0 text-[var(--warn)]" />
                        ) : (
                          <FolderOpen className="h-4 w-4 shrink-0 text-[var(--warn)]" />
                        )}
                        <span className="truncate text-xs font-bold text-[var(--text)]">
                          {folder.name}
                        </span>
                        <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                          {folderItems.length}
                        </span>
                        {isCollapsed && hasActiveInside && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-[var(--success)]"
                            title="Contém item ativo"
                          />
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setCollapsedById((prev) => ({ ...prev, [folder.id]: false }));
                            onCreateItem(folder.id);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)] cursor-pointer"
                          title={`Criar em "${folder.name}"`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditFolder(folder)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text)] cursor-pointer"
                          title={`Editar pasta "${folder.name}"`}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="mt-1 ml-3 space-y-1 border-l border-[var(--border)] pl-2.5 pb-1">
                        {folderItems.length === 0 ? (
                          <div className="px-2 py-2 text-[11.5px] text-[var(--text-muted)]">
                            Pasta vazia — arraste um item ou clique em +
                          </div>
                        ) : (
                          folderItems.map(renderItemRow)
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Itens fora de pastas (raiz) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverTarget !== '__root__') setDragOverTarget('__root__');
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragOverTarget((cur) => (cur === '__root__' ? null : cur));
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnTarget(null);
            }}
            className={`space-y-1 rounded-xl border p-1 transition ${
              dragOverTarget === '__root__'
                ? 'border-dashed border-[var(--primary)] bg-[var(--primary-soft)]/40'
                : 'border-transparent'
            }`}
          >
            {folders.length > 0 && (
              <div className="px-2 pt-1 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Sem pasta ({rootItems.length})
              </div>
            )}

            {rootItems.length === 0 ? (
              folders.length > 0 ? (
                <div className="px-2 py-2 text-[11.5px] text-[var(--text-muted)]">
                  Arraste aqui para remover de uma pasta.
                </div>
              ) : (
                <div className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
                  Nenhum item cadastrado ainda.
                </div>
              )
            ) : (
              rootItems.map(renderItemRow)
            )}
          </div>
        </div>

        {/* Dica discreta no rodapé */}
        <div className="border-t border-[var(--border-light)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
          Clique para visualizar sem alterar o ativo. Arraste itens ou use o seletor de pasta no
          cabeçalho para organizar.
        </div>
      </aside>
    </>
  );
}
