import { bulkActive } from '@/app/actions/admin';
import { Form, Submit } from '@/components/client';

/** Barra que aparece quando há itens marcados (os checkboxes apontam para este formulário). */
export function BulkActive({ table }: { table: 'services' | 'products' }) {
  return (
    <div className="bulkbar row">
      <Form action={bulkActive} id={`lote-${table}`} className="row"><input type="hidden" name="table" value={table} /><span className="muted">Itens marcados:</span><Submit className="btn sm" name="value" value="1">Ativar</Submit><Submit className="btn sm red" name="value" value="0" confirm="Desativar todos os itens marcados? O histórico é mantido.">Desativar</Submit></Form>
    </div>
  );
}
