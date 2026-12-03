# Checklist de publicação — Molinari's Barber (antes "Rafão Barber")

> **Para publicar com Docker numa VPS, o roteiro atual é o `DEPLOY-PABLO.md`**, que substitui os "Passos para publicar" abaixo. Já foram feitos: Dockerfile, Compose, Caddy, backup automático dentro do app e pacote sem dados. Falta executar o Docker pela primeira vez, na VPS.

Análise feita em **03/12/2026**. Atualizado no mesmo dia, depois dos ajustes de código da seção 2.2.
O nome do sistema já é **Molinari's Barber**. Nomes internos (arquivo `rafao.db`, cookies `rafao_*`) continuam antigos e não precisam mudar.

**Situação em uma frase:** o sistema funciona no seu computador, mas **ainda não está pronto para clientes reais na internet**. Faltam hospedagem, cadastro real, backup automático com cópia externa, aviso de privacidade e a publicação em si.

## Estado verificado

| Item | Resultado |
|---|---|
| Tecnologia | Next.js 16.5.0, React 19, SQLite pelo `node:sqlite`, exige Node.js 24 ou mais novo |
| Testes de regras, tipos e compilação | 25/25, sem erro de tipos, compilação concluída (03/12/2026) |
| Fluxos no navegador | 29/29 depois da atualização das dependências e da planilha; 160 aberturas de tela sem erro, rolagem lateral ou bloqueio pela política de conteúdo |
| Banco real (`data/rafao.db`) | Fica só no computador do dono; não vai para o GitHub nem para o pacote |
| Dados da barbearia | Nome, telefone, e-mail, endereço, cidade e slogan preenchidos; **sem Instagram e sem logo enviado** |
| Imagens enviadas | Nenhuma ainda (`data/uploads` não existe) |
| Backups | Só cópias manuais em `data/backups`, no mesmo disco do banco |
| Arquivos de segredo | Só existe `.env.example`; não há `.env.local` |
| Controle de versão | A pasta **não é um repositório Git** |
| `npm audit` | Nenhuma vulnerabilidade depois do `npm audit fix` (03/12/2026) |
| Google Sheets | Cópia dos clientes implementada e testada com um Google simulado; **ligação real ainda não testada** (depende da sua credencial) |
| Não verificado | Teste de carga, celular físico, Linux, uso de memória |

---

## 1. O que já está pronto

- [x] Site público, agendamento, remarcação e cancelamento pelo cliente, arquivo de calendário.
- [x] Área do cliente com ativação por código gerado pela equipe.
- [x] Painel: agenda, clientes, atendimentos, serviços, produtos e estoque, financeiro, recuperação, aniversários, Molinari's Club, marketing, WhatsApp (abertura manual), relatórios, rankings, usuários, configurações.
- [x] Perfis Administrador, Gestor, Barbeiro, Recepção e Cliente, com permissão conferida no servidor.
- [x] Senhas com `scrypt` e sal; sessão em cookie `HttpOnly`/`SameSite=Lax`, com token guardado só como resumo (hash), válida por 14 dias.
- [x] Bloqueio após 6 senhas erradas em 15 minutos (por login) e limite para códigos de redefinição.
- [x] Verificação em duas etapas para a equipe (precisa ser ativada por usuário).
- [x] Primeiro administrador criado com código de instalação lido do servidor; nenhuma conta fixa no código.
- [x] Upload de imagem limitado a 2 MB, PNG/JPG/WEBP, com conferência do conteúdo e nome aleatório.
- [x] Migrações do banco aplicadas automaticamente; conflito de horário tratado em transação.
- [x] Fuso fixo `America/Sao_Paulo` (o servidor pode estar em outro país).
- [x] Cópia consistente do banco (`npm run backup` e botão no painel); download restrito por permissão.
- [x] Exportação CSV protegida contra fórmulas.
- [x] Cabeçalhos `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Content-Security-Policy` e `Strict-Transport-Security`.
- [x] Limites por endereço guardados no banco (valem após reiniciar): agendamentos, pedidos de código e tentativas de senha.
- [x] Cookies de sessão e de agendamento marcados `Secure` quando `COOKIE_SECURE=1`.
- [x] Backup leva as imagens (`backups/uploads`) e há comando de restauração (`npm run restaurar`), testado com dados de teste neste computador.
- [x] Ícone da aba e do celular.
- [x] Cópia opcional dos clientes para uma planilha privada do Google Sheets, pelo servidor, sem repetir linhas (configuração no README).
- [x] Chaves de IA e e-mail lidas só no servidor.

