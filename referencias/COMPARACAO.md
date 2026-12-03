# Comparação visual

As 40 imagens originais estão em `referencias/originais`. As comparações lado a lado (original à esquerda, sistema à direita) ficam em `referencias/comparacao/<número>.jpg` (a pasta `antigas` guarda folhas de rodadas anteriores).

**A fidelidade não é total.** As diferenças abaixo continuam presentes.

## Diferenças que valem para várias telas
- **Nome e logo:** as imagens mostram "Rafão Barber"; o sistema mostra "Molinari's Barber", por pedido. O letreiro é um desenho vetorial próprio, não um logo oficial.
- **Nome pintado nas fotos:** é retoque digital. Em zoom se percebe; o letreiro grande do Club (28) tem outro desenho e proporção; o avental na tela 29 e os rótulos nas miniaturas de produtos ficam pouco nítidos.
- **Fontes:** Inter, Saira e Caveat são aproximações; há textos um pouco maiores ou menores e quebras diferentes.
- **Ícones:** formas próximas, não idênticas.
- **Imagens:** miniaturas em baixa resolução; áreas que ficavam atrás de textos e cartões foram preenchidas digitalmente (em 29 há manchas suaves perto do título e do letreiro).

## Refazer
Inicie o ambiente de comparação (dados das imagens e relógio fixo em 23/09/2027, pasta `data-ref`):

```powershell
node scripts/comparar-servidor.ts
```

Em outro terminal:

```powershell
node scripts/comparar.mjs
```

`node scripts/fluxos.mjs` testa os fluxos no navegador (altera `data-ref`; apague a pasta para recriar o cenário). Requer Google Chrome e `npm run build` antes.

## Fundos
Os fundos são gerados das próprias imagens originais, em dois passos, apagando só o que o sistema redesenha e repintando o nome antigo:

```powershell
node scripts/fundos.mjs
```

```powershell
node scripts/marca.mjs
```

Nesta rodada foram removidos dois restos que apareciam por baixo da interface: um risco divisório na tela do produto (6) e a borda clara do cartão na confirmação (21). Sob os cartões a área apagada fica em penumbra e aparece levemente quando o conteúdo é menor ou diferente do exemplo.

## Redimensionamento e conteúdo longo
19 telas do painel, 9 do site e 4 da área do cliente foram abertas em 360, 390, 768, 1024 e 1536 px (160 aberturas), com nomes, descrição e preço muito longos: sem rolagem lateral nem erro. Foram corrigidos o botão do carrinho (cortado com preço enorme) e os botões no cabeçalho dos cartões de Configurações. A conferência visual do alinhamento foi por amostra (início, serviços, produtos, área do cliente, clientes), não tela por tela. Não testado em aparelho físico.

## Telas comparadas (28)

| Nº | Tela | Diferenças que restam |
|---|---|---|
| 1 | Recuperação | Ordem de algumas linhas e contagens; textura do topo muito discreta |
| 2 | Clientes / CRM | Valores do histórico; ícone de colunas não existe; paginação mostra menos números; aba "Arquivados" e botão "Exportar CSV" que não existem na imagem |
| 3 | Agenda | Contagens (exemplo não tem falta) |
| 4 | Início | Menu único de 15 itens; gráfico com outra escala; blocos extras (mais vendidos) abaixo da dobra |
| 19 | Ficha do cliente | Estado "perto do retorno" pela data do exemplo; sem as variações 17 e 18 como telas separadas (são estados); cartões "Histórico de contato" e "Rafão Club" abaixo dos botões |
| 30 | Configurações | 2FA mostra o estado real da conta ("Desativada"/"Ativada"); backup local; blocos extras abaixo da dobra; "Salvar" visível |
| 31 | Rankings | "Ticket médio" no lugar de "Avaliação média"; ranking de frequência conforme o período |
| 32 | Relatórios | Números dos mini gráficos; sem "Pigmentação" no exemplo |
| 33 | WhatsApp | Textos honestos nos indicadores; sem conteúdo de respostas |
| 34 | Marketing | "% de indicação" no lugar de "taxa de conversão"; curva mensal diferente |
| 35 | Rafão Club | Cartão promocional menor; percentuais sem comparação inventada |
| 36 | Serviços | Quarto serviço inativo no exemplo; sem variação percentual de preço |
| 37 | Produtos | Miniaturas em baixa resolução; ícones de alguns cartões |
| 38 | Atendimento | Profissional e data dentro do resumo; opção "Dividir"; lista de recentes abaixo da dobra |
| 39 | Financeiro | Meses futuros vazios (sem barras cinzas); valores por forma e produto |
| 40 | Aniversariantes | Texto do benefício; contagem da semana |
| 16, 14, 15 | Site: início, produtos, serviços | Logo novo; altura do cabeçalho e posição do botão um pouco diferentes; em 15 a foto de Corte + Barba é a de perfil (a imagem 15 usa a do cliente reclinado); frases manuscritas do rodapé |
| 6 | Produto | Categorias são as dos produtos cadastrados; sem contador "0" no carrinho (não há carrinho); aviso de reserva |
| 13 | Escolha do serviço | Rodapé um pouco mais alto |
| 23 | Data | Tipografia e ícones um pouco diferentes |
| 24, 25 | Dados e revisão | Tipografia; campo de data é o do navegador; "Corrigir meus dados" e "Quem indicou"; "R$ 65,00" |
| 21 | Confirmação | Título um pouco menor e sem degradê; ícones de calendário; botões redondos e textos com poucos pixels de diferença; "reservado" em vez de "confirmado" |
| 27 | Área do cliente | Cartão sem o recorte no canto; datas do histórico do exemplo |
| 28 | Rafão Club (cliente), agora "Molinari's Club" | Letreiro grande repintado, mais estreito e sem a curvatura; textos um pouco maiores; a barra inferior aparece e a imagem não a tem |
| 29 | Aniversário | Quebra da frase (o nome novo é mais longo); título sem o degradê; manchas suaves no fundo; texto do avental pouco nítido |

## Imagens não comparadas como tela própria
5, 7–12 (versões antigas de celular, substituídas pela série com o salão real), 17, 18 (estados da ficha), 20 (variação do Início), 22 e 26 (variações da confirmação).

## Sem imagem de referência
Login, primeiro acesso, ativação, usuários, assistente IA, busca, listas "Meus agendamentos", perfil do cliente, vitrine completa, "A barbearia", janelas de cadastro e **o painel no celular/tablet** (verificado só quanto a funcionamento e rolagem lateral).
