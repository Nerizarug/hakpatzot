// ספריית Firebase לאנדרואיד קומפלה עם גרסת Kotlin חדשה יותר מזו של React Native.
// הדגל הזה מאפשר לקמפל מולה בלי לשדרג את כל הפרויקט.
const { withProjectBuildGradle } = require('expo/config-plugins');

module.exports = function withSkipKotlinMetadataCheck(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('skip-metadata-version-check')) {
      cfg.modResults.contents += `
subprojects {
  tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompile).configureEach {
    compilerOptions.freeCompilerArgs.add("-Xskip-metadata-version-check")
  }
}
`;
    }
    return cfg;
  });
};
