// After `vite build`: copy the single-file game to the project root as ChipTycoon.html (double-click to play).
import fs from 'fs';
fs.copyFileSync('dist/index.html', 'ChipTycoon.html');
console.log('ChipTycoon.html updated (' + Math.round(fs.statSync('ChipTycoon.html').size / 1024) + ' KB)');
