// Full local chain. The E5 preflight still targets its original 13 files.
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {MIGRATIONS,LATER_REVIEWED_MIGRATIONS,buildMigrationManifest} from "../../../tools/d1-hml-preflight.mjs";

export function reviewedMigrations(){
 const names=readdirSync("migrations").filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();
 const expected=[...MIGRATIONS,...LATER_REVIEWED_MIGRATIONS.map(m=>m.name)];
 assert.deepEqual(names,expected,"complete reviewed migration chain required");
 buildMigrationManifest({list:()=>names,read:name=>readFileSync("migrations/"+name,"utf8")});
 return names;
}
