const { getDefaultConfig } = require("expo/metro-config");

// 使用 pnpm node-linker=hoisted 后，依赖扁平安装在 node_modules 中，
// 工作区包（@pickleball/core）以符号链接直连，无需 monorepo 专用的
// watchFolders / disableHierarchicalLookup / unstable_enableSymlinks 覆盖，
// 直接采用 Expo 默认配置即可（expressive & expo-doctor 18/18）。
const config = getDefaultConfig(__dirname);

module.exports = config;
