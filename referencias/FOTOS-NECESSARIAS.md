# Fotos originais (opcional)

Não há fotos limpas do salão, então os fundos são gerados a partir das próprias telas de referência:

```powershell
node scripts/fundos.mjs
```

```powershell
node scripts/marca.mjs
```

O primeiro grava em `referencias/base/telas`; o segundo repinta o nome antigo e grava o resultado em `public/img`. O que está visível ao redor dos cartões são os pixels originais; o que ficava atrás deles não existe nas imagens e foi preenchido digitalmente, em penumbra.

## Se um dia houver fotos sem textos nem botões
Elas melhorariam: a área atrás dos cartões, as miniaturas de serviços e produtos (hoje em baixa resolução) e a nitidez em telas grandes. Substitua os arquivos em `public/img` mantendo nome e proporção (e não rode mais o `marca.mjs`, que os sobrescreveria), depois rode `npm run build`.

- Miniaturas de serviços: `public/img/serv-*.jpg` (cerca de 750 × 480).
- Miniaturas de produtos: `public/img/prod-*.jpg` (600 × 700).
- Fotos de pessoas em `public/img/demo` são só exemplos; fotos reais são enviadas no cadastro.
- O arquivo do logo (SVG ou PNG transparente) e o nome das fontes usadas nas artes também ajudariam.
