# Publicar o Molinari's Barber numa VPS (guia para o Pablo)

Next.js 16 + banco SQLite (um arquivo). Docker Compose com o app e o Caddy (HTTPS automático). Não há banco de dados separado para contratar.

> **Atenção:** o app foi compilado e testado em modo de produção no Windows, a partir de uma cópia limpa do pacote. **A imagem Docker, o Compose e o Caddy ainda não foram executados** (não havia Docker na máquina). A primeira execução na VPS é o primeiro teste deles: siga a conferência da seção 6.

## 1. Requisitos

- VPS Hostinger KVM 1 (confirme no painel; o plano anunciado tem 4 GB de RAM), com **Ubuntu 24.04**.
- Um domínio e acesso ao painel DNS dele.
- Portas **80** e **443** abertas (e a do SSH).
- Docker Engine com o plugin Compose.
- Uma única instância do app (o SQLite não deve ser compartilhado entre servidores).

## 2. Preparar a VPS

Comandos como `root` (ou com `sudo`). Se a VPS já veio com Docker (modelo do painel), confira `docker compose version` e pule a instalação. Se o modelo já trouxer um proxy ocupando as portas 80/443 (por exemplo Traefik), veja a seção 7.

```bash
apt update && apt upgrade -y
apt install -y ca-certificates curl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```
Referência: <https://docs.docker.com/engine/install/ubuntu/>

Firewall (libere o SSH **antes** de ativar):
```bash
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
```
Se usar também o firewall do painel da Hostinger, libere as mesmas portas lá. Prefira entrar por chave SSH.

## 3. Domínio (DNS)

No painel DNS do domínio:

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | IP da VPS |
| A | `www` | IP da VPS |

Apague registros antigos desses nomes que apontem para outro lugar (inclusive `AAAA`, a menos que o IPv6 da VPS esteja configurado). Sem `www`? Apague o segundo bloco do `Caddyfile`.

Confira antes de subir o app: `getent hosts seudominio.com.br` deve mostrar o IP da VPS. A propagação pode demorar.

## 4. Baixar o código e configurar

O código fica num repositório **privado** no GitHub (sem banco, clientes ou chaves). O dono precisa:
1. adicionar o usuário GitHub do Pablo em *Settings → Collaborators* (para ler o código no navegador ou no computador dele);
2. cadastrar a chave pública da VPS em *Settings → Deploy keys*, **sem** marcar "Allow write access".

Na VPS, crie uma chave só para este repositório:
```bash
apt install -y git
ssh-keygen -t ed25519 -f /root/.ssh/molinaris_deploy -N "" -C "vps-molinaris"
cat /root/.ssh/molinaris_deploy.pub     # enviar ao dono; a parte sem .pub nunca sai da VPS
```
Depois de a chave ser cadastrada (troque `DONO` pelo usuário GitHub do dono):
```bash
git -c core.sshCommand="ssh -i /root/.ssh/molinaris_deploy -o IdentitiesOnly=yes" clone git@github.com:DONO/molinaris-barber.git /opt/molinaris
cd /opt/molinaris
git config core.sshCommand "ssh -i /root/.ssh/molinaris_deploy -o IdentitiesOnly=yes"
cp .env.example .env
chmod 600 .env
nano .env
```
Na primeira conexão, confira a impressão digital mostrada com a publicada pelo GitHub: <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints>

**Sem GitHub:** o dono também pode enviar o pacote `molinaris-barber.tar.gz` (`npm run empacotar`); nesse caso, `mkdir -p /opt/molinaris && tar -xzf molinaris-barber.tar.gz -C /opt/molinaris`.

### O que preencher no `.env`

| Variável | Obrigatória? | O que é |
|---|---|---|
| `DOMINIO` | **Sim** | Ex.: `seudominio.com.br` (sem `https://`) |
| `DADOS_DIR` | Não | Pasta dos dados na VPS. Padrão `/var/lib/molinaris` |
| `BACKUP_HORAS` / `BACKUP_MANTER` | Não | Backup automático: a cada 24 h, mantém 30 |
| `ANTHROPIC_API_KEY`, `AI_MODEL` | Não | Assistente IA (cobrado à parte) |
| `RESEND_API_KEY`, `MAIL_FROM` | Não | Recuperação de senha da equipe por e-mail |
| `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_FILE` | Não | Cópia dos clientes numa planilha privada |
| `PROXY_HOPS` | Não | Deixe `1` com o Caddy deste projeto |

Sem as opcionais, o restante do sistema funciona. `DATA_DIR` e `COOKIE_SECURE` já são definidos pelo Compose. Não há senha padrão em lugar nenhum.

