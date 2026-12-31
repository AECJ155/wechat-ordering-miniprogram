const storage = require('./repositories/storage');
const { VERSION, VERSION_LABEL } = require('./config/version');

App({
  globalData: {
    appName: '微信点菜小程序',
    version: VERSION,
    versionLabel: VERSION_LABEL,
    appendOrderId: '',
  },
  onLaunch() {
    storage.ensureInitialized();
    if (storage.consumeRepairFlag()) {
      wx.showToast({ title: '演示数据异常，已恢复初始数据', icon: 'none' });
    }
  },
});
