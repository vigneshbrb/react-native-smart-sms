package app.smartsms.rn

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class SmartSmsPackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? = when (name) {
        app.smartsms.rn.spec.NativeSmsRoleSpec.NAME -> SmsRoleModule(reactContext)
        app.smartsms.rn.spec.NativeMessagesSpec.NAME -> MessagesModule(reactContext)
        else -> null
    }

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        listOf(app.smartsms.rn.spec.NativeSmsRoleSpec.NAME, app.smartsms.rn.spec.NativeMessagesSpec.NAME).associateWith {
            ReactModuleInfo(it, it, false, false, false, true)
        }
    }
}