**Planilha do Google (se for usar):** o dono cria a conta de serviço e a planilha (passos no `README.md`). Coloque a chave em `/opt/molinaris/segredos/planilha.json`, defina `GOOGLE_SERVICE_ACCOUNT_FILE=/segredos/planilha.json` e rode:
```bash
mkdir -p segredos && chown 1000:1000 segredos/planilha.json && chmod 400 segredos/planilha.json
docker compose up -d
docker compose exec app node scripts/planilha.ts
```

## 5. Instalar e iniciar

```bash
cd /opt/molinaris
docker compose up -d --build
docker compose ps
```
`app` deve ficar **healthy**; `preparar-dados` termina e sai (é normal). Registros:
```bash
docker compose logs -f app
docker compose logs -f caddy
```
O Caddy obtém e renova o certificado HTTPS sozinho quando o DNS aponta para a VPS e as portas 80/443 estão abertas. O login só funciona por `https://` (não pelo IP).

### Primeiro administrador (banco novo)
1. Abra `https://SEU_DOMINIO/configurar`.
2. Veja o código na VPS: `docker compose exec app cat /data/codigo-instalacao.txt`
3. Crie o administrador **na hora** e depois ative a verificação em duas etapas em *Minha conta*.

Alternativa pelo terminal (também redefine senha esquecida; a senha aparece enquanto é digitada):
```bash
docker compose exec app node scripts/admin.ts
```

### Ou levar o banco que já existe no computador do dono
O dono roda `npm run backup` no computador e envia, por um canal seguro, o arquivo `.db` mais novo de `data/backups` e a pasta `data/backups/uploads` (se existir). **Contém dados pessoais e hashes de senha.** Depois do primeiro `docker compose up`:
```bash
mkdir -p /var/lib/molinaris/backups
cp rafao-AAAA-MM-DD-NNNNNN.db /var/lib/molinaris/backups/
cp -r uploads /var/lib/molinaris/backups/      # se existir
chown -R 1000:1000 /var/lib/molinaris
```
e siga a restauração (seção 9). Os usuários e senhas passam a ser os do banco trazido.

## 6. Conferência depois de publicar

- [ ] Cadeado no navegador; `http://` redireciona para `https://`.
- [ ] Cadastrar em Configurações: dados da barbearia (**sem o telefone, os botões de WhatsApp do site ficam ocultos**), barbeiros e horários; em Serviços e Produtos, os itens.
- [ ] Cadastrar um cliente de teste, agendar, editar, cancelar; tentar marcar dois no mesmo horário.
- [ ] Agendar pelo site num celular.
- [ ] Enviar uma foto, rodar `docker compose up -d --build --force-recreate` e conferir que cliente, agenda e foto continuam.
- [ ] Numa janela anônima, `https://SEU_DOMINIO/painel` deve pedir login.
- [ ] `docker compose logs app | grep -i backup` deve mostrar o backup automático.
- [ ] Reiniciar a VPS (`reboot`) e conferir que o site volta sozinho.
- [ ] Fazer um teste de restauração (seção 9) antes de liberar para clientes.

## 7. Usar outro proxy em vez do Caddy (Nginx, Traefik…)

Crie `docker-compose.override.yml`:
```yaml
services:
  app:
    ports:
      - "127.0.0.1:3000:3000"
```
Suba somente o app: `docker compose up -d --build app` (o `DOMINIO` continua precisando estar no `.env`). O seu proxy deve: terminar o HTTPS, repassar `Host` e `X-Forwarded-Proto`, **acrescentar** o IP do visitante em `X-Forwarded-For` e aceitar corpo de ao menos 3 MB. Ajuste `PROXY_HOPS` ao número de proxies. Proxy em container precisa estar na mesma rede do `app` (nesse caso aponte para `app:3000`, sem publicar porta). Nunca deixe a porta 3000 aberta para a internet. Nos comandos de atualização, use `up -d --build app`.

## 8. Operação do dia a dia

| Tarefa | Comando (em `/opt/molinaris`) |
|---|---|
| Iniciar | `docker compose up -d` |
| Reiniciar o app | `docker compose restart app` |
| Aplicar mudança no `.env` | `docker compose up -d` |
| Parar | `docker compose down` |
| Registros | `docker compose logs -f app` |
| Situação | `docker compose ps` |

