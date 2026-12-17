const { withAppDelegate, withInfoPlist, withPodfile } = require('expo/config-plugins');

// Expo SDK 54 starts React in a screen-sized window before UIKit connects a scene.
// Keep the Expo factory in AppDelegate and attach its single window to the scene.
module.exports = function withIosScene(config) {
  withInfoPlist(config, ({ modResults, ...rest }) => {
    modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: 'Default Configuration',
          UISceneDelegateClassName: 'DetourSceneDelegate',
        }],
      },
    };
    return { ...rest, modResults };
  });
  withAppDelegate(config, (mod) => {
    const source = mod.modResults.contents;
    if (source.includes('@objc(DetourSceneDelegate)')) return mod;
    const startup = /    window = UIWindow\(frame: UIScreen.main.bounds\)[\s\S]*?launchOptions: launchOptions\)/;
    if (!startup.test(source)) throw Error('Review Expo AppDelegate window startup before building iOS');
    mod.modResults.contents = source.replace(startup, '    self.initialOptions = launchOptions')
      .replace('  var window: UIWindow?', '  var window: UIWindow?\n  var initialOptions: [UIApplication.LaunchOptionsKey: Any]?') + `

@objc(DetourSceneDelegate)
final class DetourSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
             options connectionOptions: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene,
          let app = UIApplication.shared.delegate as? AppDelegate,
          let factory = app.reactNativeFactory else { return }
    if let existing = app.window {
      existing.windowScene = scene
      window = existing
      existing.makeKeyAndVisible()
      return
    }
    let main = UIWindow(windowScene: scene)
    window = main
    app.window = main
    factory.startReactNative(withModuleName: "main", in: main, launchOptions: app.initialOptions)
    app.initialOptions = nil
  }
}
`;
    return mod;
  });
  // Xcode 27 rejects the old 13.4 target on the storage resource bundle.
  return withPodfile(config, (mod) => {
    const hook = '  post_install do |installer|';
    if (!mod.modResults.contents.includes('detour_minimum')) {
      mod.modResults.contents = mod.modResults.contents.replace(hook, hook + `
    detour_minimum = Gem::Version.new('15.1')
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |settings|
        version = settings.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if version && Gem::Version.correct?(version) && Gem::Version.new(version) < detour_minimum
          settings.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = detour_minimum.to_s
        end
      end
    end`);
    }
    return mod;
  });
};