---

## 2. O que precisa ser feito antes de publicar

### 2.1 Obrigatório (bloqueia o lançamento)

- [ ] **Escolher hospedagem com disco persistente** (seção "Banco e imagens").
- [x] Backup automático diário (ligado no Docker).
- [ ] **Cópia dos backups fora do servidor.**
- [ ] **Testar a restauração no servidor final** (passo 8).
- [ ] **Publicar com HTTPS e `COOKIE_SECURE=1`.**
- [ ] **Aviso de privacidade (LGPD).** O sistema coleta nome, WhatsApp, nascimento e histórico, e não tem página de privacidade, texto de consentimento nem exclusão definitiva de cliente (só arquivamento). Definir texto, contato do responsável e como atender pedidos de exclusão. Recomendo revisão jurídica.
- [ ] **Cadastro real:** barbeiros, serviços (preço e duração), produtos e estoque; conferir horários, folgas, regras de agendamento (hoje: grade de 15 min, antecedência de 60 min, cancelamento até 3 h, 3 horários futuros por telefone), Club e aniversário.
- [ ] **Imagens:** os fundos e miniaturas vieram das imagens de referência; não há confirmação de que mostrem o seu salão ou de que você possa usá-los publicamente. Confirmar o direito de uso ou trocar por fotos próprias. Retirar `public/img/demo` (fotos de pessoas usadas só na demonstração, acessíveis por endereço direto) — a demonstração deixa de funcionar sem elas.
- [ ] **Não carregar dados de demonstração** no banco de produção (`npm run demo`).
- [ ] **Verificação em duas etapas** no administrador (em Minha conta).
- [ ] **Não expor o servidor de desenvolvimento** (`npm run dev`). Produção usa `npm run build` e `npm run start`.

### 2.2 Código e infraestrutura

Feito em 03/12/2026:
- [x] O endereço do visitante vem do **último** item de `x-forwarded-for` (o acrescentado pelo seu proxy); `PROXY_HOPS` para mais de um proxy.
- [x] Bloqueio de senha: 6 erros do mesmo endereço no mesmo login, 30 do mesmo endereço ou 48 no mesmo login, em 15 minutos. Um estranho já não trava o dono da conta com poucas tentativas.
- [x] Cookie `rafao_ag` com `Secure`, cabeçalhos de segurança, backup com imagens, restauração, `.claude/` fora do Git e ícones.

Ainda falta:
- [ ] **Proxy:** o sistema não pode ficar exposto direto à internet, senão o visitante escolhe o próprio endereço. Na plataforma escolhida, conferir o cabeçalho e ajustar `PROXY_HOPS`.
- [ ] **Agendamento falso:** continua sem confirmação do telefone nem CAPTCHA (depende de serviço externo ou de decisão sua). Há limite de 20 por hora por endereço e 3 futuros por telefone.
- [x] **Dependências:** `npm audit fix` aplicado e testado.
- [ ] A política de conteúdo permite scripts embutidos (`unsafe-inline`), exigência do Next sem *nonce*; pode ser endurecida depois.
- [ ] Criar repositório Git **privado**. Considere excluir `referencias/` (41 MB, não usado em produção). Confira `git status` antes do primeiro envio.
- [ ] Teste completo no endereço final, em celular real (Android e iPhone): agendar, remarcar, cancelar, ativar cliente, entrar com cada perfil, enviar foto, abrir WhatsApp, baixar calendário.
- [ ] **Teste de persistência:** cadastrar um cliente de teste com foto, reiniciar o servidor, publicar uma atualização e conferir se os dois continuam.

---

## Banco e imagens continuam salvos?

Tudo o que é dado fica na pasta indicada por `DATA_DIR` (padrão `data/`): `rafao.db` (mais `-wal` e `-shm`), `uploads/`, `backups/` e o código de instalação. **Fotos e logo enviados seguem a mesma regra do banco.** As imagens de `public/img` fazem parte do código e voltam a cada publicação.

**Requisitos do projeto:** Node.js 24+, um processo contínuo, **uma única instância** e disco persistente montado em `DATA_DIR`. O `node:sqlite` aparece na documentação do Node 24 como *release candidate* (a partir da 24.15), não como estável definitivo.

