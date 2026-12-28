try {
  require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

const storage = require('./repositories/storage');
const { VERSION, VERSION_LABEL } = require('./config/version');

App({
  globalData: {
    appName: '微信点菜小程序',
    version: VERSION,
    versionLabel: VERSION_LABEL,
  },
  onLaunch() {
    storage.ensureInitialized();
  },
});