### Atualizar o app
```bash
cd /opt/molinaris
docker compose exec app node scripts/backup.ts
docker tag molinaris-barber:atual molinaris-barber:anterior
git rev-parse --short HEAD        # anote a versão atual
git pull --ff-only
docker compose up -d --build
docker compose ps
```
`.env`, `segredos/` e os dados não são tocados. Há um período curto fora do ar; atualize fora do expediente. Mudanças no banco são aplicadas sozinhas na partida e não têm "desfazer": para voltar atrás, `git checkout VERSAO_ANOTADA`, `docker compose up -d --build` **e** restaure o backup feito antes (depois, `git checkout main` para voltar a atualizar). Se o `git pull` recusar por alteração local (por exemplo no `Caddyfile`), veja `git status` antes de qualquer coisa.

Quem usa o pacote em vez do Git: faça o backup, apague `src scripts migrations public tests`, extraia o pacote novo em `/opt/molinaris` e rode `docker compose up -d --build`.

## 9. Onde ficam os dados, backup e restauração

Tudo em `/var/lib/molinaris` na VPS (`/data` dentro do container):

| Caminho | Conteúdo |
|---|---|
| `rafao.db` (+ `-wal`, `-shm`) | Banco de dados (o nome antigo é proposital) |
| `uploads/` | Fotos e logo enviados |
| `backups/` | Cópias do banco; imagens em `backups/uploads/` |

Reiniciar, recriar containers, atualizar ou `docker compose down` **não apagam** essa pasta. Formatar ou excluir a VPS apaga.

**Backup:** o app faz um automaticamente (padrão: diário, 30 cópias; a limpeza também alcança cópias manuais antigas). Manual:
```bash
docker compose exec app node scripts/backup.ts
```
Não copie o `rafao.db` em uso com `cp`; use sempre o comando acima.

**Cópia fora da VPS (obrigatória e por sua conta):** o backup automático fica no mesmo disco. Exemplo, a partir de outro computador:
```bash
scp -r root@IP_DA_VPS:/var/lib/molinaris/backups ./backups-molinaris-$(date +%F)
```
Automatize (cron com `rclone` criptografado, por exemplo). Os arquivos contêm dados pessoais.

**Restaurar:**
```bash
cd /opt/molinaris
docker compose run --rm --no-deps app node scripts/restaurar.ts                     # lista as cópias
docker compose stop app
docker compose run --rm --no-deps app node scripts/restaurar.ts NOME.db --confirmar
docker compose up -d
```
O comando confere a integridade, guarda o banco atual como nova cópia e se recusa a rodar com o app ligado. Cópia vinda de fora: coloque em `/var/lib/molinaris/backups/` (com a pasta `uploads` ao lado) e rode `chown -R 1000:1000 /var/lib/molinaris`.

## 10. Problemas comuns

| Sintoma | Verificar |
|---|---|
| `Defina DOMINIO no arquivo .env` | Falta o `.env` ou a variável |
| Sem certificado | DNS apontando para a VPS, portas 80/443 livres, `docker compose logs caddy`. Muitas tentativas seguidas atingem o limite do Let's Encrypt |
| `app` não fica healthy | `docker compose logs app`; permissão da pasta: `chown -R 1000:1000 /var/lib/molinaris` |
| `port is already allocated` | Outro proxy usa 80/443 (seção 7) |
| Compilação interrompida por memória | `free -h`; criar arquivo de troca (swap) |
| Erro logo após atualizar, em aba já aberta | Recarregar a página |

## 11. O que ainda está incompleto ou depende de você / do dono

**Não testado de verdade**
- Docker, Compose, Caddy e Linux (ver aviso no topo).
- E-mail (Resend), Assistente IA e Google Sheets com credenciais reais.
- Celulares físicos, carga e consumo de memória.

**Não existe no sistema**
- Envio automático de WhatsApp: o sistema só abre a conversa com o texto; quem envia é a pessoa. O histórico registra a **abertura**, não confirma entrega. Sem lembretes automáticos.
- Pagamento online, carrinho e entrega: produtos são reservados pelo WhatsApp.
- Confirmação do telefone ou CAPTCHA no agendamento público (há apenas limites de quantidade).
- Página de privacidade/consentimento (LGPD) e exclusão definitiva de cliente (só arquivamento).
- Envio automático do backup para fora da VPS.
- Métricas de redes sociais automáticas; feriados automáticos (use bloqueio na agenda).

**Depende de você**
- VPS, DNS, `.env`, firewall, cópia externa dos backups, teste de restauração e monitoramento.

**Depende do dono**
- Dados reais (telefone, barbeiros, serviços, preços, produtos, horários).
- Direito de uso das imagens de fundo e miniaturas (vieram das imagens de referência) ou fotos próprias; logo oficial.
- Aviso de privacidade; credenciais dos serviços opcionais.
- As fotos de demonstração não vão no pacote nem na imagem: **não rode `scripts/demo.ts` em produção**.
