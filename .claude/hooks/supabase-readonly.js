#!/usr/bin/env node
// PreToolUse hook pro mcp__Supabase__execute_sql: čistě ČTECÍ dotazy (SELECT/WITH ... SELECT) se povolí automaticky
// (bez dialogu), cokoli jiné se vrátí k normálnímu schvalování ("ask"). Je to bezpečnější než povolit celý nástroj.
// Vstup: JSON na stdin ({tool_name, tool_input:{query,...}}). Výstup: JSON s permissionDecision.
// Pravidla (konzervativní — při pochybnosti se ptá): jeden příkaz, začíná SELECT/WITH, žádné zapisovací/DDL klíčová slova,
// žádné SELECT INTO / FOR UPDATE, žádný přístup ke schématům vault/auth/pgsodium ani k systémovým rolím, žádné net.http_*.
let raw = "";
process.stdin.on("data", (d) => (raw += d));
process.stdin.on("end", () => {
  let q = "";
  try { q = String((JSON.parse(raw).tool_input || {}).query || ""); } catch (e) {}
  const out = (decision, reason) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0); };
  if (!q.trim()) return out("ask", "Prázdný dotaz");
  // odstranit komentáře a obsah řetězců/identifikátorů v uvozovkách (aby klíčová slova uvnitř textu nevadila)
  let s = q.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
  s = s.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  const low = s.toLowerCase().trim().replace(/;\s*$/, "");
  if (/;/.test(low)) return out("ask", "Více příkazů najednou");
  if (!/^(select|with)\b/.test(low)) return out("ask", "Dotaz nezačíná SELECT/WITH");
  const bad = /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|vacuum|reindex|cluster|refresh|comment|security|lock|listen|notify|prepare|execute|set|reset|begin|commit|rollback|savepoint|into|nextval|setval|pg_read_file|pg_ls_dir|lo_import|lo_export|pg_sleep|dblink|pg_terminate_backend|pg_cancel_backend|vault|pgsodium|decrypted_secrets|pg_authid|pg_shadow)\b|for\s+(update|share|no\s+key)|\bnet\s*\.\s*http|\bauth\s*\.|\bcron\s*\.\s*(schedule|unschedule|alter)/;
  const m = low.match(bad);
  if (m) return out("ask", "Dotaz obsahuje zakázané klíčové slovo: " + m[0]);
  return out("allow", "Čistě čtecí SELECT (automaticky povoleno hookem)");
});
