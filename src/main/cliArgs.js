'use strict';

// --verbose           log state changes to stdout (--debug is taken by Electron)
// --capturable        let the pet show up in screenshots for this run (e.g. to record a GIF)
// --stay-put          don't walk around this run (tricks still happen)
// --screenshots-dir=  watch this folder instead of Pictures\Screenshots (for testing)
function parseArgs(argv) {
  const dirArg = argv.find((a) => a.startsWith('--screenshots-dir='));
  const dir = dirArg ? dirArg.slice('--screenshots-dir='.length) : '';
  return {
    verbose: argv.includes('--verbose'),
    capturable: argv.includes('--capturable'),
    stayPut: argv.includes('--stay-put'),
    screenshotsDir: dir || null,
  };
}

module.exports = { parseArgs };
