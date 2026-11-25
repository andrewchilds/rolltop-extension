import { createBackground } from './core.js';
import { classifyWithAI, splitWithAI } from './classify-ai.js';
import { MENU } from '../../extension/lib/model.js';

const background = createBackground({ browser, classifyWithAI, splitWithAI });
background.start().catch((e) => console.error('Rolltop failed to start', e));

browser.browserAction.onClicked.addListener(() => browser.sidebarAction.toggle());

browser.menus.create({
  id: 'rolltop-settings',
  title: 'Rolltop settings',
  contexts: ['browser_action'],
});

// Context menus for the sidebar's rows. The sidebar calls menus.overrideContext
// on right-click: tab rows open Firefox's tab menu with the 'tab' items added,
// group rows open a menu holding only the 'all' items. Restricting the items to
// our sidebar document keeps them off the native tab strip and other pages.
const sidebarOnly = {
  viewTypes: ['sidebar'],
  documentUrlPatterns: [browser.runtime.getURL('sidebar/*')],
};
const item = (id, title, contexts, extra = {}) =>
  browser.menus.create({ id, title, contexts, ...sidebarOnly, ...extra });

item(MENU.archiveTab, 'Archive tab', ['tab']);
item(MENU.renameTab, 'Rename…', ['tab']);
// Shown by the sidebar when the row is one of several selected, in place of
// "Move to new group".
item(MENU.groupTabs, 'Group tabs', ['tab'], { visible: false });
item(MENU.moveNew, 'Move to new group', ['tab']);
item(MENU.move, 'Move to group', ['tab']);
item(MENU.tabWs, 'Move to workspace', ['tab']);
item(MENU.rename, 'Rename…', ['all']);
item(MENU.pinGroup, 'Pin group', ['all']);
item(MENU.toggleGroup, 'Collapse', ['all']);
item(MENU.archiveGroup, 'Archive group', ['all']);
item(MENU.groupWs, 'Move to workspace', ['all']);

// The "Move to" submenus list the current groups and the other workspaces,
// rebuilt on each open. One with nothing to list is hidden; the sidebar hides
// a group's when its menu is not on a group.
let listed = [];
browser.menus.onShown.addListener((info, tab) => {
  const onTab = !!tab && info.menuIds.includes(MENU.move);
  if (!onTab && !info.menuIds.includes(MENU.groupWs)) return;
  listed.forEach((id) => browser.menus.remove(id).catch(() => {}));
  const under = (parentId, prefix, targets, contexts) => targets.map(
    (t) => item(prefix + t.id, t.title.replace(/&/g, '&&'), contexts, { parentId }),
  );
  if (onTab) {
    const groups = background.moveTargets(tab.id);
    const spaces = background.workspaceTargets(tab.id);
    listed = [...under(MENU.move, MENU.moveTo, groups, ['tab']), ...under(MENU.tabWs, MENU.tabWsTo, spaces, ['tab'])];
    browser.menus.update(MENU.move, { visible: groups.length > 0 });
    browser.menus.update(MENU.tabWs, { visible: spaces.length > 0 });
  } else {
    listed = under(MENU.groupWs, MENU.groupWsTo, background.workspaceTargets(), ['all']);
  }
  browser.menus.refresh();
});

browser.menus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'rolltop-settings') browser.runtime.openOptionsPage();
  else background.menuClick(info.menuItemId, tab ? tab.id : undefined);
});
