# Decisões

## Tecnologia
Next.js + TypeScript, SQLite embutido no Node (`node:sqlite`), autenticação própria (senha com scrypt, sessão em cookie httpOnly). Roda no Windows sem banco externo.

## Qual referência vale quando há variações
- Celular: a série com o salão real (mais recente). Confirmação final: "Agendamento concluído", com calendário, editar, cancelar, WhatsApp e novo agendamento. "Confirmado" e "Tá marcado" são versões anteriores.
- Computador: barra lateral completa da tela de Configurações, igual em todas as páginas.
- Ficha do cliente: layout da variação com tags e estatísticas; as outras duas definem os estados (atrasado em vermelho, dentro da frequência em verde).
- Início: a versão com "Boa tarde, Rafa! 👊".
- Preços: os do fluxo de celular (Corte 45, Barba 30, Corte + Barba 65). São apenas demonstração.

## Imagens
Os fundos de cada tela (`public/img/telas`) são gerados das imagens de referência por `scripts/fundos.mjs` (apaga textos, cartões e botões; grava em `referencias/base`) e depois `scripts/marca.mjs` (repinta o nome). As miniaturas de serviços e produtos em `public/img` também são recortes e têm baixa resolução. Páginas sem referência usam o fundo da página inicial escurecido.
As fotos de pessoas em `public/img/demo` servem só para a demonstração; não use como se fossem clientes.
Fontes: Inter (texto), Saira (títulos do celular) e Caveat (frases manuscritas), instaladas localmente; são aproximações das fontes das imagens.

## Nome da barbearia
Passou a ser **Molinari's Barber** e o programa de pontos, **Molinari's Club**. O letreiro é um desenho vetorial próprio (`src/components/wordmark.tsx`). Nas fotos, o nome antigo foi repintado por `node scripts/marca.mjs`, a partir das cópias em `referencias/base` (a fonte das letras pintadas é a Bahnschrift do Windows). Se houver o arquivo oficial do logo, envie em Configurações. Nomes internos (arquivo do banco, cookie, backups) não mudaram, para não perder dados nem sessões.

## Fidelidade visual
As imagens de `referencias/` e `public/img/demo` ficam só no computador do dono (não vão para o GitHub). As diferenças tela a tela estão em referencias/COMPARACAO.md; as fotos que faltam, em referencias/FOTOS-NECESSARIAS.md.
O menu lateral segue a tela de Configurações (15 itens) em todas as páginas; o Assistente IA saiu do menu e fica no menu do usuário e em Configurações.

## Onde as telas diferem das imagens, de propósito
| Na imagem | No sistema | Motivo |
|---|---|---|
| Conversas e respostas do WhatsApp | Registro de conversas abertas; resposta marcada pela equipe | Não há integração; nada é inventado |
| Mensagens agendadas | Lembretes pendentes | Nada é enviado automaticamente |
| Envio em massa | Fila para abrir uma conversa por vez | Idem |
| Avaliação média (Rankings) | Ticket médio | Não existe coleta de avaliações |
| Taxa de conversão (Marketing) | % de novos por indicação | Não há métrica externa |
| 2FA "Ativada" | "Ativada" ou "Desativada" conforme a conta | Cada pessoa ativa em Minha conta |
| Dados "na nuvem" | Backup local | O banco fica no computador |
| Entrega rápida / pagamento seguro | Reserva e retirada pelo WhatsApp (textos editáveis) | Não há pagamento online |
| Insights prontos | Frases calculadas dos registros | Sem afirmações sem base |

## Regras de negócio (ajustáveis em Configurações)
- Horários: grade de 15 min (a demonstração usa 45), antecedência 60 min, até 60 dias, 3 horários futuros por telefone.
- Cancelar e remarcar pelo site até 3 horas antes.
- Frequência: média entre visitas em datas diferentes, com no mínimo 2. Sem isso aparece "sem dados".
- "Próximo": até 7 dias antes do retorno. "Em risco": mais de 7 dias de atraso. "Inativo/perdido": 90 dias.
- Recuperado: voltou depois de passar a frequência mais a tolerância.
- Faturamento = atendimentos concluídos. Lançamentos manuais aparecem só no caixa. Estorno mantém o histórico e desfaz caixa, estoque e pontos.
- Estoque negativo só com permissão e marcação explícita.
- Molinari's Club: 1 ponto por visita elegível; níveis e recompensas editáveis.
- Fuso: America/Sao_Paulo.

## Segurança
- Conta de cliente só com código gerado pela equipe e enviado ao WhatsApp dele (comprova o telefone sem SMS).
- Agendamento sem conta associa pelo telefone sem sobrescrever o cadastro. O link do agendamento é secreto e mostra só aquele horário.
- Permissões conferidas no servidor em páginas, ações e exportações.

## Não implementado
Envio automático ou API oficial do WhatsApp, pagamento online, métricas de redes sociais, cadastro de feriados automático (use Bloquear horário).
A recuperação de senha por e-mail existe para a equipe, mas só funciona com `RESEND_API_KEY` e `MAIL_FROM` configurados.

## Publicação com Docker (03/12/2026)
SQLite mantido: uma barbearia, uma instância, sem custo de banco separado. Dados numa pasta da VPS montada no container. Backup automático roda dentro do app. Caddy cuida do HTTPS.

## Planilha do Google (03/12/2026)
O pedido foi guardar os dados numa planilha privada sem contratar banco. O SQLite (arquivo local, sem contratação) continua como fonte, porque a planilha não tem transações nem garante horário ou cadastro único; os clientes são copiados para a planilha pelo servidor, em um só sentido.
