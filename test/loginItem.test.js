const test = require('node:test');
const assert = require('node:assert/strict');
const { loginItemFor, LOGIN_ITEM_NAME } = require('../src/main/loginItem');

test('from source, Windows starts electron.exe with the app folder, quoted (it may have spaces)', () => {
  assert.deepEqual(
    loginItemFor({ isPackaged: false, execPath: 'C:\\x\\electron.exe', appPath: 'C:\\Dev\\custom agent' }),
    { path: 'C:\\x\\electron.exe', args: ['"C:\\Dev\\custom agent"'] },
  );
});

test('installed, Windows starts Chiko.exe itself', () => {
  assert.deepEqual(
    loginItemFor({ isPackaged: true, execPath: 'C:\\Users\\a\\AppData\\Local\\Programs\\Chiko\\Chiko.exe', appPath: 'ignored' }),
    { path: 'C:\\Users\\a\\AppData\\Local\\Programs\\Chiko\\Chiko.exe', args: [] },
  );
});

test('portable, Windows starts the portable exe, not its temporary unpacked copy', () => {
  assert.deepEqual(
    loginItemFor({ isPackaged: true, execPath: 'C:\\Temp\\2abc\\Chiko.exe', appPath: 'ignored', portableExe: 'D:\\Apps\\Chiko 0.1.0.exe' }),
    { path: 'D:\\Apps\\Chiko 0.1.0.exe', args: [] },
  );
});

test('the startup entry is named Chiko (the uninstaller removes that name)', () => {
  assert.equal(LOGIN_ITEM_NAME, 'Chiko');
});