| Opção | Reinício | Atualização | Compatível? | Observações verificadas |
|---|---|---|---|---|
| **VPS** (servidor Linux próprio) | Mantém | Mantém, se `DATA_DIR` ficar fora da pasta do código | **Sim** | Apagar, recriar ou reinstalar o servidor perde o disco |
| **Render** com disco pago | Mantém só o que está no caminho do disco | Idem | **Sim, com condições** | Uma instância; publicação com alguns segundos fora do ar; disco indisponível na compilação e no pré-deploy; cópia diária do disco guardada 7 dias; regiões com disco listadas: Oregon, Ohio, Virgínia, Frankfurt, Singapura |
| Render sem disco (ou gratuito) | **Perde** | **Perde** | **Não** | |
| **Railway** com volume | A documentação chama de armazenamento permanente | Não afirma literalmente "sobrevive a novo deploy": **testar** | **Provável** | Volume só montado na execução; Hobby até 5 GB; backups do volume disponíveis; apagar o volume apaga os backups; região na América do Sul não confirmada |
| **Fly.io** com volume | Mantém | Mantém | **Sim, com condições** | Volume preso a uma máquina, sem replicação; cópias diárias guardadas 5 dias (ajustável) |
| **Vercel** (serverless) | — | **Perde gravações** | **Não** | A própria Vercel informa que SQLite local não é suportado |
| Outras serverless, ou hospedagem compartilhada comum | — | — | **Não presumir** | Só usar com confirmação escrita de Node 24, processo contínuo e disco preservado entre publicações |

Cópias automáticas do provedor **não substituem** o backup fora dele.

### Recomendação (depois da checagem acima)
- **Com alguém para cuidar de um servidor Linux:** VPS no Brasil (por exemplo Hostinger KVM 1; confirmar o datacenter brasileiro na compra) ou AWS Lightsail em São Paulo. Controle total e backup agendado simples.
- **Sem ninguém para isso:** plataforma gerenciada (Render ou Railway) com disco/volume. Menos manutenção, mas o servidor fica fora do Brasil (ou sem região brasileira confirmada) e o backup automático para fora **precisa ser desenvolvido**.

---

## Passos para publicar (caminho VPS com Ubuntu)

Substitua `seudominio.com.br`. Os comandos rodam **no servidor**, salvo indicação. Este roteiro ainda **não foi executado**; valide cada passo.

### Passo 1 — Preparar o projeto (no seu computador)
1. Tratar os itens pendentes de 2.2 e enviar o código a um repositório Git privado.
2. Parar o servidor local e gerar uma cópia do banco: `npm run backup`.

### Passo 2 — Servidor
1. Contratar VPS com Ubuntu 24.04 e, como estimativa, 2 GB de RAM ou mais (a compilação consome memória; não medi o mínimo).
2. Entrar por chave SSH; depois de confirmar que a chave funciona, desativar a entrada por senha.
3. Firewall: `ufw allow OpenSSH`, `ufw allow 80`, `ufw allow 443`, `ufw enable`. A porta 3000 não deve ficar aberta.
4. Instalar atualizações, Git, Node.js 24 (24.15 ou mais novo) e Caddy, pelos instaladores oficiais. Conferir `node -v`.

### Passo 3 — Pastas e código
```bash
sudo adduser --system --group --home /opt/molinaris molinaris
sudo mkdir -p /opt/molinaris/app /var/lib/molinaris
sudo chown -R molinaris:molinaris /opt/molinaris /var/lib/molinaris
sudo chmod 700 /var/lib/molinaris
sudo -u molinaris git clone ENDERECO_DO_REPOSITORIO /opt/molinaris/app
cd /opt/molinaris/app
sudo -u molinaris npm ci
sudo -u molinaris npm run build
```
Não use `--omit=dev`: a compilação precisa do TypeScript. Para repositório privado, use uma chave de implantação somente leitura.

### Passo 4 — Variáveis e chaves
Criar `/etc/molinaris.env`:
```ini
DATA_DIR=/var/lib/molinaris
COOKIE_SECURE=1
# opcionais, preencher só no servidor:
# GOOGLE_SHEETS_ID=
# GOOGLE_SERVICE_ACCOUNT_FILE=/etc/molinaris-planilha.json
# ANTHROPIC_API_KEY=
# AI_MODEL=
# RESEND_API_KEY=
# MAIL_FROM=
```
```bash
sudo chown root:molinaris /etc/molinaris.env
sudo chmod 640 /etc/molinaris.env
```
Se usar a planilha, copie o arquivo da chave para `/etc/molinaris-planilha.json` com o mesmo dono e permissão (`root:molinaris`, `640`). O servidor precisa conseguir acessar `googleapis.com`.

