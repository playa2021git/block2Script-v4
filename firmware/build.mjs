import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const cli=require.resolve('pxt-core/built/pxt.js');
const dir=dirname(require.resolve('pxt-microbit/package.json'));
for(const cmd of ['install','build']) {
    execFileSync(process.execPath,['-e','require(process.argv[1]).mainCli(process.argv.splice(2,1)[0])',cli,dir,cmd],{stdio:'inherit'});
}
const config=JSON.parse(readFileSync('built/codal.json','utf8'));
assert.equal(config.definitions.MICROBIT_DAL_BLUETOOTH_ENABLED,0);
assert.equal(config.target.name,'codal-microbit-v2');
const hex=readFileSync('built/binary.hex','utf8');
assert.match(hex,/^:0400000A9903C0DEB8$/m);
assert.ok(hex.trimEnd().endsWith(':00000001FF'));
for(const line of hex.split(/\r?\n/).filter(Boolean)){
    assert.match(line,/^:[0-9A-F]+$/i);
    const bytes=Buffer.from(line.slice(1),'hex');
    assert.equal(bytes.length,bytes[0]+5);
    assert.equal(bytes.reduce((s,n)=>s+n,0)%256,0);
}
writeFileSync('B2SV3.hex',hex);
console.log('Validated V2 target, Bluetooth disabled, Universal HEX records, SHA-256',createHash('sha256').update(hex).digest('hex'));
