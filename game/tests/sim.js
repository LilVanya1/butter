// Headless balance simulation: a simple scripted player plays 1971 -> 2030.
// Usage: node tests/sim.js [difficulty] [seed] [mode]   mode: bot | naive | passive | default
var CT = require('./load.js');
var diff = process.argv[2] || 'normal', seed = +(process.argv[3] || 12345), mode = process.argv[4] || 'bot';
var quiet = process.argv.indexOf('-q') >= 0;

require('./bot.js');
var S = CT.newGame({ difficulty: diff, seed: seed, name: 'TestCo', histRivals: process.env.HIST !== '0' }); // HIST=0 → procedural rivals
var act = globalThis.makeBot(CT, S, mode);
var errors = 0, minCash = Infinity;
var lastY = 1971;
while (!S.gameOver) {
  if (S.day % 30 === 1) act();
  try { CT.step(S, 1); } catch (e) { errors++; console.error(e); break; }
  if (S.company.cash < minCash) minCash = S.company.cash;
  var y = CT.year(S);
  if (y !== lastY) {
    lastY = y;
    if (!quiet && (y % 3 === 0 || y >= 2029)) {
      var sale = S.products.filter(function (p) { return p.status === 'sale'; });
      var riv = S.rivals.filter(CT.rivalActive).map(function (r) { return r.name.split(' ')[0] + ':' + CT.fmtMoney(CT.rivalValuation(S, r)) + (r.dead ? 'X' : ''); }).join(' ');
      console.log(y, 'cash', CT.fmtMoney(S.company.cash), 'debt', CT.fmtMoney(S.company.debt), 'val', CT.fmtMoney(CT.valuation(S)), 'net/m', CT.fmtMoney(CT.monthlyNet(S)), 'lines', S.fab.lines,
        'node', CT.bestTech(S).node.id, 'onSale', sale.length, 'share', CT.fmtPct(S.lastShares && Object.keys(S.lastShares).reduce(function (a, k) { return a + (S.lastShares[k].you || 0) / 4; }, 0)), '|', riv);
    }
  }
}
console.log('END', S.gameOver.reason, CT.fmtDate(S.day), 'score', S.gameOver.score, 'cpus', S.stats.cpusDeveloped, 'sold', CT.fmtNum(S.stats.cpusSold), 'rev', CT.fmtMoney(S.stats.totalRevenue), 'minCash', CT.fmtMoney(minCash), 'errors', errors);
// save round-trip
var j = CT.serialize(S), S2 = CT.deserialize(j);
var st = function (x) { return JSON.stringify(JSON.parse(x).state); };
console.log('roundtrip', st(CT.serialize(S2)) === st(j) ? 'OK' : 'MISMATCH', (j.length / 1024).toFixed(0) + 'KB');
// determinism: continue both copies 200 days and compare
var S3 = CT.deserialize(j); S2.endless = S3.endless = true; S2.gameOver = S3.gameOver = null;
CT.step(S2, 400); CT.step(S3, 400);
console.log('determinism after load', st(CT.serialize(S2)) === st(CT.serialize(S3)) ? 'OK' : 'DIFF', 'endless continues to', CT.fmtDate(S2.day));
