# Molinari's Barber — sistema da barbearia

Painel administrativo, site público, agendamento e área do cliente, usando o mesmo banco de dados.

## Como executar (requer Node.js 24 ou mais novo)

```powershell
npm install
npm run build
npm start
```

Abra http://localhost:3000. Para desenvolver: `npm run dev`.

### Primeiro acesso (dados reais)
1. Abra http://localhost:3000/configurar.
2. Copie o código de `data/codigo-instalacao.txt` e crie o administrador (a senha é sua; nada fica no código).
3. Em **Configurações**: dados da barbearia (o telefone é usado nos botões de WhatsApp), horários e barbeiros.
4. Cadastre serviços e produtos.

Se o administrador esquecer a senha: `npm run admin`.

### Contas e senhas
- **Cliente:** na ficha do cliente, a equipe gera um código de acesso e envia pelo WhatsApp. O cliente usa o código em "Primeiro acesso" para criar a senha; um novo código serve para recuperar a conta.
- **Equipe:** em **Usuários** se cria o acesso por perfil e se gera código de redefinição. Com o e-mail configurado (veja abaixo), a pessoa também pode pedir o código em `/recuperar`.
- **Alterar senha e verificação em duas etapas:** em **Minha conta** (`/painel/conta`), usando um aplicativo autenticador.

### Abrir no celular (mesmo Wi-Fi do computador)
```powershell
npm run build
```
```powershell
npm run start -- -p 3010
```
Descubra o IP do computador com `ipconfig` (linha "Endereço IPv4" do Wi-Fi, normalmente começa com `192.168.`) e abra no celular `http://IP:3010`. Se não abrir, permita o Node.js em redes privadas no Firewall do Windows. O computador precisa ficar ligado e o IP pode mudar. Para acesso fora do Wi-Fi é preciso publicar o sistema (veja "Antes de publicar").

## Integrações que dependem de credenciais
| Função | O que falta | Sem isso |
|---|---|---|
| Cópia dos clientes no Google Sheets | Conta de serviço do Google e planilha compartilhada com ela (veja abaixo) | Os cadastros ficam só no banco do sistema |
| Assistente IA | `ANTHROPIC_API_KEY` em `.env.local` (conta e créditos na Anthropic) e reiniciar o servidor | A tela mostra a orientação; o resto funciona |
| Recuperação de senha da equipe por e-mail | Conta no Resend com remetente verificado, `RESEND_API_KEY` e `MAIL_FROM`; o usuário precisa ter e-mail como login | Código gerado pela equipe em Usuários |
| Envio oficial pelo WhatsApp | Conta WhatsApp Business Platform e desenvolvimento da integração (não incluída) | O WhatsApp abre com contato e mensagem; o envio é manual |
| Pagamento online | Escolha de um meio de pagamento e desenvolvimento (não incluído) | Reserva e retirada pelo WhatsApp |
| Métricas de redes sociais | Integração oficial (não incluída) | Só valores lançados manualmente |

## Planilha privada do Google Sheets (opcional)
Cada cliente cadastrado ou alterado (pelo painel ou pelo site) é copiado pelo servidor para uma planilha sua. Não é preciso contratar banco de dados.

**Como funciona**
- O banco do sistema (um arquivo no próprio servidor, sem custo à parte) continua sendo a fonte dos dados. A planilha é uma **cópia só dos clientes**; agenda, vendas, estoque e caixa não vão para ela, então o backup continua necessário.
- O caminho é só **sistema → planilha**. O que você editar ou apagar nas colunas A–K não volta para o sistema e pode ser sobrescrito. Para anotações suas, use outra aba ou colunas depois da K, sem reordenar apenas A–K.
- O envio leva alguns segundos. Sem internet ou com erro, o cadastro é salvo normalmente e o envio é repetido depois.
- Duplicados: o sistema recusa um segundo cliente com o mesmo WhatsApp (com ou sem +55 ou o nono dígito). Na planilha, o WhatsApp identifica a linha, que é atualizada em vez de repetida.

**Configurar (feito por você; nunca envie a chave a ninguém)**
1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto e ative a **Google Sheets API**.
2. Em *IAM e administrador → Contas de serviço*, crie uma conta de serviço (não precisa dar papéis no projeto).
3. Nela, em *Chaves → Adicionar chave → Criar nova chave → JSON*, baixe o arquivo. Ele só pode ser baixado nessa hora. Contas de empresa (Google Workspace) podem ter a criação de chaves bloqueada pelo administrador.
4. Guarde o arquivo **fora da pasta do sistema** (por exemplo `C:\segredos\planilha.json`).
5. Crie uma planilha vazia. Em *Compartilhar*, adicione o e-mail da conta de serviço (termina em `.iam.gserviceaccount.com`) como **Editor**. Não ative "qualquer pessoa com o link".
6. No `.env.local`:
```ini
GOOGLE_SHEETS_ID=trecho do endereço da planilha entre /d/ e /edit
GOOGLE_SERVICE_ACCOUNT_FILE=C:\segredos\planilha.json
```
7. Teste (envia também quem já estava cadastrado):
```powershell
npm run planilha
```
8. Reinicie o sistema. A situação aparece em Configurações → Integrações, com o botão "Enviar agora".

