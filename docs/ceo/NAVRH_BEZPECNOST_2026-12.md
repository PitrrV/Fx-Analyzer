# Návrh: bezpečnost (jen návrh, nic neprovedeno)

*Stav k 24. 12. 2026. Z auditu 24. 12. 2026. Žádná změna v Supabase ani v kódu se tímto dokumentem neprovádí; každý bod čeká na rozhodnutí Petra. V dokumentu nejsou žádné skutečné adresy ani klíče.*

## 1. E-mail druhého uživatele v `engine.js` (řádky ~1965–1967)
**Problém.** Seznam povolených e-mailů (`FX_EXTRA_ALLOWED_EMAILS`) a výchozí uvítací jméno jsou zapsané přímo v kódu, který je veřejně dostupný na GitHub Pages. Kontrola přístupu probíhá jen v prohlížeči (není to serverová ochrana).

**Co udělat.**
1. V Supabase založit tabulku `allowed_users` (sloupce: e-mail, uvítací jméno, aktivní) s Row Level Security: čtení jen pro přihlášeného uživatele a jen vlastního řádku, zápis jen správce.
2. Appka po přihlášení načte svůj řádek. Výsledek se uloží do `localStorage` jako poslední známá hodnota.
3. **Aby při výpadku nebyl nikdo odstřižen:** pokud dotaz selže (výpadek Supabase, síť), použije se poslední známá hodnota z `localStorage`; dokud tabulka nefunguje a hodnota chybí, zůstane v kódu dosavadní seznam jako záloha. Seznam z kódu se odstraní až po týdnu bezchybného běhu.
4. Až pak odstranit adresu z `engine.js`.

**Riziko.** Chybná RLS politika může zamknout přihlášení; proto záloha v kroku 3 a zkouška na druhém zařízení před odstraněním z kódu. **Poznámka:** adresa zůstane navždy v historii gitu (odstranění z kódu ji z historie nesmaže; přepis historie se nedoporučuje, rozbil by otevřené větve a pull requesty).

**Jak vrátit.** Vrátit commit s načítáním z tabulky; seznam v kódu znovu platí. Tabulka může zůstat.

## 2. Sedm pohledů (views) se `SECURITY DEFINER`
**Problém.** Pohled se `SECURITY DEFINER` se spouští s právy vlastníka, ne volajícího, a může obejít Row Level Security. Kontrola zabezpečení Supabase je hlásí (viz technický audit).

**Co udělat.** U každého pohledu zjistit, kdo ho čte. Pokud nepotřebuje obcházet RLS, přepnout na `security_invoker = true` (PostgreSQL 15+); pokud ano, omezit práva (`REVOKE` pro `anon`) a dát do nevystaveného schématu. Dělat po jednom, nejdřív pohledy bez klientských čtenářů.

**Riziko.** Po přepnutí může pohled přestat vracet řádky, které klient dosud viděl (RLS se začne uplatňovat): výpadek části deníku nebo statistik. Po každém pohledu zkontrolovat v appce příslušnou záložku.

**Jak vrátit.** Migrace s opačným nastavením (`security_invoker = false`) pro daný pohled; každý pohled v samostatné migraci.

## 3. Rozšíření `pg_net` ve schématu `public`
**Problém.** Rozšíření ve schématu `public` je vystavené přes API a hlásí ho kontrola zabezpečení.

**Co udělat.** Přesunout rozšíření do vyhrazeného schématu (`extensions`) a ověřit, že plánované úlohy a funkce, které `pg_net` volají (např. pravidelné spouštění workflow), mají správný `search_path`.

**Riziko.** Přesun může přerušit volání, která `pg_net` odkazují neplně kvalifikovaným názvem; pravidelné spouštění `data-refresh` by přestalo fungovat (viditelné jako chybějící běhy).

**Jak vrátit.** Přesunout rozšíření zpět do `public` (migrace v opačném směru). Před zásahem zapsat aktuální definici úloh. Po zásahu hlídat počet běhů `data-refresh` (~96 denně).

## 4. Ochrana uniklých hesel (Auth)
**Problém.** Vypnutá kontrola hesel proti databázi uniklých hesel (HaveIBeenPwned).

**Co udělat.** Zapnout v nastavení Supabase Auth (Password security). Platí jen pro nová nebo změněná hesla, stávající uživatele neodhlásí.

**Riziko.** Nejmenší: uživatel může dostat odmítnutí slabého hesla při registraci nebo změně. Minimální text v UI (co se stalo a jak zvolit jiné) je dobré mít předem.

**Jak vrátit.** Vypnout tentýž přepínač.

## Pořadí
Nejdřív 4 (bez dopadu na běh), pak 2 po jednom, 3 mimo hodiny dopadu na data, 1 nakonec (vyžaduje změnu kódu a zkoušku na dvou zařízeních). Souvisí: API klíče se po commitu „API klíče se nesynchronizují do cloudu“ do cloudu neposílají a první synchronizace je z cloudu odstraní.
