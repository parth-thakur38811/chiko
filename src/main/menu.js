'use strict';

// One menu for both the pet's right-click and the tray icon. Rebuilt after each
// change, so checkbox clicks report the opposite of the current setting.
function buildMenuTemplate(settings, onAction) {
  const size = (label, name) => ({
    label,
    type: 'radio',
    checked: settings.size === name,
    click: () => onAction('size', name),
  });
  const toggle = (label, key) => ({
    label,
    type: 'checkbox',
    checked: settings[key],
    click: () => onAction(key, !settings[key]),
  });
  return [
    { label: 'Wave', click: () => onAction('wave') },
    { label: 'Jump', click: () => onAction('jump') },
    { label: 'Spin', click: () => onAction('spin') },
    { type: 'separator' },
    { label: 'Size', submenu: [size('Small', 'small'), size('Medium', 'medium'), size('Large', 'large')] },
    toggle('Stay put', 'stayPut'),
    toggle('Hide from screenshots', 'hideFromCapture'),
    toggle('Start with Windows', 'startWithWindows'),
    { type: 'separator' },
    { label: 'Quit Chiko', click: () => onAction('quit') },
  ];
}

module.exports = { buildMenuTemplate };