A aba `Clientes` é criada sozinha (`GOOGLE_SHEETS_TAB` muda o nome); uma aba com outro conteúdo não é sobrescrita. Depois de trocar de planilha ou apagar linhas, `npm run planilha -- --tudo` reenvia todos. Clientes de demonstração e as pastas `data-demo`/`data-ref` nunca são enviados. A planilha contém dados pessoais: limite quem tem acesso. Se a chave vazar, apague-a no Google Cloud e crie outra.

## Hospedagem para acessar pela internet
O sistema não roda "dentro" do Google Sheets: precisa de um servidor com **Node.js 24**, **ligado o tempo todo**, **uma única instância** e **disco que não se apaga** (para o banco e as fotos). Serve uma VPS Linux ou plataforma paga com disco/volume (Render, Railway, Fly.io). Vercel e outras serverless **não servem**, mesmo usando a planilha; hospedagem compartilhada comum só com essas condições confirmadas por escrito. Também são necessários domínio e HTTPS. Comparação, custos e passos em `CHECKLIST-PUBLICACAO.md`.

### Ver com dados de demonstração (sem tocar nos dados reais)
```powershell
npm run build
```
```powershell
node scripts/preview.ts start
```
Abra http://localhost:3123. Os acessos ficam em `data-demo/acesso-demo.txt` (senha aleatória). Apagar a pasta `data-demo` remove tudo.

Para carregar a demonstração no banco principal (somente se estiver vazio): `npm run demo`. Remover: `npm run demo:limpar` ou Configurações → Integrações.

## Publicar numa VPS com Docker
Guia completo em `DEPLOY-PABLO.md`. Para gerar o pacote só com o código (sem banco, `.env` ou chaves):
```powershell
npm run empacotar
```
O arquivo sai em `entrega/molinaris-barber.tar.gz`.

## Repositório Git
O `.gitignore` deixa de fora banco, uploads, backups, `.env`, chaves, compilação, as imagens de `referencias/` e `public/img/demo` (por isso a demonstração com fotos só funciona no computador do dono). Use sempre um repositório **privado** e confira `git status` antes de cada envio.

## Comandos
| Comando | O que faz |
|---|---|
| `npm run empacotar` | Gera o pacote para publicação |
| `npm run testar:instalacao` | Depois do `npm run build`: testa uma instalação vazia em produção (precisa do Chrome) |
| `npm test` | Testes das regras de negócio |
| `npm run typecheck` | Verificação de tipos |
| `npm run backup` | Cópia do banco em `data/backups` (imagens em `data/backups/uploads`) |
| `npm run restaurar` | Lista as cópias; com o sistema parado, `npm run restaurar -- NOME --confirmar` restaura |
| `npm run planilha` | Testa a ligação com o Google Sheets e envia o pendente (`-- --tudo` reenvia todos) |
| `npm run admin` | Cria administrador / redefine senha |

## Variáveis de ambiente (`.env.local`, veja `.env.example`)
| Variável | Uso |
|---|---|
| `DATA_DIR` | Pasta do banco, uploads e backups (padrão `data`) |
| `ANTHROPIC_API_KEY` | Opcional. Ativa o Assistente IA (uso cobrado pela Anthropic) |
| `AI_MODEL` | Opcional. Padrão `claude-opus-5-5` |
| `COOKIE_SECURE=1` | Use quando publicar com HTTPS |
| `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_FILE` | Opcionais. Cópia dos clientes numa planilha privada |
| `GOOGLE_SHEETS_TAB` | Opcional. Nome da aba (padrão `Clientes`) |
| `BACKUP_HORAS`, `BACKUP_MANTER` | Backup automático (no Docker: 24 e 30; vazio no computador = desligado) |
| `PROXY_HOPS` | Quantos proxies seus ficam na frente do sistema (padrão `1`) |
| `RESEND_API_KEY`, `MAIL_FROM` | Opcionais. Recuperação de senha da equipe por e-mail |
| `MAIL_API_URL` | Opcional. Outro endereço compatível com a API do Resend |

## Antes de publicar na internet
- Precisa de um servidor com disco persistente (o banco é um arquivo SQLite). Hospedagens "serverless" não servem.
- Use HTTPS e defina `COOKIE_SECURE=1`.
- Copie `data/` (banco e uploads) para outro local com frequência.
- Os limites por endereço usam o último item do cabeçalho `x-forwarded-for`, acrescentado pelo seu proxy (ajuste `PROXY_HOPS` se houver mais de um). Não exponha o Node direto à internet.
- Veja a lista completa em `CHECKLIST-PUBLICACAO.md`.

## Estrutura
- `migrations/` — esquema do banco (aplicado automaticamente)
- `src/lib/services/` — regras: agenda, vendas/estoque/clube, clientes, indicadores, mensagens, IA
- `src/app/actions/` — ações do servidor (conferem permissão antes de tudo)
- `src/app/` — páginas · `src/components/` — componentes · `public/img/` — fotos
- `DECISOES.md` — decisões de projeto e diferenças em relação às imagens
