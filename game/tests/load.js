// Loads the browser scripts into Node's global scope (same order as index.html).
var path = require('path'), fs = require('fs'), vm = require('vm');
['util', 'data', 'history', 'design', 'engine', 'rivals', 'save', 'i18n'].forEach(function (f) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
});
module.exports = globalThis.CT;
