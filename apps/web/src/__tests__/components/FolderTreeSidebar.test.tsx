import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FolderTreeSidebar } from '../../components/ui/FolderTreeSidebar';

describe('Integration (web) — FolderTreeSidebar', () => {
  const folders = [
    { id: 'f1', name: 'Planilhas de Treino' },
    { id: 'f2', name: 'Blocos de Força' },
  ];
  const items = [
    { id: 'p1', name: 'Upper / Lower', meta: '4x/sem · 48s', folderId: 'f1', active: true },
    { id: 'p2', name: 'Full Body 3x', meta: '3x/sem · 39s', folderId: 'f1', active: false },
    { id: 'p3', name: 'Treino Solto', meta: '4x/sem · 40s', folderId: null, active: false },
  ];

  it('renders 1-level folders, counts, active pill and allows collapsing/expanding folders', async () => {
    const user = userEvent.setup();
    const onSelectItem = vi.fn();
    const onCloseMobile = vi.fn();

    render(
      <FolderTreeSidebar
        title="Treinos"
        itemKind="workout"
        newItemLabel="Nova divisão"
        folders={folders}
        items={items}
        selectedItemId="p1"
        sidebarOpen
        mobileOpen={false}
        onCloseMobile={onCloseMobile}
        onSelectItem={onSelectItem}
        onCreateItem={vi.fn()}
        onCreateFolder={vi.fn()}
        onEditFolder={vi.fn()}
        onMoveItemToFolder={vi.fn()}
      />
    );

    expect(screen.getByText('Planilhas de Treino')).toBeInTheDocument();
    expect(screen.getByText('Upper / Lower')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getByText('Sem pasta (1)')).toBeInTheDocument();

    // Clicar em um item seleciona para visualização e fecha a gaveta mobile
    await user.click(screen.getByText('Full Body 3x'));
    expect(onSelectItem).toHaveBeenCalledWith('p2');
    expect(onCloseMobile).toHaveBeenCalledTimes(1);

    // Recolher pasta oculta filhos e mostra indicador de item ativo dentro da pasta
    const toggleFolderBtn = screen.getByRole('button', { name: /^Planilhas de Treino/i });
    await user.click(toggleFolderBtn);
    expect(screen.queryByText('Upper / Lower')).not.toBeInTheDocument();
    expect(screen.getByTitle('Contém item ativo')).toBeInTheDocument();

    // Expandir novamente restaura os filhos
    await user.click(toggleFolderBtn);
    expect(screen.getByText('Upper / Lower')).toBeInTheDocument();
  });

  it('supports creating items inside a folder, editing folders and drag-and-drop between folders and root', async () => {
    const user = userEvent.setup();
    const onCreateItem = vi.fn();
    const onCreateFolder = vi.fn();
    const onEditFolder = vi.fn();
    const onMoveItemToFolder = vi.fn();

    render(
      <FolderTreeSidebar
        title="Treinos"
        itemKind="workout"
        newItemLabel="Nova divisão"
        folders={folders}
        items={items}
        selectedItemId="p1"
        sidebarOpen
        mobileOpen={false}
        onCloseMobile={vi.fn()}
        onSelectItem={vi.fn()}
        onCreateItem={onCreateItem}
        onCreateFolder={onCreateFolder}
        onEditFolder={onEditFolder}
        onMoveItemToFolder={onMoveItemToFolder}
      />
    );

    await user.click(screen.getByTitle('Criar nova pasta'));
    expect(onCreateFolder).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTitle('Criar em "Planilhas de Treino"'));
    expect(onCreateItem).toHaveBeenCalledWith('f1');

    await user.click(screen.getByTitle('Editar pasta "Blocos de Força"'));
    expect(onEditFolder).toHaveBeenCalledWith({ id: 'f2', name: 'Blocos de Força' });

    // Arrastar item solto (p3) para dentro de "Blocos de Força" (f2)
    const itemNode = screen.getByText('Treino Solto').closest('[draggable="true"]')!;
    const folderDropZone = screen.getByText('Blocos de Força').closest('div.rounded-xl')!;
    const dt = { effectAllowed: '', dropEffect: '', setData: vi.fn() };

    fireEvent.dragStart(itemNode, { dataTransfer: dt });
    fireEvent.dragOver(folderDropZone, { dataTransfer: dt });
    fireEvent.drop(folderDropZone, { dataTransfer: dt });

    expect(onMoveItemToFolder).toHaveBeenCalledWith('p3', 'f2');

    // Arrastar item de pasta (p2) para "Sem pasta" (raiz = null)
    const folderItemNode = screen.getByText('Full Body 3x').closest('[draggable="true"]')!;
    const rootDropZone = screen.getByText('Sem pasta (1)').parentElement!;

    fireEvent.dragStart(folderItemNode, { dataTransfer: dt });
    fireEvent.dragOver(rootDropZone, { dataTransfer: dt });
    fireEvent.drop(rootDropZone, { dataTransfer: dt });

    expect(onMoveItemToFolder).toHaveBeenCalledWith('p2', null);
  });
});
