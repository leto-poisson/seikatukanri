// GitHub Pages では https://ユーザー名.github.io/リポジトリ名/ に置くため、配信パスを環境変数で切り替える
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...(config.experiments || {}), baseUrl: process.env.EXPO_BASE_URL || "" },
});
