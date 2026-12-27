package com.reactnativekeyboardcontroller.utils

import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags
import org.junit.rules.ExternalResource

/**
 * React Native views read feature flags from C++, which is not available in unit tests. So the accessor has to
 * be replaced with the one that works without JNI. It's an internal API, hence the reflection.
 */
class ReactNativeFeatureFlagsRule : ExternalResource() {
  override fun before() {
    val localAccessor =
      Class
        .forName("com.facebook.react.internal.featureflags.ReactNativeFeatureFlagsLocalAccessor")
        .getDeclaredConstructor()
        .apply { isAccessible = true }
        .newInstance()

    ReactNativeFeatureFlags::class.java
      .getDeclaredField("accessor")
      .apply { isAccessible = true }
      .set(null, localAccessor)
  }
}
