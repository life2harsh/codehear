const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const contributes = pkg.contributes || {};

const commands = (contributes.commands || []).slice().sort((a, b) => (a.command || '').localeCompare(b.command || ''));
console.log('1) contributes.commands (sorted)');
for (const c of commands) {
  console.log(`${c.command || ''} | ${c.title || ''}`);
}

const cfg = contributes.configuration || {};
let props = {};
if (Array.isArray(cfg)) {
  for (const section of cfg) {
    if (section && section.properties && typeof section.properties === 'object') {
      Object.assign(props, section.properties);
    }
  }
} else if (cfg && cfg.properties && typeof cfg.properties === 'object') {
  props = cfg.properties;
}

const cfgRows = Object.entries(props)
  .filter(([k]) => /^codeHear\./i.test(k) || /^codehear\./i.test(k) || k.includes('codeHear'))
  .map(([k, v]) => ({
    key: k,
    type: Array.isArray(v?.type) ? v.type.join(',') : (v?.type ?? ''),
    def: v && Object.prototype.hasOwnProperty.call(v, 'default') ? JSON.stringify(v.default) : ''
  }))
  .sort((a, b) => a.key.localeCompare(b.key));

console.log('');
console.log('2) codeHear configuration keys (sorted by key)');
for (const r of cfgRows) {
  console.log(`${r.key} | ${r.type} | ${r.def}`);
}

const keybindings = contributes.keybindings || [];
console.log('');
console.log('3) keybindings');
for (const k of keybindings) {
  console.log(`${k.command || ''} | ${k.key || ''} | ${k.mac || ''} | ${k.when || ''}`);
}
