import assert from 'assert';import{zip}from'../zip.js';
const b=Buffer.from(await zip('a.txt',new TextEncoder().encode('123456789')).arrayBuffer());
assert.equal(b.readUInt32LE(14),0xcbf43926);assert.equal(b.readUInt32LE(b.length-6),30+5+9);console.log('zip ok');
