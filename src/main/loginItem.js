'use strict';

// The Windows startup entry ("Start with Windows"): what Windows should launch.
// The registry value gets a fixed name so the uninstaller can remove it.
const LOGIN_ITEM_NAME = 'Chiko';

// isPackaged/execPath/appPath come from Electron's app and process; portableExe is
// PORTABLE_EXECUTABLE_FILE, which electron-builder's portable launcher sets.
function loginItemFor({ isPackaged, execPath, appPath, portableExe }) {
  // The portable exe unpacks itself to a temp folder that is deleted on exit, so
  // Windows must launch the portable exe, not the running copy.
  if (portableExe) return { path: portableExe, args: [] };
  if (isPackaged) return { path: execPath, args: [] };
  // From source (npm start): electron.exe plus this app's folder, quoted for spaces.
  return { path: execPath, args: [`"${appPath}"`] };
}

module.exports = { LOGIN_ITEM_NAME, loginItemFor };
