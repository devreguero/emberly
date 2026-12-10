// Run: npm test
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "./password";

void (async () => {
  const stored = await hashPassword("correct horse battery");
  assert.match(stored, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.notEqual(stored, await hashPassword("correct horse battery"), "salted: same password, different hash");
  assert.equal(await verifyPassword("correct horse battery", stored), true);
  assert.equal(await verifyPassword("wrong password", stored), false);
  for (const bad of [null, undefined, "", "plain", "md5$aa$bb", "scrypt$$"]) assert.equal(await verifyPassword("x", bad), false, String(bad));
  console.log("password: 9 cases passed");
})().catch((error) => { console.error(error); process.exit(1); });
