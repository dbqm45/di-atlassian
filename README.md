# di-atlassian

Aplikacja DI Suite w Jirze i Confluence (Atlassian Forge): decyzje z DI Decision (pdi) tam, gdzie toczy się praca.
Krok P9 planu [przeglądania decyzji](https://github.com/dbqm45/pdi/blob/main/docs/plan-przegladanie-decyzji.md);
jedna aplikacja dla całej suity (DG7), dostęp do pdi tokenem osobistym (DP6).

## Co robi

| Miejsce | Moduł | Co widać |
|---|---|---|
| Jira, zadanie | panel **Decisions** | obowiązujące decyzje powiązane z zadaniem (link do zadania w źródle decyzji albo klucz zadania w treści) i szkice czekające na zatwierdzenie; każda z linkiem do konsoli pdi |
| Jira, menu zadania | **Record decision** | okno: co zdecydowano, dlaczego, rodzaj → szkic w pdi z linkiem do zadania |
| Confluence, strona | makro **Decisions (DI Decision)** | decyzje powiązane ze stroną; z filtrami w ustawieniach makra (projekt, rodzaj, słowa) — obowiązujące decyzje jak lista w konsoli |
| Confluence, zaznaczony tekst | **Record decision** | to samo okno, z zaznaczonym tekstem jako treścią i cytatem → szkic w pdi z linkiem do strony |
| Ustawienia Jiry i Confluence | **DI Decision** | adres pdi i token osobisty (token zapisany raz, nigdy nie pokazywany) |

Szkic staje się decyzją dopiero po zatwierdzeniu w konsoli pdi (Drafts). Szkic jest zapisany na osobę, której token
wpisano w ustawieniach; widzą go wszyscy, którzy widzą zadanie albo stronę.

Po stronie pdi: `GET /api/v1/related`, `GET /api/v1/decisions`, `POST /api/v1/drafts` (pdi #323).

## Pierwsze uruchomienie

Potrzebne: konto Atlassiana z prawem administratora strony (Jira i/lub Confluence) i pdi pod publicznym adresem
https (Forge działa w chmurze Atlassiana i nie sięga do instalacji lokalnej).

1. **Konto deweloperskie i token:** zaloguj się na <https://developer.atlassian.com>; token API utwórz na
   <https://id.atlassian.com/manage-profile/security/api-tokens>. Token zostaje u Ciebie.
2. **Forge CLI:** `npm install -g @forge/cli`, potem `forge login` (e-mail i token API).
3. **Adres pdi w manifeście:** w `manifest.yml` w `permissions.external.fetch.backend` zamień `pdi.example.com` na
   host pdi (ten sam co w `PDI_MCP_PUBLIC_URL`, bez `/mcp`). Aplikacja nie sięga nigdzie indziej.
4. W katalogu repo:
   ```sh
   npm ci
   forge register          # nadaje aplikacji identyfikator i wpisuje go do manifest.yml (app.id)
   forge deploy            # środowisko development
   forge install --product jira --site <twoja-strona>.atlassian.net
   forge install --product confluence --site <twoja-strona>.atlassian.net
   ```
   Zmiany `app.id` i adresu pdi z kroków 3–4 zacommituj (PR).
5. **Token w pdi:** w konsoli pdi → Connect wydaj token osobisty z zakresem *read and draft*.
6. **Ustawienia aplikacji:** w Jirze *Apps → Manage apps → DI Decision* (i w Confluence *Settings → DI Decision*)
   wpisz adres pdi i token. Jira i Confluence to osobne instalacje, więc ustawienia wpisuje się w obu.
7. Panel **Decisions** pojawia się w zadaniu (ikona aplikacji przy polach zadania), **Record decision** w menu „…”
   zadania i w menu zaznaczonego tekstu w Confluence, makro — w `/` na stronie.

Kolejne wersje: `forge deploy` (i `forge deploy -e production` dla środowiska produkcyjnego, z instalacją
`forge install -e production`).

## Praca w repo

```sh
npm ci
npm run typecheck      # tsc: core.js, resolvery i ekrany UI Kit (propsy @forge/react)
npm test               # node --test: logika bez Forge (src/core.js)
npm run lint:manifest  # walidator manifestu Atlassiana, bez logowania
```

`forge lint`, `forge deploy` i `forge tunnel` wymagają `forge login`.
