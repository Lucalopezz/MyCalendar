import { Modal } from '../ui/Modal';
import { WeightTrackerPanel } from './WeightTrackerPanel';

export interface WeightModalProps {
  open: boolean;
  onClose: () => void;
  onWeightSynced?: (latestWeightKg: number) => void;
}

/**
 * Modal dedicado ao monitoramento diário de peso (gráfico de tendência,
 * registro rápido em jejum/observações e importação em lote).
 */
export function WeightModal({ open, onClose, onWeightSynced }: WeightModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Monitoramento de peso"
      subtitle="Acompanhe sua tendência real pela média de 7 dias e registre pesagens ou observações do dia anterior."
      maxWidth="max-w-3xl"
    >
      <WeightTrackerPanel onWeightSynced={onWeightSynced} />
    </Modal>
  );
}