Nunca defina `DEMO_NOW` nem `DATA_DIR=data-ref` (são do ambiente de comparação).

### Passo 5 — Dados (escolha um)
- **Levar o banco atual:** copiar com `scp` o arquivo mais novo de `data/backups` para `/var/lib/molinaris/rafao.db` (e a pasta `uploads`, se existir). Não copiar `-wal`/`-shm`. Ajustar o dono: `sudo chown -R molinaris:molinaris /var/lib/molinaris`.
- **Começar vazio:** após o passo 7, abrir `https://seudominio.com.br/configurar`, ler o código com `sudo cat /var/lib/molinaris/codigo-instalacao.txt` e criar o administrador **imediatamente**.

### Passo 6 — Serviço que liga sozinho
Criar `/etc/systemd/system/molinaris.service`:
```ini
[Unit]
Description=Molinari's Barber
After=network.target

[Service]
User=molinaris
WorkingDirectory=/opt/molinaris/app
EnvironmentFile=/etc/molinaris.env
ExecStart=/usr/bin/npm run start -- -H 127.0.0.1 -p 3000
Restart=always

[Install]
WantedBy=multi-user.target
```
Confirmar o caminho com `which npm`. Depois: `sudo systemctl daemon-reload` e `sudo systemctl enable --now molinaris`. Registros: `journalctl -u molinaris -f`.

### Passo 7 — Domínio e HTTPS
1. Registrar o domínio no Registro.br (com o CPF/CNPJ do dono da barbearia).
2. Na zona DNS: registro `A` de `@` e de `www` para o IP do servidor (`AAAA` só se o IPv6 estiver configurado).
3. `/etc/caddy/Caddyfile`:
```
seudominio.com.br {
    reverse_proxy 127.0.0.1:3000
}
www.seudominio.com.br {
    redir https://seudominio.com.br{uri} permanent
}
```
4. `sudo systemctl reload caddy`. O Caddy obtém e renova o certificado gratuito sozinho, quando o DNS já aponta e as portas 80/443 estão abertas. Pela configuração padrão ele repassa o domínio original e não aceita `x-forwarded-for` vindo do visitante: confirme no teste.
5. Conferir: cadeado no navegador, `http://` redirecionando, cookie `rafao_sessao` com `Secure`, formulários funcionando.

### Passo 8 — Backup e restauração
1. Script diário (como usuário `molinaris`, agendado no `cron` ou em um timer do systemd). Os comandos leem `.env.local`, mas **não** `/etc/molinaris.env`; carregue esse arquivo, senão o backup usa a pasta errada:
```bash
set -a; . /etc/molinaris.env; set +a
cd /opt/molinaris/app && npm run backup
```
2. Enviar a pasta `backups/` inteira (bancos e `backups/uploads`) para outro serviço (por exemplo com `rclone`, com criptografia). Os backups contêm dados pessoais e segredos das duas etapas.
3. Retenção sugerida: 14 diários no servidor; fora dele, 30 diários e 12 mensais. Apagar antigos só depois de confirmar a cópia externa.
4. Ser avisado quando o backup falhar.
5. **Restauração** (com o sistema parado):
```bash
sudo systemctl stop molinaris
cd /opt/molinaris/app
sudo -u molinaris sh -c 'set -a; . /etc/molinaris.env; set +a; npm run restaurar'
sudo -u molinaris sh -c 'set -a; . /etc/molinaris.env; set +a; npm run restaurar -- NOME_DA_COPIA --confirmar'
sudo systemctl start molinaris
```
O primeiro `restaurar` só lista as cópias. O segundo confere a integridade, guarda o banco atual como nova cópia e recoloca banco e imagens. Para uma cópia vinda de fora, coloque o arquivo e a pasta `uploads` juntos e informe o caminho. Depois, conferir agenda, clientes, caixa e fotos.
6. Fazer esse teste antes do lançamento e repetir a cada poucos meses.

### Passo 9 — Atualizações futuras
1. Rodar o backup. 2. `sudo systemctl stop molinaris`. 3. `git pull`, `npm ci`, `npm run build` (como `molinaris`). 4. `sudo systemctl start molinaris`. 5. Testar.
Há alguns minutos fora do ar; atualize fora do expediente. Migrações do banco não têm "desfazer": para voltar, use o código anterior **e** o backup.

