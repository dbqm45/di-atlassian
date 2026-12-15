# CLAUDE.md

DI Atlassian — aplikacja Delivery Intelligence Suite w Jirze i Confluence (Atlassian Forge, UI Kit). Opis i
uruchomienie w `README.md` (po polsku).

- Kod po angielsku, JavaScript (ESM) z JSX w `src/frontend/`; typy sprawdza `tsc` z `jsconfig.json` (także propsy
  komponentów `@forge/react`). Logika bez importów Forge w `src/core.js` — testowana pod zwykłym Node.
- Aplikacja tylko pokazuje i proponuje: decyzje czyta z DI Decision (pdi), a „Record decision” tworzy szkic, który
  człowiek zatwierdza w konsoli pdi. Nigdy zapis decyzji wprost.
- Token osobisty `pdi_pat_…` tylko w `kvs.setSecret`; nigdy w logu, w odpowiedzi resolvera ani w ekranie. Ustawienia
  czytają i zmieniają tylko moduły stron administratora (`ADMIN_MODULES`). Żądania tylko pod adres pdi z ustawień
  (i z `permissions.external.fetch` w manifeście).
- Przed commitem: `npm run typecheck && npm test && npm run lint:manifest`; CI robi to samo.
- Commity i tytuły PR: Conventional Commits po angielsku, tryb rozkazujący, bez kropki, ≤ 72 znaki. Praca na
  gałęzi, PR do `main`, scalanie squash.
