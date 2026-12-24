# Versionamento e Releases — Meu Espaço

Este repositório usa **Versionamento Semântico (`X.Y.Z`)** com publicação automática de tag e GitHub Release ao realizar merge na branch `main`.

## Regra de incremento

- **`v1.0.0`**: primeira release de produção consolidada (Calendário + Treinos + Dieta + Mobile + Docker).
- **Major (`X.0.0`)**: mudanças incompatíveis no contrato da API ou no formato de dados persistidos (`BREAKING CHANGE:` ou `!:`).
- **Minor (`X.Y.0`)**: novas funcionalidades retrocompatíveis (`feat:`).
- **Patch (`X.Y.Z`)**: correções, refatorações, melhorias de interface ou documentação (`fix:`, `refactor:`, `docs:`, `chore:`).

## Fluxo automatizado

1. O workflow [publicar-release.yml](../.github/workflows/publicar-release.yml) é disparado em todo `push` na `main`.
2. O script [publicar-release.py](../.github/scripts/publicar-release.py) analisa os commits desde a última tag semântica (`v*`), calcula a próxima versão (ou publica `v1.0.0` caso ainda não exista tag) e cria a tag + GitHub Release automaticamente.
3. Os arquivos `package.json` (raiz, `packages/shared`, `apps/server`, `apps/web`) mantêm a versão sincronizada com a release corrente.
