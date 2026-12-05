package com.margelo.nitro.pioneer.client

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.reactnativecommunity.webview.RNCWebView

class PioneerAppViewModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "PioneerAppView"

    @ReactMethod
    fun supportsIsolatedAppView(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val supported = try {
                RNCWebView.supportsPioneerAppView()
            } catch (_: RuntimeException) {
                false
            }
            promise.resolve(supported)
        }
    }
}