### Caminho alternativo: plataforma gerenciada (Render ou Railway)
1. Conectar o repositório privado; serviço **pago**, uma instância, Node 24.
2. Criar disco/volume (por exemplo em `/var/data`) e definir `DATA_DIR` com o mesmo caminho **antes** do primeiro uso.
3. Compilação `npm ci && npm run build`; início `npm run start`. Garantir que as dependências de desenvolvimento sejam instaladas na compilação.
4. Cadastrar variáveis no painel de segredos, com `COOKIE_SECURE=1` e o `PROXY_HOPS` correto para a plataforma.
5. Adicionar o domínio no painel e criar os registros DNS que ele indicar; confirmar o certificado HTTPS.
6. Ler o código de instalação pelo terminal do serviço (no Render, tarefas avulsas não enxergam o disco).
7. Resolver o backup externo (precisa de desenvolvimento: o sistema não tem agendador interno) e fazer o teste de persistência.

---

## Proteção das chaves

- [ ] Chaves só no servidor (arquivo restrito ou painel de segredos); nunca no código, no Git, em conversa ou em captura de tela.
- [ ] Nunca usar o prefixo `NEXT_PUBLIC_` em segredo.
- [ ] Uma chave exclusiva para produção, com limite de gasto no provedor.
- [ ] Verificação em duas etapas nas contas de hospedagem, domínio, Git, e-mail, IA e backup.
- [ ] Se uma chave vazar: revogar, gerar outra, atualizar o servidor e reiniciar.
- [ ] Guardar em gerenciador de senhas: acessos, chave SSH e senha da criptografia do backup (sem ela o backup é inútil).
- [ ] Um usuário por pessoa; desativar quem sair.
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` só é necessária com várias instâncias, o que este projeto não usa.

---

## 3. O que depende de contratar ou configurar um serviço

| Serviço | Necessário para lançar? | O que fazer |
|---|---|---|
| Hospedagem com disco persistente | **Sim** | Ver tabela de compatibilidade |
| Domínio `.com.br` | **Sim**, na prática | Registro.br |
| Certificado HTTPS | **Sim** | Gratuito (Caddy/Let's Encrypt ou incluído na plataforma) |
| Armazenamento externo de backup | **Sim** | Contratar e configurar |
| WhatsApp da barbearia | **Sim** | Número real em Configurações; envio é manual, sem custo de integração |
| Google Sheets (cópia dos clientes) | Não | Conta de serviço, API ativada e planilha compartilhada; a API não tem custo adicional (limite de uso por minuto) |
| E-mail (Resend) | Não | Conta, domínio verificado, `RESEND_API_KEY`, `MAIL_FROM`; só para recuperar senha da equipe. Sem isso o administrador gera o código. Envio real ainda **não testado** |
| IA (Anthropic) | Não | `ANTHROPIC_API_KEY` e créditos; `AI_MODEL` opcional. Só testado **sem** chave |
| WhatsApp Business Platform (envio automático) | Não | Conta oficial, aprovação de modelos e **desenvolvimento** |
| Pagamento online | Não | Escolher meio de pagamento e **desenvolver** |
| Métricas de redes sociais | Não | Integração oficial a **desenvolver** |
| Monitor de disponibilidade | Recomendado | Aviso quando o site cair |

---

## 4. O que pode ficar para depois do lançamento

- Pagamento online, carrinho e entrega.
- Envio automático e lembretes pelo WhatsApp.
- Assistente IA e recuperação de senha por e-mail.
- Métricas externas de redes sociais.
- Feriados automáticos (hoje: bloqueio manual).
- Restauração pelo painel e backup agendado dentro do sistema (o agendamento externo precisa existir **antes**).
- Logo oficial, fontes originais, fotos profissionais (desde que o direito de uso das atuais esteja resolvido).
- Acabamento visual restante (veja `referencias/COMPARACAO.md`).
- SEO: `sitemap`, `robots`, perfil no Google; instalação como aplicativo.
- Migração para banco gerenciado, só se for preciso ter várias instâncias.

---

## 5. Custos

Valores consultados em 03/12/2026. Preços mudam; confirme na compra. Valores em dólar **não incluem câmbio, IOF nem impostos**.

### Conhecidos

| Item | Mensal | Anual | Observação |
|---|---|---|---|
| Hostinger VPS KVM 1 (4 GB) | R$ 29,99 promocional | R$ 359,88 (cobrado R$ 719,76 por 24 meses, antecipado) | Renovação R$ 59,99/mês (R$ 719,88/ano) |
| Hostinger VPS KVM 2 (8 GB) | R$ 42,99 promocional | R$ 515,88 (R$ 1.031,76 por 24 meses) | Renovação R$ 77,99/mês |
| AWS Lightsail 1 GB / 2 GB | US$ 7 / US$ 12 | US$ 84 / US$ 144 | Tabela geral; preço de São Paulo não confirmado e a franquia de tráfego lá é metade. Cópias: US$ 0,05 por GB/mês |
| Render 512 MB + disco de 1 GB | US$ 7,25 | US$ 87 | Não medi se 512 MB bastam |
| Render 2 GB + disco de 1 GB | US$ 25,25 | US$ 303 | Disco: US$ 0,25 por GB/mês |
| Railway Hobby | a partir de US$ 5 | a partir de US$ 60 | Inclui US$ 5 de uso. Memória cerca de US$ 10/GB·mês, CPU US$ 20/vCPU·mês, volume US$ 0,15/GB·mês; o total depende do uso |
| Fly.io 1 GB + volume de 1 GB | cerca de US$ 6,85 | cerca de US$ 82 | Preço das regiões mais baratas dos EUA; **São Paulo não confirmado**; tráfego e cópias à parte |
| Domínio `.com.br` | — | R$ 40 | Valor citado pela imprensa/mercado; a página oficial não pôde ser lida: confirmar no registro.br |
| HTTPS | R$ 0 | R$ 0 | |
| Google Sheets API (opcional) | R$ 0 | R$ 0 | Sem custo adicional segundo a documentação; o espaço usa a sua conta Google |
| Resend (opcional) | US$ 0 até 3.000 e-mails/mês (100/dia); Pro US$ 20 | — | |
| IA (opcional), por milhão de tokens entrada/saída | Opus 5.5 (padrão): US$ 4 / 20 · Sonnet 5.5: US$ 2 / 10 | — | Estimativa, não medida: um pedido com 2 mil tokens de entrada e mil de saída no Opus 5.5 custa cerca de US$ 0,03 |

**Exemplo básico (VPS KVM 1 + domínio), sem backup externo:** cerca de R$ 400/ano no contrato inicial de 24 meses (pago antecipado) e cerca de R$ 760/ano na renovação.

### A cotar
- Armazenamento externo de backup (e eventual faixa gratuita do serviço escolhido).
- Desenvolvedor ou técnico: pendências da seção 2, publicação e manutenção mensal.
- Revisão jurídica do aviso de privacidade.
- Fotos próprias e logo oficial.
- WhatsApp Business Platform: cobrança por mensagem e eventual intermediário, mais a integração.
- Meio de pagamento: taxas por transação, mais a integração.
- E-mail profissional no domínio, chip ou número dedicado, monitoramento pago.
- Preços de São Paulo (Lightsail, Fly.io).

---

## Ordem sugerida
1. Escolher o caminho (VPS ou plataforma) e quem fará a manutenção.
2. Resolver imagens e aviso de privacidade.
3. Pendências de 2.2 e repositório privado.
4. Registrar domínio, publicar, ativar HTTPS e duas etapas.
5. Configurar backup externo e **testar a restauração** e a persistência.
6. Cadastrar os dados reais e testar em celulares.
7. Abrir para poucos clientes por alguns dias antes de divulgar.

## Fontes
- Next.js, hospedagem própria: `node_modules/next/dist/docs/app/guides/self-hosting.md`
- [Node.js 24, node:sqlite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- [Render, discos](https://render.com/docs/disks) e [preços](https://render.com/pricing)
- [Railway, volumes](https://docs.railway.com/volumes), [backups](https://docs.railway.com/volumes/backups) e [preços](https://railway.com/pricing)
- [Fly.io, volumes](https://docs.fly.io/volumes/overview) e [preços](https://docs.fly.io/about/pricing)
- [Vercel, SQLite](https://vercel.com/kb/guide/is-sqlite-supported-in-vercel)
- [AWS Lightsail, planos](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html) e [preços](https://aws.amazon.com/lightsail/pricing/)
- [Hostinger Brasil, VPS](https://www.hostinger.com/br/servidor-vps)
- [Google Sheets API, limites e custo](https://developers.google.com/workspace/sheets/api/limits) e [conta de serviço](https://developers.google.com/identity/protocols/oauth2/service-account)
- [Resend, preços](https://resend.com/pricing)
- [Anthropic, preços](https://platform.claude.com/docs/en/about-claude/pricing)
- [Domínio .br por R$ 40 (Teletime)](https://teletime.com.br/14/10/2026/br-6-milhoes/) — confirmar em [registro.br](https://registro.br)
