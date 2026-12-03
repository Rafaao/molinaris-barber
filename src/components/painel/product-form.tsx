import { saveProduct, stockAction } from '@/app/actions/admin';
import { ActiveCheck, Form, Submit } from '@/components/client';
import { moneyInput } from '@/lib/format';

export type Prod = { id: number; name: string; description: string; category: string; cost_cents: number; price_cents: number; qty: number; min_qty: number | null; image: string; features: string; active: number; show_public: number; featured: number };

export function ProductForm({ p, cats }: { p?: Prod; cats: string[] }) {
  return (
    <Form action={saveProduct} className="stack" reset={!p}>
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <div className="form-grid">
        <label className="f">Nome<input name="name" defaultValue={p?.name} required /></label>
        <label className="f">Categoria<input name="category" defaultValue={p?.category} list="cats-p" /><datalist id="cats-p">{cats.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label className="f">Custo (R$)<input name="cost" defaultValue={p ? moneyInput(p.cost_cents) : ''} inputMode="decimal" /></label>
        <label className="f">Preço de venda (R$)<input name="price" defaultValue={p ? moneyInput(p.price_cents) : ''} inputMode="decimal" required /></label>
        {!p && <label className="f">Quantidade inicial<input name="qty" type="number" min={0} defaultValue={0} /></label>}
        <label className="f">Estoque mínimo (vazio = padrão)<input name="min_qty" type="number" min={0} defaultValue={p?.min_qty ?? ''} /></label>
        <label className="f full">Descrição<textarea name="description" defaultValue={p?.description} /></label>
        <label className="f full">Destaques (um por linha, até 2)<textarea name="features" defaultValue={p?.features} placeholder={'Fixação forte\nEfeito seco'} style={{ minHeight: 54 }} /></label>
        <label className="f full">Imagem (PNG/JPG/WEBP até 2 MB)<input type="file" name="image" accept="image/png,image/jpeg,image/webp" /></label>
        {p?.image && <label className="c full"><input type="checkbox" name="removeImage" />Remover a imagem atual</label>}
        <ActiveCheck defaultChecked={p ? !!p.active : true} confirm="Desativar este produto? Ele sai da venda e da vitrine.">Ativo</ActiveCheck>
        <label className="c"><input type="checkbox" name="show_public" defaultChecked={p ? !!p.show_public : true} />Mostrar na vitrine</label>
        <label className="c"><input type="checkbox" name="featured" defaultChecked={!!p?.featured} />Destaque</label>
      </div>
      <Submit className="btn gold wide">Salvar produto</Submit>
    </Form>
  );
}
export function StockForm({ id, canNegative }: { id: number; canNegative: boolean }) {
  return (
    <Form action={stockAction} className="stack" reset>
      <input type="hidden" name="id" value={id} />
      <div className="form-grid">
        <label className="f">Movimento<select name="kind"><option value="entrada">Entrada (reposição)</option><option value="saida">Baixa (perda, uso interno)</option></select></label>
        <label className="f">Quantidade<input name="qty" type="number" min={1} defaultValue={1} required /></label>
        <label className="f full">Observação<input name="note" /></label>
        {canNegative && <label className="c full"><input type="checkbox" name="allow_negative" />Permitir estoque negativo (ação administrativa)</label>}
      </div>
      <Submit className="btn gold wide">Registrar</Submit>
    </Form>
  );
}
