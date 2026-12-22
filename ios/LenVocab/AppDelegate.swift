import UIKit
import GoogleSignIn
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider

// Điểm bắt đầu của app trên iOS.
@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  // Đăng nhập Google xong thì trình duyệt mở lại app qua hàm này.
  func application(_ app: UIApplication, open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
    return GIDSignIn.sharedInstance.handle(url)
  }

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Khởi động React Native và hiện giao diện của app.
    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    window = UIWindow(frame: UIScreen.main.bounds)

    factory.startReactNative(
      // Phải trùng với "name" trong app.json.
      withModuleName: "LenVocab",
      in: window,
      launchOptions: launchOptions
    )

    return true
  }
}

// Cho React Native biết lấy code JavaScript ở đâu.
class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
// Bản debug lấy code từ Metro trên máy tính, bản release lấy từ file đóng gói sẵn trong app.
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
